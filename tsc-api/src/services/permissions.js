/** Admin module keys (API + UI must stay aligned). */
export const ADMIN_MODULES = [
  "pages",
  "media",
  "settings",
  "messages",
  "applications",
  "whatsapp",
  "hr",
  "users",
];

export const MODULE_LABELS = {
  pages: "Site pages (CMS)",
  media: "Media library",
  settings: "Site settings",
  messages: "Enquiries",
  applications: "Recruitment",
  whatsapp: "WhatsApp",
  hr: "HR workspace",
  users: "Team users",
};

const ALL_ON = Object.fromEntries(ADMIN_MODULES.map((m) => [m, true]));

/** Default module access per role (owner always gets all). */
export const ROLE_DEFAULT_PERMISSIONS = {
  owner: { ...ALL_ON },
  admin: {
    pages: true,
    media: true,
    settings: true,
    messages: true,
    applications: true,
    whatsapp: true,
    hr: true,
    users: false,
  },
  editor: {
    pages: true,
    media: true,
    settings: false,
    messages: true,
    applications: true,
    whatsapp: false,
    hr: false,
    users: false,
  },
  hr: {
    pages: false,
    media: false,
    settings: false,
    messages: true,
    applications: true,
    whatsapp: false,
    hr: true,
    users: false,
  },
};

export const ASSIGNABLE_ROLES = ["admin", "editor", "hr"];

export function normalizePermissionsInput(input) {
  if (!input || typeof input !== "object") return {};
  const out = {};
  for (const key of ADMIN_MODULES) {
    if (typeof input[key] === "boolean") out[key] = input[key];
  }
  return out;
}

/** Effective permissions for a DB admin row. */
export function resolvePermissions(user) {
  if (!user) return { ...ROLE_DEFAULT_PERMISSIONS.hr };
  if (user.role === "owner") return { ...ALL_ON };
  const base =
    ROLE_DEFAULT_PERMISSIONS[user.role] ||
    ROLE_DEFAULT_PERMISSIONS.editor;
  let custom = {};
  try {
    custom = user.permissions_json
      ? JSON.parse(user.permissions_json)
      : user.permissions || {};
  } catch {
    custom = {};
  }
  custom = normalizePermissionsInput(custom);
  return { ...base, ...custom };
}

export function canAccessModule(user, moduleKey) {
  if (!user) return false;
  if (user.role === "owner") return true;
  const perms = resolvePermissions(user);
  return Boolean(perms[moduleKey]);
}

export function isOwnerUser(user) {
  return user?.role === "owner";
}

/**
 * Strip privilege-bearing module flags unless the actor is owner.
 * Prevents delegated admins from minting new team managers.
 */
export function sanitizeCustomPermissions(actor, permissions) {
  const normalized = normalizePermissionsInput(permissions);
  if (isOwnerUser(actor)) return normalized;
  if (normalized.users) delete normalized.users;
  return normalized;
}
