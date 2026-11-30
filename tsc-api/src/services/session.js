import { bumpSessionVersion } from "../middleware/auth.js";
import { invalidateUserMfaChallenges } from "./mfa.js";

/** Invalidate every admin session for this user (all devices / tabs). */
export function revokeAllAdminSessions(userId) {
  if (!userId) return null;
  invalidateUserMfaChallenges(userId);
  return bumpSessionVersion(userId);
}