import mongoose from "mongoose";

const findingSchema = new mongoose.Schema(
  {
    scanId: { type: mongoose.Schema.Types.ObjectId, ref: "Scan", required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    type: { type: String, enum: ["secret", "dependency", "config"], required: true },
    severity: { type: String, enum: ["critical", "high", "medium", "low", "info"], required: true },
    confidence: { type: String, enum: ["confirmed", "high", "medium", "low", "heuristic", "inconclusive"], required: true },
    title: { type: String, required: true },
    description: { type: String, required: true },
    filePath: { type: String, default: null },
    line: { type: Number, default: null },
    detector: { type: String, default: null }, // rule/advisory id
    evidence: { type: mongoose.Schema.Types.Mixed, default: {} }, // MUST be redacted/safe
    remediation: { type: String, default: "" },
    references: { type: [String], default: [] },
    status: { type: String, enum: ["open", "reviewed", "dismissed"], default: "open" },
    dismissedReason: { type: String, default: null },
    fingerprint: { type: String, default: null, index: true },
  },
  { timestamps: true }
);

findingSchema.index({ scanId: 1, severity: 1 });
findingSchema.index({ scanId: 1, type: 1 });

export const Finding = mongoose.model("Finding", findingSchema);
