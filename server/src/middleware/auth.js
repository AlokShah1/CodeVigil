import { verifyAccessToken } from "../services/authService.js";
import { User } from "../models/User.js";
import { ACCESS_COOKIE } from "../utils/cookies.js";

export async function requireAuth(req, res, next) {
  const token = req.cookies?.[ACCESS_COOKIE];
  if (!token) return res.status(401).json({ error: { code: "unauthorized", message: "Authentication required" } });
  try {
    const payload = verifyAccessToken(token);
    const user = await User.findById(payload.sub);
    if (!user) return res.status(401).json({ error: { code: "unauthorized", message: "Authentication required" } });
    req.user = user;
    req.auth = { userId: user._id.toString() };
    next();
  } catch {
    return res.status(401).json({ error: { code: "unauthorized", message: "Authentication required" } });
  }
}

// Optional auth - sets req.user if present, doesn't fail.
export async function optionalAuth(req, _res, next) {
  const token = req.cookies?.[ACCESS_COOKIE];
  if (!token) return next();
  try {
    const payload = verifyAccessToken(token);
    const user = await User.findById(payload.sub);
    if (user) {
      req.user = user;
      req.auth = { userId: user._id.toString() };
    }
  } catch {
    // ignore
  }
  next();
}
