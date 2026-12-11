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
  if (msg === "test_mode_email_restricted") return httpError(403, "test_mode_email_restricted", "Email delivery is restricted to the test recipient in test mode");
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
