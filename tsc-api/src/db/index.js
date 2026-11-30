import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { config } from "../config.js";
import { SCHEMA_SQL } from "./schema.js";

fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });
fs.mkdirSync(config.uploadsDir, { recursive: true });
fs.mkdirSync(config.cvsDir, { recursive: true });

export const db = new DatabaseSync(config.dbPath);
db.exec("PRAGMA journal_mode = WAL");
db.exec("PRAGMA foreign_keys = ON");
db.exec(SCHEMA_SQL);

function ensureColumn(table, column, definition) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all();
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

ensureColumn("applications", "cv_filename", "TEXT");
ensureColumn("applications", "cv_original_name", "TEXT");
ensureColumn("applications", "cv_mime", "TEXT");
ensureColumn("admin_users", "session_version", "INTEGER NOT NULL DEFAULT 0");
ensureColumn("admin_users", "permissions_json", "TEXT");
ensureColumn("admin_users", "is_active", "INTEGER NOT NULL DEFAULT 1");

function migrateAdminUsersRoles() {
  const row = db
    .prepare(
      "SELECT sql FROM sqlite_master WHERE type='table' AND name='admin_users'"
    )
    .get();
  const ddl = row?.sql || "";
  if (!ddl || ddl.includes("'admin'")) return;

  db.exec("PRAGMA foreign_keys=OFF");
  try {
    db.exec(`
      CREATE TABLE admin_users_mig (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE COLLATE NOCASE,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL CHECK (role IN ('owner', 'admin', 'editor', 'hr')),
        permissions_json TEXT,
        is_active INTEGER NOT NULL DEFAULT 1,
        session_version INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    `);
    db.exec(`
      INSERT INTO admin_users_mig
        (id, email, password_hash, role, permissions_json, is_active, session_version, created_at, updated_at)
      SELECT id, email, password_hash, role, NULL, 1, COALESCE(session_version, 0), created_at, updated_at
      FROM admin_users;
    `);
    db.exec("DROP TABLE admin_users");
    db.exec("ALTER TABLE admin_users_mig RENAME TO admin_users");
  } finally {
    db.exec("PRAGMA foreign_keys=ON");
  }
}

migrateAdminUsersRoles();

db.exec(`
  CREATE TABLE IF NOT EXISTS auth_mfa_challenges (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
    code_hash TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    used_at TEXT,
    created_at TEXT NOT NULL,
    ip TEXT,
    attempt_count INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX IF NOT EXISTS idx_auth_mfa_user ON auth_mfa_challenges(user_id);
`);
ensureColumn("auth_mfa_challenges", "attempt_count", "INTEGER NOT NULL DEFAULT 0");

/** better-sqlite3-compatible transaction helper */
db.transaction = (fn) => {
  return (...args) => {
    db.exec("BEGIN");
    try {
      const result = fn(...args);
      db.exec("COMMIT");
      return result;
    } catch (err) {
      try {
        db.exec("ROLLBACK");
      } catch {
        /* ignore */
      }
      throw err;
    }
  };
};

export function nowIso() {
  return new Date().toISOString();
}
