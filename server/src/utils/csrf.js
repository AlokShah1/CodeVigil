import crypto from "node:crypto";
import { env } from "../config.js";

// Signed, session-bound double-submit CSRF token.
// Token format: timestamp.random.signature
// Signature = HMAC_SHA256(secret, `${sessionId}|${timestamp}|${random}`)
// The readable XSRF-TOKEN cookie carries the token; header must match AND signature must verify
// for the current session (bound to refresh session id when available; falls back to "anon").

function sign(sessionId, timestamp, random) {
  return crypto
    .createHmac("sha256", env.CSRF_SECRET)
    .update(`${sessionId}|${timestamp}|${random}`)
    .digest("hex");
}

export function generateCsrfToken(sessionId = "anon") {
  const timestamp = Date.now().toString();
  const random = crypto.randomBytes(16).toString("hex");
  const sig = sign(sessionId, timestamp, random);
  return `${timestamp}.${random}.${sig}`;
}

export function verifyCsrfToken(token, sessionId = "anon", maxAgeMs = 2 * 60 * 60 * 1000) {
  if (!token || typeof token !== "string") return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [timestamp, random, sig] = parts;
  if (!/^\d+$/.test(timestamp) || !/^[a-f0-9]{32}$/.test(random) || !/^[a-f0-9]{64}$/.test(sig)) return false;
  const ts = Number(timestamp);
  if (!Number.isFinite(ts)) return false;
  if (Date.now() - ts > maxAgeMs || ts - Date.now() > 60_000) return false;
  const expected = sign(sessionId, timestamp, random);
  try {
    return crypto.timingSafeEqual(Buffer.from(sig, "hex"), Buffer.from(expected, "hex"));
  } catch {
    return false;
  }
}

export function getSessionIdFromRefresh(req) {
  // bind to refresh token sid when present; else anon (login/register still protected by origin+same-site+signed token)
  const rt = req.cookies?.refresh_token;
  if (!rt) return "anon";
  try {
    const payload = JSON.parse(Buffer.from(rt.split(".")[1] || "", "base64url").toString("utf8"));
    return typeof payload.sid === "string" ? payload.sid : "anon";
  } catch {
    return "anon";
  }
}
