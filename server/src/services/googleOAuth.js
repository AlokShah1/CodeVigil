import crypto from "node:crypto";
import { env } from "../config.js";
import { User } from "../models/User.js";
import { httpError } from "../middleware/errors.js";

const GOOGLE_CERTS_URL = "https://www.googleapis.com/oauth2/v3/certs";
const VALID_ISSUERS = new Set(["https://accounts.google.com", "accounts.google.com"]);
let jwksCache = { keys: [], expiresAt: 0 };

export function requireGoogleConfig() {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
    throw httpError(503, "google_auth_unavailable", "Google sign-in is not configured");
  }
}

export function resolveGoogleCallbackUrl(req) {
  if (env.GOOGLE_CALLBACK_URL) return env.GOOGLE_CALLBACK_URL;
  if (req) {
    const proto = req.protocol || "http";
    return `${proto}://${req.get("host")}/api/v1/auth/google/callback`;
  }
  return "http://localhost:4000/api/v1/auth/google/callback";
}

export function getGoogleAuthUrl(state, redirectUri) {
  requireGoogleConfig();
  const callbackUrl = redirectUri || resolveGoogleCallbackUrl();
  const params = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: callbackUrl,
    response_type: "code",
    scope: "openid email profile",
    state,
    access_type: "offline",
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

async function getGoogleJwks(forceRefresh = false) {
  if (!forceRefresh && jwksCache.keys.length > 0 && Date.now() < jwksCache.expiresAt) {
    return jwksCache.keys;
  }
  const res = await fetch(GOOGLE_CERTS_URL);
  if (!res.ok) throw httpError(502, "google_certs_unavailable", "Unable to fetch Google signing keys");
  const data = await res.json();
  const keys = Array.isArray(data?.keys) ? data.keys : [];
  const cc = res.headers.get("cache-control") || "";
  const maxAgeMatch = cc.match(/max-age=(\d+)/i);
  const ttlMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1000 : 3600 * 1000;
  jwksCache = { keys, expiresAt: Date.now() + Math.min(ttlMs, 24 * 3600 * 1000) };
  return keys;
}

export function validateIdTokenClaims(payload) {
  if (!payload || typeof payload !== "object") throw httpError(401, "invalid_id_token", "Invalid Google ID token");
  if (!VALID_ISSUERS.has(payload.iss)) throw httpError(401, "invalid_issuer", "Invalid Google issuer");
  if (!env.GOOGLE_CLIENT_ID || payload.aud !== env.GOOGLE_CLIENT_ID) {
    throw httpError(401, "invalid_audience", "Invalid Google audience");
  }
  if (typeof payload.exp !== "number" || payload.exp * 1000 <= Date.now()) {
    throw httpError(401, "id_token_expired", "Google ID token expired");
  }
  if (payload.email_verified !== true) throw httpError(401, "email_not_verified", "Google account email is not verified");
  if (!payload.sub || !payload.email) throw httpError(401, "missing_claims", "Missing Google profile claims");
  return payload;
}

export async function verifyIdToken(idToken) {
  if (typeof idToken !== "string") throw httpError(401, "invalid_id_token", "Invalid Google ID token");
  const parts = idToken.split(".");
  if (parts.length !== 3) throw httpError(401, "invalid_id_token", "Invalid Google ID token");
  const [headerB64, payloadB64, sigB64] = parts;

  let header;
  let payload;
  try {
    header = JSON.parse(Buffer.from(headerB64, "base64url").toString("utf8"));
    payload = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
  } catch {
    throw httpError(401, "invalid_id_token", "Invalid Google ID token");
  }

  if (header?.alg !== "RS256" || !header?.kid) {
    throw httpError(401, "invalid_id_token", "Unsupported Google ID token algorithm");
  }

  let keys = await getGoogleJwks(false);
  let jwk = keys.find((k) => k.kid === header.kid);
  if (!jwk) {
    keys = await getGoogleJwks(true);
    jwk = keys.find((k) => k.kid === header.kid);
  }
  if (!jwk) throw httpError(401, "invalid_id_token", "Unknown Google signing key");

  const publicKey = crypto.createPublicKey({ key: jwk, format: "jwk" });
  const verified = crypto.verify(
    "RSA-SHA256",
    Buffer.from(`${headerB64}.${payloadB64}`),
    publicKey,
    Buffer.from(sigB64, "base64url")
  );
  if (!verified) throw httpError(401, "invalid_id_token", "Invalid Google ID token signature");

  return validateIdTokenClaims(payload);
}

export async function exchangeCodeForTokens(code, redirectUri) {
  requireGoogleConfig();
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });
  if (!res.ok) throw httpError(401, "token_exchange_failed", "Failed to exchange authorization code");
  return res.json();
}

export async function resolveGoogleUser(payload) {
  const googleId = payload.sub;
  const email = payload.email.toLowerCase();
  let user = await User.findOne({ googleId });
  if (!user) {
    const existing = await User.findOne({ email });
    if (existing) throw httpError(409, "email_in_use", "This email already has an account. Please sign in with email.");
    const bcrypt = (await import("bcryptjs")).default;
    const dummyPassword = crypto.randomBytes(16).toString("hex");
    user = await User.create({
      name: payload.name || email,
      email,
      passwordHash: await bcrypt.hash(dummyPassword, 12),
      googleId,
      emailVerified: true,
    });
  } else if (!user.emailVerified) {
    user.emailVerified = true;
    await user.save();
  }
  return user;
}
