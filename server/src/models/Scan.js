import mongoose from "mongoose";

const SCAN_STATUSES = [
  "queued",
  "retrieving_files",
  "scanning_secrets",
  "checking_dependencies",
  "checking_configurations",
  "completed",
  "partial",
  "cancelled",
  "failed",
];

const scanSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    targetType: { type: String, enum: ["github", "env", "zip"], required: true },
    targetLabel: { type: String, required: true }, // repo URL or filename (no contents)
    repoUrl: { type: String, default: null },
    repoMeta: {
      owner: String,
      repo: String,
      defaultBranch: String,
      refSha: String,
    },
    status: { type: String, enum: SCAN_STATUSES, default: "queued", index: true },
    phase: { type: String, default: "queued" },
    progressNote: { type: String, default: "" }, // meaningful phase note, not fake percent
    errorMessage: { type: String, default: null },
    cancelRequested: { type: Boolean, default: false, index: true },
    startedAt: { type: Date, default: null },
    finishedAt: { type: Date, default: null },
    durationMs: { type: Number, default: null },
    riskScore: { type: Number, default: null },
    riskBreakdown: { type: mongoose.Schema.Types.Mixed, default: null },
    coverage: {
      filesDiscovered: { type: Number, default: 0 },
      filesScanned: { type: Number, default: 0 },
      filesSkipped: { type: Number, default: 0 },
      truncated: { type: Boolean, default: false },
      notes: { type: [String], default: [] },
    },
    skippedFiles: {
      type: [
        {
          path: String,
          reason: String,
        },
      ],
      default: [],
    },
    counts: {
      total: { type: Number, default: 0 },
      critical: { type: Number, default: 0 },
      high: { type: Number, default: 0 },
      medium: { type: Number, default: 0 },
      low: { type: Number, default: 0 },
      info: { type: Number, default: 0 },
    },
    // Staging reference for uploads (path/id only, never content)
    staging: {
      stagingId: String,
      originalName: String,
      size: Number,
      sha256: String,
      filePath: String,
      extractDir: String,
      workspaceDir: String,
    },
    options: { type: mongoose.Schema.Types.Mixed, default: {} },
    idempotencyKey: { type: String },
    requestedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

scanSchema.index({ userId: 1, createdAt: -1 });
scanSchema.index(
  { userId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: "string" } } }
);

export const Scan = mongoose.model("Scan", scanSchema);
export { SCAN_STATUSES };
