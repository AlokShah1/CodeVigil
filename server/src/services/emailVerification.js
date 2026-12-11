import crypto from "node:crypto";
import { env } from "../config.js";
import { User } from "../models/User.js";
import { hashPassword, hashToken, revokeAllUserSessions } from "./authService.js";
import { sendEmail, isResendTestMode, getResendTestRecipient } from "./resend.js";
import { logger } from "../utils/logger.js";

const EMAIL_CODE_TTL_MS = 15 * 60 * 1000;

function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

async function deliverEmailOrHandle(payload) {
  if (!env.RESEND_API_KEY && env.NODE_ENV === "test") return;
  try {
    await sendEmail(payload);
  } catch (e) {
    logger.error({ err: e }, "email delivery failed");
    if (e?.message === "resend_not_configured") throw new Error("email_unavailable");
    if (e?.message === "test_mode_email_restricted") throw e;
    throw new Error("email_delivery_failed");
  }
}

export async function requestEmailVerification(email) {
  const normalized = normalizeEmail(email);
  const user = await User.findOne({ email: normalized });
  if (!user) throw new Error("user_not_found");
  if (isResendTestMode() && normalized !== normalizeEmail(getResendTestRecipient())) {
    throw new Error("test_mode_email_restricted");
  }
  if (user.emailVerified) return { ok: true };
  const code = String(crypto.randomInt(100000, 1000000));
  user.emailVerificationTokenHash = hashToken(code);
  user.emailVerificationExpires = new Date(Date.now() + EMAIL_CODE_TTL_MS);
  await user.save();
  const subject = "Your CodeVigil verification code";
  const text = `Your CodeVigil verification code is ${code}. It expires in 15 minutes.`;
  const html = `<p>Your CodeVigil verification code is <strong>${code}</strong>.</p><p>It expires in 15 minutes.</p>`;
  await deliverEmailOrHandle({ to: normalized, subject, text, html });
  return { ok: true };
}

export async function verifyEmailVerification(email, code) {
  const normalized = normalizeEmail(email);
  const user = await User.findOne({ email: normalized });
  if (!user || !user.emailVerificationTokenHash) throw new Error("verification_required");
  if (user.emailVerified) return { ok: true };
  if (!user.emailVerificationExpires || Date.now() > user.emailVerificationExpires.getTime()) {
    throw new Error("verification_expired");
  }
  if (user.emailVerificationTokenHash !== hashToken(code)) throw new Error("invalid_code");
  user.emailVerified = true;
  user.emailVerificationTokenHash = null;
  user.emailVerificationExpires = null;
  await user.save();
  return { ok: true };
}

export async function requestPasswordReset(email) {
  const normalized = normalizeEmail(email);
  if (isResendTestMode() && normalized !== normalizeEmail(getResendTestRecipient())) {
    throw new Error("test_mode_email_restricted");
  }
  const user = await User.findOne({ email: normalized });
  // Return silently when account does not exist to prevent user enumeration.
  if (!user) return { ok: true };
  const token = crypto.randomBytes(32).toString("hex");
  user.passwordResetTokenHash = hashToken(token);
  user.passwordResetExpires = new Date(Date.now() + 15 * 60 * 1000);
  await user.save();
  const subject = "Your CodeVigil password reset";
  const text = `Your CodeVigil password reset token is ${token}. It expires in 15 minutes.`;
  const html = `<p>Your CodeVigil password reset token is <strong>${token}</strong>.</p><p>It expires in 15 minutes.</p>`;
  await deliverEmailOrHandle({ to: normalized, subject, text, html });
  return { ok: true };
}

export async function resetPassword(email, token, newPassword) {
  if (!token || typeof token !== "string") throw new Error("token_required");
  if (!newPassword || typeof newPassword !== "string" || newPassword.length < 8) throw new Error("invalid_password");
  const normalized = normalizeEmail(email);
  const user = await User.findOne({ email: normalized });
  if (!user || !user.passwordResetTokenHash) throw new Error("reset_required");
  if (!user.passwordResetExpires || Date.now() > user.passwordResetExpires.getTime()) {
    throw new Error("reset_expired");
  }
  if (user.passwordResetTokenHash !== hashToken(token)) throw new Error("invalid_token");
  user.passwordHash = await hashPassword(newPassword);
  user.passwordResetTokenHash = null;
  user.passwordResetExpires = null;
  await user.save();
  await revokeAllUserSessions(user._id);
  return { ok: true };
}
