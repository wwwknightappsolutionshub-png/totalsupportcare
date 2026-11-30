import crypto from "node:crypto";
import { v4 as uuid } from "uuid";
import { db, nowIso } from "../db/index.js";
import { config } from "../config.js";
import { sendTransactionalEmail } from "./mail.js";

const CODE_TTL_MS = config.auth.mfaCodeTtlMs;

function hashCode(code) {
  return crypto.createHash("sha256").update(String(code)).digest("hex");
}

function generateCode() {
  return String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
}

export function invalidateUserMfaChallenges(userId) {
  const now = nowIso();
  db.prepare(
    `UPDATE auth_mfa_challenges SET used_at = COALESCE(used_at, ?)
     WHERE user_id = ? AND used_at IS NULL`
  ).run(now, userId);
}

/**
 * After valid password: create challenge, email code, return opaque challenge id.
 */
export async function beginEmailMfa({ user, ip }) {
  if (config.isProd && (!ip || ip === "unknown")) {
    throw new Error("mfa_ip_unavailable");
  }

  invalidateUserMfaChallenges(user.id);

  const rawCode = generateCode();
  const challengeId = uuid();
  const now = nowIso();
  const expires = new Date(Date.now() + CODE_TTL_MS).toISOString();

  db.prepare(
    `INSERT INTO auth_mfa_challenges
     (id, user_id, code_hash, expires_at, used_at, created_at, ip, attempt_count)
     VALUES (?, ?, ?, ?, NULL, ?, ?, 0)`
  ).run(challengeId, user.id, hashCode(rawCode), expires, now, ip || null);

  const brand = "Total Support Care";
  const minutes = Math.round(CODE_TTL_MS / 60_000);
  const text = `${brand} admin sign-in code: ${rawCode}\n\nThis code expires in ${minutes} minutes and can only be used once. If you did not request this, ignore this email.`;

  await sendTransactionalEmail({
    to: user.email,
    subject: `${brand} — your sign-in code`,
    text,
  });

  return {
    challengeId,
    expiresAt: expires,
    devCode: config.isProd ? undefined : rawCode,
  };
}

function invalidateChallenge(challengeId) {
  db.prepare("UPDATE auth_mfa_challenges SET used_at = ? WHERE id = ?").run(
    nowIso(),
    challengeId
  );
}

function recordMfaAttempt(challengeId) {
  db.prepare(
    "UPDATE auth_mfa_challenges SET attempt_count = COALESCE(attempt_count, 0) + 1 WHERE id = ?"
  ).run(challengeId);
  const row = db
    .prepare("SELECT attempt_count FROM auth_mfa_challenges WHERE id = ?")
    .get(challengeId);
  if (Number(row?.attempt_count || 0) >= config.auth.mfaMaxAttempts) {
    invalidateChallenge(challengeId);
    return true;
  }
  return false;
}

export function verifyEmailMfa({ challengeId, code, ip }) {
  const row = db
    .prepare(
      `SELECT id, user_id, code_hash, expires_at, used_at, ip, attempt_count
       FROM auth_mfa_challenges WHERE id = ?`
    )
    .get(challengeId);

  const fail = (error, lockoutEmail) => ({
    ok: false,
    error,
    lockoutEmail: lockoutEmail || undefined,
  });

  if (!row || row.used_at) return fail("invalid_or_expired_mfa");
  if (new Date(row.expires_at).getTime() <= Date.now()) {
    return fail("invalid_or_expired_mfa");
  }
  if (Number(row.attempt_count || 0) >= config.auth.mfaMaxAttempts) {
    return fail("invalid_or_expired_mfa");
  }

  let lockoutEmail;
  if (row?.user_id) {
    const acct = db
      .prepare("SELECT email FROM admin_users WHERE id = ?")
      .get(row.user_id);
    lockoutEmail = acct?.email;
  }

  if (config.isProd) {
    if (!row.ip || !ip || ip === "unknown" || row.ip !== ip) {
      recordMfaAttempt(challengeId);
      return fail("invalid_mfa_code", lockoutEmail);
    }
  }

  const submitted = hashCode(String(code || "").trim());
  const valid =
    submitted.length === row.code_hash.length &&
    crypto.timingSafeEqual(Buffer.from(submitted), Buffer.from(row.code_hash));

  if (!valid) {
    const burned = recordMfaAttempt(challengeId);
    return fail(
      burned ? "invalid_or_expired_mfa" : "invalid_mfa_code",
      lockoutEmail
    );
  }

  const now = nowIso();
  db.prepare("UPDATE auth_mfa_challenges SET used_at = ? WHERE id = ?").run(
    now,
    row.id
  );
  db.prepare(
    `UPDATE auth_mfa_challenges SET used_at = ?
     WHERE user_id = ? AND used_at IS NULL AND id != ?`
  ).run(now, row.user_id, row.id);

  const user = db
    .prepare(
      `SELECT id, email, role, session_version, permissions_json, is_active
       FROM admin_users WHERE id = ?`
    )
    .get(row.user_id);

  if (!user || !user.is_active) return fail("account_disabled");

  return { ok: true, user, ip };
}