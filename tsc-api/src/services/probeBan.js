import { db, nowIso } from "../db/index.js";
import { getClientIp } from "./lockout.js";

const BAN_MS = 24 * 60 * 60 * 1000;
const MAX_STRIKES = 4;

function probeKey(ip) {
  return `probe:${String(ip || "unknown")}`;
}

function getRow(key) {
  return db
    .prepare(
      "SELECT key, failed_count, locked_until, updated_at FROM auth_throttle WHERE key = ?"
    )
    .get(key);
}

export function isProbeBanned(ip) {
  const row = getRow(probeKey(ip));
  if (!row?.locked_until) return false;
  return new Date(row.locked_until).getTime() > Date.now();
}

export function assertNotProbeBanned(req, res) {
  const ip = getClientIp(req);
  if (!isProbeBanned(ip)) return true;
  res.status(403).json({ error: "ip_banned", retryAfterSec: 86400 });
  return false;
}

/** Record a forbidden / missing page attempt; ban IP after 4 strikes for 24h. */
export function recordProbeStrike(ip) {
  const key = probeKey(ip);
  const now = nowIso();
  const row = getRow(key);

  let count = 1;
  if (row) {
    count = Number(row.failed_count || 0) + 1;
  }

  let lockedUntil = null;
  if (count >= MAX_STRIKES) {
    lockedUntil = new Date(Date.now() + BAN_MS).toISOString();
  }

  if (!row) {
    db.prepare(
      `INSERT INTO auth_throttle (key, failed_count, locked_until, updated_at)
       VALUES (?, ?, ?, ?)`
    ).run(key, count, lockedUntil, now);
  } else {
    db.prepare(
      `UPDATE auth_throttle SET failed_count = ?, locked_until = ?, updated_at = ? WHERE key = ?`
    ).run(count, lockedUntil, now, key);
  }

  return { strikes: count, banned: Boolean(lockedUntil), lockedUntil };
}

export function recordProbeStrikeFromRequest(req) {
  return recordProbeStrike(getClientIp(req));
}