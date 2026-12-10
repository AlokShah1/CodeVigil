import { Router } from "express";
import { asyncHandler } from "../middleware/errors.js";
import { requireAuth } from "../middleware/auth.js";
import { settingsSchema } from "../utils/validate.js";
import { Scan } from "../models/Scan.js";
import { Finding } from "../models/Finding.js";
import { revokeAllUserSessions } from "../services/authService.js";
import { clearAuthCookies } from "../utils/cookies.js";

export const settingsRouter = Router();

settingsRouter.get(
  "/",
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json({ settings: { name: req.user.name, email: req.user.email, scanRetentionDays: req.user.settings?.scanRetentionDays ?? 30 } });
  })
);

settingsRouter.patch(
  "/",
  requireAuth,
  asyncHandler(async (req, res) => {
    const data = settingsSchema.parse(req.body);
    if (data.name) req.user.name = data.name;
    if (data.scanRetentionDays) req.user.settings.scanRetentionDays = data.scanRetentionDays;
    await req.user.save();
    res.json({ settings: { name: req.user.name, email: req.user.email, scanRetentionDays: req.user.settings.scanRetentionDays } });
  })
);

settingsRouter.delete(
  "/scans",
  requireAuth,
  asyncHandler(async (req, res) => {
    const scans = await Scan.find({ userId: req.user._id }).select("_id");
    const ids = scans.map((s) => s._id);
    await Finding.deleteMany({ userId: req.user._id, scanId: { $in: ids } });
    await Scan.deleteMany({ userId: req.user._id });
    res.status(204).end();
  })
);

settingsRouter.delete(
  "/account",
  requireAuth,
  asyncHandler(async (req, res) => {
    const scans = await Scan.find({ userId: req.user._id }).select("_id");
    const ids = scans.map((s) => s._id);
    await Finding.deleteMany({ userId: req.user._id, scanId: { $in: ids } });
    await Scan.deleteMany({ userId: req.user._id });
    await revokeAllUserSessions(req.user._id);
    await req.user.deleteOne();
    clearAuthCookies(res);
    res.status(204).end();
  })
);
