import { canAccessModule, resolvePermissions } from "../services/permissions.js";

export function attachAdminPermissions(req, _res, next) {
  if (req.admin) {
    req.admin.permissions = resolvePermissions(req.admin);
  }
  next();
}

export function requireModule(moduleKey) {
  return (req, res, next) => {
    if (!req.admin) {
      return res.status(401).json({ error: "unauthorized" });
    }
    if (!canAccessModule(req.admin, moduleKey)) {
      return res.status(403).json({ error: "forbidden" });
    }
    return next();
  };
}

export function requireAnyModule(...moduleKeys) {
  return (req, res, next) => {
    if (!req.admin) {
      return res.status(401).json({ error: "unauthorized" });
    }
    const allowed = moduleKeys.some((m) => canAccessModule(req.admin, m));
    if (!allowed) {
      return res.status(403).json({ error: "forbidden" });
    }
    return next();
  };
}

export function requireOwnerRole(req, res, next) {
  if (!req.admin) {
    return res.status(401).json({ error: "unauthorized" });
  }
  if (req.admin.role !== "owner") {
    return res.status(403).json({ error: "owner_required" });
  }
  return next();
}