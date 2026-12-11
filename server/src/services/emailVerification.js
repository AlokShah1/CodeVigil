import crypto from "node:crypto";
import { env } from "../config.js";
import { User } from "../models/User.js";
import { hashToken } from "./authService.js";
import { sendEmail, isResendTestMode, getResendTestRecipient } from "./resend.js";

const EMAIL_CODE_TTL_MS = 15 * 60 * 1000;

export async function requestEmailVerification(email) {
  const user = await User.findOne({ email });
  if (!user) throw new Error("user_not_found");
  if (isResendTestMode() && email !== getResendTestRecipient()) {
    throw new Error("test_mode_email_restricted");
  }
  if (user.emailVerified) return { ok: true };
  const code = String(Math.floor(100000 + Math.random() * 900000));
  user.emailVerificationTokenHash = hashToken(code);
  user.emailVerificationExpires = new Date(Date.now() + EMAIL_CODE_TTL_MS);
  await user.save();
  const subject = "Your CodeVigil verification code";
  const text = `Your CodeVigil verification code is ${code}. It expires in 15 minutes.`;
  const html = `<p>Your CodeVigil verification code is <strong>${code}</strong>.</p><p>It expires in 15 minutes.</p>`;
  try {
    await sendEmail({ to: email, subject, text, html });
  } catch (e) {
    // Do not fail the request if email delivery is unavailable; the code exists in DB.
  }
  return { ok: true };
}

export async function verifyEmailVerification(email, code) {
  const user = await User.findOne({ email });
  if (!user || !user.emailVerificationTokenHash) throw new Error("verification_required");
  if (user.emailVerified) return { ok: true };
  if (Date.now() > user.emailVerificationExpires.getTime()) throw new Error("verification_expired");
  if (user.emailVerificationTokenHash !== hashToken(code)) throw new Error("invalid_code");
  user.emailVerified = true;
  user.emailVerificationTokenHash = null;
  user.emailVerificationExpires = null;
  await user.save();
  return { ok: true };
}

export async function requestPasswordReset(email) {
  const user = await User.findOne({ email });
  if (!user) throw new Error("user_not_found");
  if (isResendTestMode() && email !== getResendTestRecipient()) {
    throw new Error("test_mode_email_restricted");
  }
  const token = crypto.randomBytes(32).toString("hex");
  user.passwordResetTokenHash = hashToken(token);
  user.passwordResetExpires = new Date(Date.now() + 15 * 60 * 1000);
  await user.save();
  const subject = "Your CodeVigil password reset";
  const text = `Your CodeVigil password reset token is ${token}. It expires in 15 minutes.`;
  const html = `<p>Your CodeVigil password reset token is <strong>${token}</strong>.</p><p>It expires in 15 minutes.</p>`;
  try {
    await sendEmail({ to: email, subject, text, html });
  } catch (e) {
    // ignore delivery failure; token is still stored for test mode
  }
  return { ok: true };
}

export async function resetPassword(email, token, newPassword) {
  if (!token || typeof token !== "string") throw new Error("token_required");
  if (!newPassword || typeof newPassword !== "string" || newPassword.length < 8) throw new Error("invalid_password");
  const user = await User.findOne({ email });
  if (!user) throw new Error("user_not_found");
  if (!user.passwordResetTokenHash) throw new Error("reset_required");
  if (Date.now() > user.passwordResetExpires.getTime()) throw new Error("reset_expired");
  if (user.passwordResetTokenHash !== hashToken(token)) throw new Error("invalid_token");
  const bcrypt = (await import("bcryptjs")).default;
  const passwordHash = await bcrypt.hash(newPassword, 12);
  user.passwordHash = passwordHash;
  user.passwordResetTokenHash = null;
  user.passwordResetExpires = null;
  await user.save();
  return { ok: true };
}
