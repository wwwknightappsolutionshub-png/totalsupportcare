import { Router } from "express";
import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { v4 as uuid } from "uuid";
import { db, nowIso } from "../db/index.js";
import { validate } from "../middleware/validate.js";
import { emailField } from "../schemas/primitives.js";
import { requireModule, requireOwnerRole } from "../middleware/permissions.js";
import {
  ADMIN_MODULES,
  ASSIGNABLE_ROLES,
  MODULE_LABELS,
  resolvePermissions,
  sanitizeCustomPermissions,
} from "../services/permissions.js";
import { revokeAllAdminSessions } from "../services/session.js";

const router = Router();

const teamWriteLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "too_many_attempts" },
});

const createUserSchema = z.object({
  email: emailField,
  role: z.enum(ASSIGNABLE_ROLES),
  permissions: z.record(z.boolean()).optional(),
  sendInvite: z.boolean().optional(),
});

const patchUserSchema = z.object({
  role: z.enum(ASSIGNABLE_ROLES).optional(),
  permissions: z.record(z.boolean()).optional(),
  is_active: z.boolean().optional(),
});

function mapUserRow(row) {
  return {
    id: row.id,
    email: row.email,
    role: row.role,
    isActive: Boolean(row.is_active),
    permissions: resolvePermissions(row),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

router.get("/users/meta", requireModule("users"), (_req, res) => {
  return res.json({
    roles: ASSIGNABLE_ROLES,
    modules: ADMIN_MODULES.map((key) => ({
      key,
      label: MODULE_LABELS[key] || key,
    })),
  });
});

router.get("/users", requireModule("users"), (_req, res) => {
  const rows = db
    .prepare(
      `SELECT id, email, role, permissions_json, is_active, created_at, updated_at
       FROM admin_users ORDER BY email COLLATE NOCASE`
    )
    .all();
  return res.json({ items: rows.map(mapUserRow) });
});

router.post(
  "/users",
  requireModule("users"),
  requireOwnerRole,
  teamWriteLimiter,
  validate(createUserSchema),
  (req, res) => {
    const email = req.body.email;
    const exists = db
      .prepare("SELECT id FROM admin_users WHERE email = ?")
      .get(email);
    if (exists) return res.status(409).json({ error: "email_exists" });

    if (req.body.role === "admin" && req.admin.role !== "owner") {
      return res.status(403).json({ error: "forbidden" });
    }

    const tempPassword = crypto.randomBytes(16).toString("base64url");
    const passwordHash = bcrypt.hashSync(tempPassword, 12);
    const permissions = sanitizeCustomPermissions(
      req.admin,
      req.body.permissions || {}
    );
    const now = nowIso();
    const id = uuid();

    db.prepare(
      `INSERT INTO admin_users
     (id, email, password_hash, role, permissions_json, is_active, session_version, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 1, 0, ?, ?)`
    ).run(
      id,
      email,
      passwordHash,
      req.body.role,
      Object.keys(permissions).length ? JSON.stringify(permissions) : null,
      now,
      now
    );

    console.info(`[admin:users] created ${email} role=${req.body.role}`);

    return res.status(201).json({
      user: mapUserRow(
        db
          .prepare(
            `SELECT id, email, role, permissions_json, is_active, created_at, updated_at
           FROM admin_users WHERE id = ?`
          )
          .get(id)
      ),
      temporaryPassword: tempPassword,
    });
  }
);

router.patch(
  "/users/:id",
  requireModule("users"),
  requireOwnerRole,
  teamWriteLimiter,
  validate(patchUserSchema),
  (req, res) => {
    const row = db
      .prepare(
        `SELECT id, email, role, permissions_json, is_active, created_at, updated_at
       FROM admin_users WHERE id = ?`
      )
      .get(req.params.id);
    if (!row) return res.status(404).json({ error: "not_found" });
    if (row.role === "owner") {
      return res.status(403).json({ error: "owner_locked" });
    }
    if (row.id === req.admin.id && req.body.is_active === false) {
      return res.status(400).json({ error: "cannot_deactivate_self" });
    }
    if (
      row.id === req.admin.id &&
      (req.body.role !== undefined || req.body.permissions !== undefined)
    ) {
      return res.status(403).json({ error: "cannot_edit_own_access" });
    }
    if (req.body.role === "admin" && req.admin.role !== "owner") {
      return res.status(403).json({ error: "forbidden" });
    }

    const now = nowIso();
    const nextRole = req.body.role ?? row.role;
    const nextActive =
      typeof req.body.is_active === "boolean"
        ? req.body.is_active
          ? 1
          : 0
        : row.is_active;

    let permsJson = row.permissions_json;
    if (req.body.permissions) {
      const perms = sanitizeCustomPermissions(req.admin, req.body.permissions);
      permsJson = Object.keys(perms).length ? JSON.stringify(perms) : null;
    }

    const roleChanged = nextRole !== row.role;
    const permsChanged =
      req.body.permissions && permsJson !== row.permissions_json;
    const deactivated = nextActive === 0 && row.is_active !== 0;

    db.prepare(
      `UPDATE admin_users SET role = ?, permissions_json = ?, is_active = ?, updated_at = ?
     WHERE id = ?`
    ).run(nextRole, permsJson, nextActive, now, row.id);

    if (deactivated || roleChanged || permsChanged) {
      revokeAllAdminSessions(row.id);
    }

    const updated = db
      .prepare(
        `SELECT id, email, role, permissions_json, is_active, created_at, updated_at
       FROM admin_users WHERE id = ?`
      )
      .get(row.id);

    return res.json({ user: mapUserRow(updated) });
  }
);

export default router;