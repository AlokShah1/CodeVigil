import { Router } from "express";
import { authLimiter } from "../middleware/rateLimit.js";
import { asyncHandler, httpError } from "../middleware/errors.js";
import { emailRequestSchema, emailVerifySchema, passwordForgotSchema, passwordResetSchema } from "../utils/validate.js";
import {
  requestEmailVerification,
  verifyEmailVerification,
  requestPasswordReset,
  resetPassword,
} from "../services/emailVerification.js";

export const authEmailRouter = Router();

function mapServiceError(e) {
  const msg = e?.message || "request_failed";
  if (msg === "user_not_found") return httpError(404, "user_not_found", "User not found");
  if (msg === "test_mode_email_restricted") {
    return httpError(403, "test_mode_email_restricted", "Email delivery is restricted to the test recipient in test mode");
  }
  if (msg === "email_unavailable") {
    return httpError(503, "email_unavailable", "Email service is not configured");
  }
  if (msg === "email_delivery_failed") {
    return httpError(502, "email_delivery_failed", "Could not deliver email. Check Resend configuration.");
  }
  if (msg === "verification_expired" || msg === "reset_expired") {
    return httpError(400, msg, "The code or token has expired. Please request a new one.");
  }
  if (msg === "invalid_code" || msg === "invalid_token") {
    return httpError(400, msg, "Invalid verification code or reset token.");
  }
  if (msg === "verification_required" || msg === "reset_required") {
    return httpError(400, msg, "No active verification or reset request found.");
  }
  return httpError(400, "request_failed", msg);
}

authEmailRouter.post("/email/request", authLimiter, asyncHandler(async (req, res) => {
  const data = emailRequestSchema.parse(req.body);
  try {
    await requestEmailVerification(data.email);
  } catch (e) {
    throw mapServiceError(e);
  }
  res.json({ ok: true });
}));

authEmailRouter.post("/email/verify", authLimiter, asyncHandler(async (req, res) => {
  const data = emailVerifySchema.parse(req.body);
  try {
    await verifyEmailVerification(data.email, data.code);
  } catch (e) {
    throw mapServiceError(e);
  }
  res.json({ ok: true });
}));

authEmailRouter.post("/password/forgot", authLimiter, asyncHandler(async (req, res) => {
  const data = passwordForgotSchema.parse(req.body);
  try {
    await requestPasswordReset(data.email);
  } catch (e) {
    throw mapServiceError(e);
  }
  res.json({ ok: true });
}));

authEmailRouter.post("/password/reset", authLimiter, asyncHandler(async (req, res) => {
  const data = passwordResetSchema.parse(req.body);
  try {
    await resetPassword(data.email, data.token, data.newPassword);
  } catch (e) {
    throw mapServiceError(e);
  }
  res.json({ ok: true });
}));
