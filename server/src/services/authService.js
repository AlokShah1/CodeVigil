import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { env } from "../config.js";
import { Session } from "../models/Session.js";

const ACCESS_TTL = "15m";
const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function signAccessToken(user) {
  return jwt.sign({ sub: user._id.toString(), email: user.email }, env.JWT_ACCESS_SECRET, {
    expiresIn: ACCESS_TTL,
  });
}

export function signRefreshToken(session) {
  return jwt.sign(
    { sub: session.userId.toString(), sid: session._id.toString(), fam: session.familyId },
    env.JWT_REFRESH_SECRET,
    { expiresIn: "7d" }
  );
}

export function verifyAccessToken(token) {
  return jwt.verify(token, env.JWT_ACCESS_SECRET);
}

export function verifyRefreshToken(token) {
  return jwt.verify(token, env.JWT_REFRESH_SECRET);
}

export async function hashPassword(password) {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password, hash) {
  return bcrypt.compare(password, hash);
}

export function newFamilyId() {
  return crypto.randomUUID();
}

export async function createSession({ userId, userAgent, ip, familyId = newFamilyId() }) {
  const placeholder = crypto.randomBytes(32).toString("hex");
  const session = await Session.create({
    userId,
    refreshTokenHash: hashToken(placeholder),
    familyId,
    expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
    userAgent: (userAgent || "").slice(0, 300),
    ip: (ip || "").slice(0, 100),
  });
  const refreshToken = signRefreshToken(session);
  session.refreshTokenHash = hashToken(refreshToken);
  await session.save();
  return { session, refreshToken };
}

export async function rotateSession(refreshToken, meta = {}) {
  let payload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch {
    return { error: "invalid_refresh" };
  }
  const tokenHash = hashToken(refreshToken);
  const session = await Session.findById(payload.sid);
  if (!session || session.userId.toString() !== payload.sub) {
    return { error: "invalid_refresh" };
  }
  // reuse detection: token hash doesn't match current OR session already revoked/replaced
  if (session.revokedAt || session.replacedByTokenHash || session.refreshTokenHash !== tokenHash) {
    // revoke entire family
    await Session.updateMany({ familyId: session.familyId, revokedAt: null }, { $set: { revokedAt: new Date() } });
    return { error: "refresh_reuse_detected" };
  }
  if (session.expiresAt.getTime() < Date.now()) {
    return { error: "expired_refresh" };
  }
  const { session: newSession, refreshToken: newRefresh } = await createSession({
    userId: session.userId,
    userAgent: meta.userAgent,
    ip: meta.ip,
    familyId: session.familyId,
  });
  session.revokedAt = new Date();
  session.replacedByTokenHash = newSession.refreshTokenHash;
  await session.save();
  return { session: newSession, refreshToken: newRefresh, userId: session.userId };
}

export async function revokeSessionByRefreshToken(refreshToken) {
  try {
    const payload = verifyRefreshToken(refreshToken);
    const tokenHash = hashToken(refreshToken);
    const session = await Session.findById(payload.sid);
    if (session && session.refreshTokenHash === tokenHash && !session.revokedAt) {
      session.revokedAt = new Date();
      await session.save();
    }
  } catch {
    // ignore invalid token on logout
  }
}

export async function revokeAllUserSessions(userId) {
  await Session.updateMany({ userId, revokedAt: null }, { $set: { revokedAt: new Date() } });
}
