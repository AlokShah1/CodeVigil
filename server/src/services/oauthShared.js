import crypto from "node:crypto";
import { env } from "../config.js";
import { User } from "../models/User.js";
import { httpError } from "../middleware/errors.js";
import { createSession, hashPassword, signAccessToken } from "./authService.js";
import { generateCsrfToken } from "../utils/csrf.js";
import { setAuthCookies } from "../utils/cookies.js";
import { logger } from "../utils/logger.js";

export function oauthStateCookieOptions() {
  const opts = {
    httpOnly: true,
    secure: env.COOKIE_SECURE || env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 10 * 60 * 1000,
  };
  if (env.COOKIE_DOMAIN) opts.domain = env.COOKIE_DOMAIN;
  return opts;
}

export function resolveOAuthCallbackUrl(configuredUrl, callbackPath, req) {
  if (configuredUrl) return configuredUrl;
  if (req) {
    const proto = req.protocol || "http";
    return `${proto}://${req.get("host")}${callbackPath}`;
  }
  return `http://localhost:${env.PORT}${callbackPath}`;
}

export async function resolveProviderUser({ providerField, providerId, email, name }) {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  if (!providerId || !normalizedEmail) {
    throw httpError(401, "missing_claims", "Missing profile claims from authentication provider");
  }

  let user = await User.findOne({ [providerField]: providerId });
  if (!user) {
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      throw httpError(409, "email_in_use", "This email already has an account. Please sign in with email.");
    }
    const dummyPassword = crypto.randomBytes(16).toString("hex");
    user = await User.create({
      name: (name || normalizedEmail).slice(0, 100),
      email: normalizedEmail,
      passwordHash: await hashPassword(dummyPassword),
      [providerField]: providerId,
      emailVerified: true,
    });
  } else if (!user.emailVerified) {
    user.emailVerified = true;
    await user.save();
  }
  return user;
}

export function beginOAuthRedirect(res, buildAuthUrl) {
  let state;
  try {
    state = crypto.randomBytes(16).toString("hex");
  } catch {
    throw httpError(500, "state_error", "Could not generate OAuth state");
  }
  const url = buildAuthUrl(state);
  res.cookie("oauth_state", state, oauthStateCookieOptions());
  return res.redirect(url);
}

export async function handleOAuthCallback({ req, res, providerName, onAuthenticate }) {
  const frontendOrigin = env.clientOrigins[0] || "";
  const loginRedirect = (code) => `${frontendOrigin}/login?error=${encodeURIComponent(code)}`;

  const clearOpts = oauthStateCookieOptions();
  delete clearOpts.maxAge;
  res.clearCookie("oauth_state", clearOpts);

  if (req.query.error) {
    return res.redirect(302, loginRedirect(`${providerName}_cancelled`));
  }

  try {
    const state = req.query.state;
    const cookieState = req.cookies?.oauth_state;
    if (!state || !cookieState || state !== cookieState) {
      throw httpError(400, "invalid_state", "Invalid OAuth state");
    }
    const code = req.query.code;
    if (!code) throw httpError(400, "missing_code", "Missing authorization code");

    const user = await onAuthenticate(String(code));
    const { session, refreshToken } = await createSession({
      userId: user._id,
      userAgent: req.get("user-agent"),
      ip: req.ip,
    });
    const accessToken = signAccessToken(user);
    const csrfToken = generateCsrfToken(session._id.toString());
    setAuthCookies(res, { accessToken, refreshToken, csrfToken });
    return res.redirect(302, frontendOrigin || "/");
  } catch (err) {
    logger.warn({ err, code: err?.code, provider: providerName }, "oauth callback failed");
    return res.redirect(302, loginRedirect(err?.code || `${providerName}_auth_failed`));
  }
}
