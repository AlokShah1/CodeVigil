import { Router } from "express";
import crypto from "node:crypto";
import { env } from "../config.js";
import { asyncHandler, httpError } from "../middleware/errors.js";
import {
  getGoogleAuthUrl,
  verifyIdToken,
  exchangeCodeForTokens,
  resolveGoogleUser,
} from "../services/googleOAuth.js";
import { createSession, signAccessToken } from "../services/authService.js";
import { generateCsrfToken } from "../utils/csrf.js";
import { setAuthCookies } from "../utils/cookies.js";

export const authGoogleRouter = Router();

authGoogleRouter.get("/google", asyncHandler(async (req, res) => {
  let state;
  try {
    state = crypto.randomBytes(16).toString("hex");
  } catch {
    throw httpError(500, "state_error", "Could not generate OAuth state");
  }
  res.cookie("oauth_state", state, { httpOnly: false, sameSite: "lax", path: "/" });
  const url = getGoogleAuthUrl(state);
  return res.redirect(url);
}));

authGoogleRouter.get("/google/callback", asyncHandler(async (req, res) => {
  const state = req.query.state;
  const cookieState = req.cookies?.oauth_state;
  if (!state || !cookieState || state !== cookieState) {
    throw httpError(400, "invalid_state", "Invalid OAuth state");
  }
  const code = req.query.code;
  if (!code) throw httpError(400, "missing_code", "Missing authorization code");
  let redirectUri;
  if (env.GOOGLE_CALLBACK_URL) {
    redirectUri = env.GOOGLE_CALLBACK_URL;
  } else {
    const proto = req.protocol || "http";
    redirectUri = `${proto}://${req.get("host")}/api/v1/auth/google/callback`;
  }
  const tokens = await exchangeCodeForTokens(code, redirectUri);
  const payload = verifyIdToken(tokens.id_token);
  const user = await resolveGoogleUser(payload);
  const { session, refreshToken } = await createSession({
    userId: user._id,
    userAgent: req.get("user-agent"),
    ip: req.ip,
  });
  const accessToken = signAccessToken(user);
  const csrfToken = generateCsrfToken(session._id.toString());
  setAuthCookies(res, { accessToken, refreshToken, csrfToken });
  res.redirect(302, env.clientOrigins[0] || "/");
}));
