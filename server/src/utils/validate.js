import { z } from "zod";

export const registerSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(254).transform((v) => v.toLowerCase()),
  password: z.string().min(8).max(128),
});

export const loginSchema = z.object({
  email: z.string().trim().email().max(254).transform((v) => v.toLowerCase()),
  password: z.string().min(1).max(128),
});

export const scanCreateSchema = z.object({
  targetType: z.enum(["github", "env", "zip"]),
  repoUrl: z.string().trim().url().max(500).optional(),
  idempotencyKey: z.string().trim().min(8).max(128).optional(),
}).superRefine((val, ctx) => {
  if (val.targetType === "github") {
    if (!val.repoUrl) ctx.addIssue({ code: "custom", message: "repoUrl is required for GitHub scans", path: ["repoUrl"] });
  }
});

export const settingsSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  scanRetentionDays: z.number().int().min(1).max(365).optional(),
});

export const findingUpdateSchema = z.object({
  status: z.enum(["open", "reviewed", "dismissed"]),
  dismissedReason: z.string().trim().max(500).optional().nullable(),
});

export const bulkFindingUpdateSchema = z.object({
  ids: z.array(z.string().trim().min(1)).min(1).max(200),
  status: z.enum(["open", "reviewed", "dismissed"]),
  dismissedReason: z.string().trim().max(500).optional().nullable(),
});

export function parseBody(schema, body) {
  return schema.parse(body);
}

const normalizedEmail = z.string().trim().email().max(254).transform((v) => v.toLowerCase());

export const emailRequestSchema = z.object({
  email: normalizedEmail,
});

export const emailVerifySchema = z.object({
  email: normalizedEmail,
  code: z.string().trim().regex(/^\d{6}$/),
});

export const passwordForgotSchema = z.object({
  email: normalizedEmail,
});

export const passwordResetSchema = z.object({
  email: normalizedEmail,
  token: z.string().trim().min(1).max(128),
  newPassword: z.string().min(8).max(128),
});