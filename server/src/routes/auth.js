import { Router } from "express";
import { User } from "../models/User.js";
import {
  hashPassword,
  verifyPassword,
  createSession,
  rotateSession,
  revokeSessionByRefreshToken,
  revokeAllUserSessions,
  signAccessToken,
} from "../services/authService.js";
import { generateCsrfToken, getSessionIdFromRefresh } from "../utils/csrf.js";
import { setAuthCookies, clearAuthCookies, REFRESH_COOKIE } from "../utils/cookies.js";
import { asyncHandler, httpError } from "../middleware/errors.js";
import { authLimiter } from "../middleware/rateLimit.js";
import { requireAuth } from "../middleware/auth.js";
import { registerSchema, loginSchema } from "../utils/validate.js";

export const authRouter = Router();

// Valid bcrypt hash for constant-time compare when user not found (bcrypt of "dummy-password")
const DUMMY_BCRYPT_HASH = "$2a$12$5N6v0QfP2eYfM1pQ7u8nQeYl7gq4n2pQ9s7rQmJz1QyYk8Hkqj7yS";

authRouter.post(
  "/register",
  authLimiter,
  asyncHandler(async (req, res) => {
    const data = registerSchema.parse(req.body);
    const existing = await User.findOne({ email: data.email });
    if (existing) throw httpError(409, "email_in_use", "An account with that email already exists");
    const passwordHash = await hashPassword(data.password);
    const user = await User.create({ name: data.name, email: data.email, passwordHash });
    const { session, refreshToken } = await createSession({
      userId: user._id,
      userAgent: req.get("user-agent"),
      ip: req.ip,
    });
    const accessToken = signAccessToken(user);
    const csrfToken = generateCsrfToken(session._id.toString());
    setAuthCookies(res, { accessToken, refreshToken, csrfToken });
    res.status(201).json({ user: user.toSafeJSON() });
  })
);

authRouter.post(
  "/login",
  authLimiter,
  asyncHandler(async (req, res) => {
    const data = loginSchema.parse(req.body);
    const user = await User.findOne({ email: data.email });
    // Always run a bcrypt comparison to reduce timing/user-enumeration signal.
    const hashToCheck = user ? user.passwordHash : DUMMY_BCRYPT_HASH;
    const ok = await verifyPassword(data.password, hashToCheck);
    if (!user || !ok) throw httpError(401, "invalid_credentials", "Invalid email or password");
    const { session, refreshToken } = await createSession({
      userId: user._id,
      userAgent: req.get("user-agent"),
      ip: req.ip,
    });
    const accessToken = signAccessToken(user);
    const csrfToken = generateCsrfToken(session._id.toString());
    setAuthCookies(res, { accessToken, refreshToken, csrfToken });
    res.json({ user: user.toSafeJSON() });
  })
);

authRouter.post(
  "/refresh",
  asyncHandler(async (req, res) => {
    const token = req.cookies?.[REFRESH_COOKIE];
    if (!token) throw httpError(401, "unauthorized", "Authentication required");
    const result = await rotateSession(token, { userAgent: req.get("user-agent"), ip: req.ip });
    if (result.error) {
      clearAuthCookies(res);
      throw httpError(401, result.error, "Session expired. Please sign in again.");
    }
    const user = await User.findById(result.userId);
    if (!user) {
      clearAuthCookies(res);
      throw httpError(401, "unauthorized", "Authentication required");
    }
    const accessToken = signAccessToken(user);
    const csrfToken = generateCsrfToken(result.session._id.toString());
    setAuthCookies(res, { accessToken, refreshToken: result.refreshToken, csrfToken });
    res.json({ user: user.toSafeJSON() });
  })
);

authRouter.post(
  "/logout",
  asyncHandler(async (req, res) => {
    const token = req.cookies?.[REFRESH_COOKIE];
    if (token) await revokeSessionByRefreshToken(token);
    clearAuthCookies(res);
    res.cookie("XSRF-TOKEN", generateCsrfToken("anon"), {
      httpOnly: false,
      secure: (process.env.COOKIE_SECURE === "true") || process.env.NODE_ENV === "production",
      sameSite: process.env.COOKIE_SAMESITE || "lax",
      path: "/",
      ...(process.env.COOKIE_DOMAIN ? { domain: process.env.COOKIE_DOMAIN } : {}),
      maxAge: 2 * 60 * 60 * 1000,
    });
    res.status(204).end();
  })
);

authRouter.get("/me", requireAuth, asyncHandler(async (req, res) => {
  res.json({ user: req.user.toSafeJSON() });
}));

authRouter.post("/logout-all", requireAuth, asyncHandler(async (req, res) => {
  await revokeAllUserSessions(req.user._id);
  clearAuthCookies(res);
  res.status(204).end();
}));

authRouter.get("/csrf", asyncHandler(async (req, res) => {
  const sessionId = getSessionIdFromRefresh(req);
  const token = generateCsrfToken(sessionId);
  res.cookie("XSRF-TOKEN", token, {
    httpOnly: false,
    secure: (process.env.COOKIE_SECURE === "true") || process.env.NODE_ENV === "production",
    sameSite: process.env.COOKIE_SAMESITE || "lax",
    path: "/",
    ...(process.env.COOKIE_DOMAIN ? { domain: process.env.COOKIE_DOMAIN } : {}),
    maxAge: 2 * 60 * 60 * 1000,
  });
  res.json({ ok: true });
}));
