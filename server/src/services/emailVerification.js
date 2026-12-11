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

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function buildAuthEmailHtml({ heading, subtitle, label, value, isCompactCode = true, expiryNote = "This code expires in 15 minutes." }) {
  const safeHeading = escapeHtml(heading);
  const safeSubtitle = escapeHtml(subtitle);
  const safeLabel = escapeHtml(label);
  const safeValue = escapeHtml(value);
  const safeExpiry = escapeHtml(expiryNote);

  const codeStyle = isCompactCode
    ? "font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;font-size:38px;font-weight:700;letter-spacing:10px;color:#7A263B;margin:0;line-height:1.2;"
    : "font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;font-size:17px;font-weight:600;letter-spacing:0.6px;color:#7A263B;margin:0;line-height:1.5;word-break:break-all;";

  return `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:0;background-color:#F6F0E8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;color:#2E1B22;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#F6F0E8;padding:40px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:540px;background-color:#FFFCF7;border:1px solid #DCCFC2;border-radius:16px;overflow:hidden;box-shadow:0 8px 28px rgba(46,27,34,0.08);">
            <tr>
              <td align="center" style="background:linear-gradient(135deg,#7A263B 0%,#5E1D30 100%);padding:28px 24px 24px 24px;">
                <div style="display:inline-block;padding:8px 16px;border:1px solid rgba(213,181,104,0.55);border-radius:999px;font-size:12px;font-weight:600;letter-spacing:2px;text-transform:uppercase;color:#F7EFE9;">
                  CodeVigil Security
                </div>
                <h1 style="margin:14px 0 0 0;font-size:26px;font-weight:700;line-height:1.25;color:#FFFCF7;text-align:center;">
                  ${safeHeading}
                </h1>
              </td>
            </tr>
            <tr>
              <td align="center" style="padding:32px 28px 28px 28px;text-align:center;">
                <p style="margin:0 0 24px 0;font-size:16px;line-height:1.6;color:#6F5D61;text-align:center;">
                  ${safeSubtitle}
                </p>
                <div style="margin:0 auto 24px auto;padding:22px 20px;background-color:#F6F0E8;border:1.5px solid #C5A15B;border-radius:12px;text-align:center;">
                  <div style="margin:0 0 10px 0;font-size:12px;font-weight:700;letter-spacing:1.6px;text-transform:uppercase;color:#8B6A33;">
                    ${safeLabel}
                  </div>
                  <p style="${codeStyle}">
                    ${safeValue}
                  </p>
                </div>
                <p style="margin:0 0 10px 0;font-size:15px;font-weight:600;color:#2E1B22;text-align:center;">
                  ${safeExpiry}
                </p>
                <p style="margin:0;font-size:13px;line-height:1.5;color:#6F5D61;text-align:center;">
                  If you did not request this, you can safely ignore this email.
                </p>
              </td>
            </tr>
            <tr>
              <td align="center" style="padding:16px 24px;border-top:1px solid #EDE2D6;background-color:#FAF4EC;font-size:12px;color:#6F5D61;text-align:center;">
                CodeVigil · Repository &amp; Configuration Security Scanner
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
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
  const html = buildAuthEmailHtml({
    heading: "Verify your email",
    subtitle: "Enter this 6-digit verification code in CodeVigil Settings to confirm your email address.",
    label: "Verification Code",
    value: code,
    isCompactCode: true,
    expiryNote: "This verification code expires in 15 minutes.",
  });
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
  const html = buildAuthEmailHtml({
    heading: "Reset your password",
    subtitle: "Copy and paste this reset token into the CodeVigil password reset form to choose a new password.",
    label: "Password Reset Token",
    value: token,
    isCompactCode: false,
    expiryNote: "This reset token expires in 15 minutes.",
  });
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
