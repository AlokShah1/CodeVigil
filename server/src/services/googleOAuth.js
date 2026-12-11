import crypto from "node:crypto";
import { env } from "../config.js";
import { User } from "../models/User.js";
import { httpError } from "../middleware/errors.js";

export function requireGoogleConfig() {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
    throw httpError(503, "google_auth_unavailable", "Google sign-in is not configured");
  }
}

export function getGoogleAuthUrl(state) {
  requireGoogleConfig();
  const callbackUrl = env.GOOGLE_CALLBACK_URL || "http://localhost:4000/api/v1/auth/google/callback";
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

export function verifyIdToken(idToken) {
  let payload;
  try {
    const part = idToken.split(".")[1];
    payload = JSON.parse(Buffer.from(part, "base64url").toString("utf8"));
  } catch {
    throw httpError(401, "invalid_id_token", "Invalid Google ID token");
  }
  if (payload.iss !== "https://accounts.google.com") throw httpError(401, "invalid_issuer", "Invalid Google issuer");
  if (!env.GOOGLE_CLIENT_ID || payload.aud !== env.GOOGLE_CLIENT_ID) throw httpError(401, "invalid_audience", "Invalid Google audience");
  if (typeof payload.exp !== "number" || payload.exp * 1000 <= Date.now()) throw httpError(401, "id_token_expired", "Google ID token expired");
  if (payload.email_verified !== true) throw httpError(401, "email_not_verified", "Google account email is not verified");
  if (!payload.sub || !payload.email) throw httpError(401, "missing_claims", "Missing Google profile claims");
  return payload;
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
    });
  }
  return user;
}
