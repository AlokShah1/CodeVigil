import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import mongoose from "mongoose";
import { Router } from "express";
import multer from "multer";
import { Scan } from "../models/Scan.js";
import { Finding } from "../models/Finding.js";
import { asyncHandler, httpError } from "../middleware/errors.js";
import { requireAuth } from "../middleware/auth.js";
import { scanCreateLimiter, generalLimiter } from "../middleware/rateLimit.js";
import { scanCreateSchema, findingUpdateSchema, bulkFindingUpdateSchema } from "../utils/validate.js";
import { parseGithubRepoUrl } from "../scanner/github.js";
import { env } from "../config.js";
import { ensureDir, sha256File, removePath } from "../utils/files.js";
import { getScanQueue, scanJobId, requestScanCancel } from "../services/queue.js";

export const scansRouter = Router();

ensureDir(env.STAGING_DIR);
ensureDir(env.WORKER_TMP_DIR);

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, env.STAGING_DIR),
    filename: (_req, file, cb) => {
      const id = crypto.randomUUID();
      const ext = path.extname(file.originalname || "").slice(0, 20);
      const safeExt = /^[a-zA-Z0-9.]+$/.test(ext) ? ext : "";
      cb(null, `${id}${safeExt}`);
    },
  }),
  limits: { fileSize: env.MAX_UPLOAD_BYTES, files: 1 },
});

function publicScan(scan) {
  return {
    id: scan._id.toString(),
    targetType: scan.targetType,
    targetLabel: scan.targetLabel,
    repoUrl: scan.repoUrl,
    status: scan.status,
    phase: scan.phase,
    progressNote: scan.progressNote,
    errorMessage: scan.errorMessage,
    cancelRequested: scan.cancelRequested,
    createdAt: scan.createdAt,
    startedAt: scan.startedAt,
    finishedAt: scan.finishedAt,
    durationMs: scan.durationMs,
    riskScore: scan.riskScore,
    riskBreakdown: scan.riskBreakdown,
    coverage: scan.coverage,
    skippedFiles: scan.skippedFiles,
    counts: scan.counts,
  };
}

async function enforceUserQuotas(userId) {
  const active = await Scan.countDocuments({
    userId,
    status: { $in: ["queued", "retrieving_files", "scanning_secrets", "checking_dependencies", "checking_configurations"] },
  });
  if (active >= env.PER_USER_ACTIVE_SCANS) {
    throw httpError(429, "quota_active_scans", "You already have the maximum number of active scans. Wait for one to finish or cancel it.");
  }
  const since = new Date(Date.now() - 60 * 60 * 1000);
  const recent = await Scan.countDocuments({ userId, createdAt: { $gte: since } });
  if (recent >= env.PER_USER_SCANS_PER_HOUR) {
    throw httpError(429, "quota_rate", "Scan creation rate limit reached. Please try again later.");
  }
}

scansRouter.post(
  "/",
  requireAuth,
  scanCreateLimiter,
  upload.single("file"),
  asyncHandler(async (req, res) => {
    const parsed = scanCreateSchema.parse({
      targetType: req.body.targetType,
      repoUrl: req.body.repoUrl || undefined,
      idempotencyKey: req.body.idempotencyKey || undefined,
    });

    if (parsed.idempotencyKey) {
      const existing = await Scan.findOne({ userId: req.user._id, idempotencyKey: parsed.idempotencyKey });
      if (existing) return res.status(200).json({ scan: publicScan(existing), idempotent: true });
    }

    await enforceUserQuotas(req.user._id);

    let targetLabel = "";
    let repoUrl = null;
    let staging = null;

    if (parsed.targetType === "github") {
      const repo = parseGithubRepoUrl(parsed.repoUrl);
      if (!repo) throw httpError(400, "invalid_repo_url", "Enter a valid public GitHub repository URL (https://github.com/owner/repo).");
      targetLabel = repo.canonical;
      repoUrl = repo.canonical;
    } else if (parsed.targetType === "env" || parsed.targetType === "zip") {
      const file = req.file;
      if (!file) throw httpError(400, "file_required", "A file upload is required for this scan type.");
      const originalName = (file.originalname || "upload").slice(0, 200);
      const ext = path.extname(originalName).toLowerCase();
      if (parsed.targetType === "env") {
        const ok = originalName.toLowerCase().includes(".env") || ext === ".env" || ext === ".txt" || ext === "";
        if (!ok) { await removePath(file.path); throw httpError(400, "invalid_file_type", "Only .env-style text files are supported for env scans."); }
      }
      if (parsed.targetType === "zip") {
        if (ext !== ".zip") { await removePath(file.path); throw httpError(400, "invalid_file_type", "Only .zip files are supported for project ZIP scans."); }
        const fd = await fs.promises.open(file.path, "r");
        try {
          const buf = Buffer.alloc(4);
          await fd.read(buf, 0, 4, 0);
          if (!(buf[0] === 0x50 && buf[1] === 0x4b)) { await removePath(file.path); throw httpError(400, "invalid_zip", "Uploaded file is not a valid ZIP archive."); }
        } finally { await fd.close(); }
      }
      const hash = await sha256File(file.path);
      staging = {
        stagingId: path.basename(file.path),
        filePath: file.path,
        originalName,
        size: file.size,
        sha256: hash,
      };
      targetLabel = originalName;
    } else {
      throw httpError(400, "invalid_target", "Unsupported scan target type.");
    }

    const scan = await Scan.create({
      userId: req.user._id,
      targetType: parsed.targetType,
      targetLabel,
      repoUrl,
      status: "queued",
      phase: "queued",
      progressNote: "Scan queued",
      staging,
      ...(parsed.idempotencyKey ? { idempotencyKey: parsed.idempotencyKey } : {}),
    });

    const queue = getScanQueue();
    await queue.add("scan", { scanId: scan._id.toString() }, { jobId: scanJobId(scan._id.toString()) });

    res.status(201).json({ scan: publicScan(scan) });
  })
);

scansRouter.get("/", requireAuth, generalLimiter, asyncHandler(async (req, res) => {
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
  const page = Math.max(1, Number(req.query.page) || 1);
  const status = typeof req.query.status === "string" ? req.query.status : null;
  const targetType = typeof req.query.targetType === "string" ? req.query.targetType : null;
  const search = typeof req.query.q === "string" ? req.query.q.trim() : "";
  const q = { userId: req.user._id };
  if (status) q.status = status;
  if (targetType) q.targetType = targetType;
  if (search) {
    const escaped = search.slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    q.targetLabel = { $regex: escaped, $options: "i" };
  }
  const [items, total] = await Promise.all([
    Scan.find(q).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Scan.countDocuments(q),
  ]);
  res.json({ scans: items.map(publicScan), page, limit, total });
}));

scansRouter.get("/summary", requireAuth, generalLimiter, asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const [totalScans, recent, latest, agg, findingStats] = await Promise.all([
    Scan.countDocuments({ userId }),
    Scan.find({ userId }).sort({ createdAt: -1 }).limit(5),
    Scan.findOne({ userId }).sort({ createdAt: -1 }),
    Scan.aggregate([
      { $match: { userId } },
      { $group: { _id: null, critical: { $sum: "$counts.critical" }, high: { $sum: "$counts.high" }, medium: { $sum: "$counts.medium" }, low: { $sum: "$counts.low" }, info: { $sum: "$counts.info" }, totalFindings: { $sum: "$counts.total" } } },
    ]),
    Finding.aggregate([
      { $match: { userId } },
      {
        $group: {
          _id: { status: "$status", type: "$type", severity: "$severity" },
          count: { $sum: 1 },
        },
      },
    ]),
  ]);
  const totals = agg[0] || { critical: 0, high: 0, medium: 0, low: 0, info: 0, totalFindings: 0 };
  const openTotals = { critical: 0, high: 0, medium: 0, low: 0, info: 0, total: 0 };
  const byStatus = { open: 0, reviewed: 0, dismissed: 0 };
  const byType = { secret: 0, dependency: 0, config: 0 };
  for (const row of findingStats) {
    const st = row._id?.status;
    const tp = row._id?.type;
    const sv = row._id?.severity;
    const c = row.count || 0;
    if (st && byStatus[st] != null) byStatus[st] += c;
    if (tp && byType[tp] != null) byType[tp] += c;
    if (st === "open") {
      openTotals.total += c;
      if (sv && openTotals[sv] != null) openTotals[sv] += c;
    }
  }
  res.json({
    totalScans,
    totals: { critical: totals.critical, high: totals.high, medium: totals.medium, low: totals.low, info: totals.info, totalFindings: totals.totalFindings },
    openTotals,
    byStatus,
    byType,
    latestScan: latest ? publicScan(latest) : null,
    recentScans: recent.map(publicScan),
  });
}));

scansRouter.get("/:id", requireAuth, generalLimiter, asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw httpError(404, "not_found", "Scan not found");
  const scan = await Scan.findOne({ _id: req.params.id, userId: req.user._id });
  if (!scan) throw httpError(404, "not_found", "Scan not found");
  res.json({ scan: publicScan(scan) });
}));

scansRouter.get("/:id/findings", requireAuth, generalLimiter, asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw httpError(404, "not_found", "Scan not found");
  const scan = await Scan.findOne({ _id: req.params.id, userId: req.user._id });
  if (!scan) throw httpError(404, "not_found", "Scan not found");
  const { severity, type, confidence, status, q } = req.query;
  const filter = { scanId: scan._id, userId: req.user._id };
  if (severity) filter.severity = severity;
  if (type) filter.type = type;
  if (confidence) filter.confidence = confidence;
  if (status) filter.status = status;
  if (q && typeof q === "string") {
    const escaped = q.slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [
      { title: { $regex: escaped, $options: "i" } },
      { filePath: { $regex: escaped, $options: "i" } },
      { detector: { $regex: escaped, $options: "i" } },
    ];
  }
  const findings = await Finding.find(filter).sort({ severity: 1, createdAt: 1 }).limit(1000);
  res.json({
    findings: findings.map((f) => ({
      id: f._id.toString(),
      type: f.type,
      severity: f.severity,
      confidence: f.confidence,
      title: f.title,
      description: f.description,
      filePath: f.filePath,
      line: f.line,
      detector: f.detector,
      evidence: f.evidence,
      remediation: f.remediation,
      references: f.references,
      status: f.status,
      dismissedReason: f.dismissedReason,
      createdAt: f.createdAt,
    })),
  });
}));

scansRouter.patch("/:id/findings", requireAuth, generalLimiter, asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw httpError(404, "not_found", "Scan not found");
  const scan = await Scan.findOne({ _id: req.params.id, userId: req.user._id });
  if (!scan) throw httpError(404, "not_found", "Scan not found");
  const data = bulkFindingUpdateSchema.parse(req.body);
  const validIds = data.ids.filter((id) => mongoose.isValidObjectId(id));
  if (!validIds.length) throw httpError(400, "invalid_id", "No valid finding IDs provided");
  const dismissedReason = data.status === "dismissed" ? (data.dismissedReason || null) : null;
  const result = await Finding.updateMany(
    { _id: { $in: validIds }, scanId: scan._id, userId: req.user._id },
    { $set: { status: data.status, dismissedReason } }
  );
  res.json({ updatedCount: result.modifiedCount ?? 0, status: data.status, dismissedReason });
}));

scansRouter.patch("/:id/findings/:findingId", requireAuth, generalLimiter, asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw httpError(404, "not_found", "Scan not found");
  if (!mongoose.isValidObjectId(req.params.findingId)) throw httpError(404, "not_found", "Finding not found");
  const scan = await Scan.findOne({ _id: req.params.id, userId: req.user._id });
  if (!scan) throw httpError(404, "not_found", "Scan not found");
  const data = findingUpdateSchema.parse(req.body);
  const finding = await Finding.findOne({ _id: req.params.findingId, scanId: scan._id, userId: req.user._id });
  if (!finding) throw httpError(404, "not_found", "Finding not found");
  finding.status = data.status;
  finding.dismissedReason = data.status === "dismissed" ? (data.dismissedReason || null) : null;
  await finding.save();
  res.json({ finding: { id: finding._id.toString(), status: finding.status, dismissedReason: finding.dismissedReason } });
}));

scansRouter.post("/:id/cancel", requireAuth, generalLimiter, asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw httpError(404, "not_found", "Scan not found");
  const scan = await Scan.findOne({ _id: req.params.id, userId: req.user._id });
  if (!scan) throw httpError(404, "not_found", "Scan not found");
  if (["completed", "partial", "failed", "cancelled"].includes(scan.status)) {
    return res.json({ scan: publicScan(scan), message: "Scan already finished" });
  }
  scan.cancelRequested = true;
  scan.progressNote = "Cancellation requested";
  await scan.save();
  await requestScanCancel(scan._id.toString());
  res.json({ scan: publicScan(scan) });
}));

scansRouter.delete("/:id", requireAuth, generalLimiter, asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw httpError(404, "not_found", "Scan not found");
  const scan = await Scan.findOne({ _id: req.params.id, userId: req.user._id });
  if (!scan) throw httpError(404, "not_found", "Scan not found");
  if (!["completed", "partial", "failed", "cancelled"].includes(scan.status)) {
    await requestScanCancel(scan._id.toString());
  }
  await Finding.deleteMany({ scanId: scan._id, userId: req.user._id });
  if (scan.staging?.filePath) await removePath(scan.staging.filePath);
  if (scan.staging?.extractDir) await removePath(scan.staging.extractDir);
  if (scan.staging?.workspaceDir) await removePath(scan.staging.workspaceDir);
  await scan.deleteOne();
  res.status(204).end();
}));
