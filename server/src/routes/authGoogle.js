import { Router } from "express";
import crypto from "node:crypto";
import { env } from "../config.js";
import { asyncHandler, httpError } from "../middleware/errors.js";
import {
  getGoogleAuthUrl,
  resolveGoogleCallbackUrl,
  verifyIdToken,
  exchangeCodeForTokens,
  resolveGoogleUser,
} from "../services/googleOAuth.js";
import { createSession, signAccessToken } from "../services/authService.js";
import { generateCsrfToken } from "../utils/csrf.js";
import { setAuthCookies } from "../utils/cookies.js";
import { logger } from "../utils/logger.js";

export const authGoogleRouter = Router();

function oauthStateCookieOptions() {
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

authGoogleRouter.get("/google", asyncHandler(async (req, res) => {
  let state;
  try {
    state = crypto.randomBytes(16).toString("hex");
  } catch {
    throw httpError(500, "state_error", "Could not generate OAuth state");
  }
  const redirectUri = resolveGoogleCallbackUrl(req);
  const url = getGoogleAuthUrl(state, redirectUri);
  res.cookie("oauth_state", state, oauthStateCookieOptions());
  return res.redirect(url);
}));

authGoogleRouter.get("/google/callback", asyncHandler(async (req, res) => {
  const frontendOrigin = env.clientOrigins[0] || "";
  const loginRedirect = (code) => `${frontendOrigin}/login?error=${encodeURIComponent(code)}`;

  const clearOpts = oauthStateCookieOptions();
  delete clearOpts.maxAge;
  res.clearCookie("oauth_state", clearOpts);

  if (req.query.error) {
    return res.redirect(302, loginRedirect("google_cancelled"));
  }

  try {
    const state = req.query.state;
    const cookieState = req.cookies?.oauth_state;
    if (!state || !cookieState || state !== cookieState) {
      throw httpError(400, "invalid_state", "Invalid OAuth state");
    }
    const code = req.query.code;
    if (!code) throw httpError(400, "missing_code", "Missing authorization code");

    const redirectUri = resolveGoogleCallbackUrl(req);
    const tokens = await exchangeCodeForTokens(String(code), redirectUri);
    const payload = await verifyIdToken(tokens.id_token);
    const user = await resolveGoogleUser(payload);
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
    logger.warn({ err, code: err?.code }, "google oauth callback failed");
    return res.redirect(302, loginRedirect(err?.code || "google_auth_failed"));
  }
}));
