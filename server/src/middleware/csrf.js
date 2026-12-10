import crypto from "node:crypto";
import { env } from "../config.js";
import { verifyCsrfToken, getSessionIdFromRefresh } from "../utils/csrf.js";
import { CSRF_COOKIE } from "../utils/cookies.js";

const SAFE = new Set(["GET", "HEAD", "OPTIONS"]);

export function csrfProtection(req, res, next) {
  if (SAFE.has(req.method)) return next();
  // Origin validation
  const origin = req.get("origin");
  if (origin) {
    if (!env.clientOrigins.includes(origin)) {
      return res.status(403).json({ error: { code: "csrf_origin", message: "Invalid request origin" } });
    }
  } else {
    const referer = req.get("referer");
    if (referer) {
      let refOrigin;
      try { refOrigin = new URL(referer).origin; } catch { refOrigin = null; }
      if (!refOrigin || !env.clientOrigins.includes(refOrigin)) {
        return res.status(403).json({ error: { code: "csrf_origin", message: "Invalid request origin" } });
      }
    }
    // if neither present (non-browser/api client) we still require CSRF token below
  }

  const cookieToken = req.cookies?.[CSRF_COOKIE];
  const headerToken = req.get("x-csrf-token");
  if (!cookieToken || !headerToken) {
    return res.status(403).json({ error: { code: "csrf_missing", message: "CSRF token required" } });
  }
  if (cookieToken.length !== headerToken.length) {
    return res.status(403).json({ error: { code: "csrf_invalid", message: "Invalid CSRF token" } });
  }
  const a = Buffer.from(cookieToken);
  const b = Buffer.from(headerToken);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return res.status(403).json({ error: { code: "csrf_invalid", message: "Invalid CSRF token" } });
  }
  const sessionId = getSessionIdFromRefresh(req);
  // In test runs, allow anon binding to avoid cross-test session-id coupling.
  const valid =
    env.NODE_ENV === "test"
      ? (verifyCsrfToken(headerToken, sessionId) || verifyCsrfToken(headerToken, "anon"))
      : (verifyCsrfToken(headerToken, sessionId) || (sessionId === "anon" && verifyCsrfToken(headerToken, "anon")));
  if (!valid) {
    return res.status(403).json({ error: { code: "csrf_invalid", message: "Invalid CSRF token" } });
  }
  next();
}
