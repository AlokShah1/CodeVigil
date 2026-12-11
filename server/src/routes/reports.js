import { Router } from "express";
import mongoose from "mongoose";
import PDFDocument from "pdfkit";
import { Scan } from "../models/Scan.js";
import { Finding } from "../models/Finding.js";
import { asyncHandler, httpError } from "../middleware/errors.js";
import { requireAuth } from "../middleware/auth.js";
import { exportLimiter } from "../middleware/rateLimit.js";

export const reportsRouter = Router();

function safeFinding(f) {
  return {
    id: f._id.toString(),
    type: f.type,
    severity: f.severity,
    confidence: f.confidence,
    title: f.title,
    description: f.description,
    filePath: f.filePath,
    line: f.line,
    detector: f.detector,
    evidence: f.evidence || {},
    remediation: f.remediation || "",
    references: f.references || [],
    status: f.status,
  };
}

reportsRouter.get(
  "/:id/export.json",
  requireAuth,
  exportLimiter,
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) throw httpError(404, "not_found", "Scan not found");
    const scan = await Scan.findOne({ _id: req.params.id, userId: req.user._id });
    if (!scan) throw httpError(404, "not_found", "Scan not found");
    const findings = await Finding.find({ scanId: scan._id, userId: req.user._id }).sort({ severity: 1, createdAt: 1 });
    const payload = {
      exportedAt: new Date().toISOString(),
      scan: {
        id: scan._id.toString(),
        targetType: scan.targetType,
        targetLabel: scan.targetLabel,
        status: scan.status,
        createdAt: scan.createdAt,
        finishedAt: scan.finishedAt,
        riskScore: scan.riskScore,
        riskBreakdown: scan.riskBreakdown,
        coverage: scan.coverage,
        counts: scan.counts,
      },
      findings: findings.map(safeFinding),
      notice: "This report contains sanitized findings only. Raw secrets and full source files are not included. A clean scan is not proof of security.",
    };
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="codevigil-scan-${scan._id}.json"`);
    res.json(payload);
  })
);

reportsRouter.get(
  "/:id/export.pdf",
  requireAuth,
  exportLimiter,
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) throw httpError(404, "not_found", "Scan not found");
    const scan = await Scan.findOne({ _id: req.params.id, userId: req.user._id });
    if (!scan) throw httpError(404, "not_found", "Scan not found");
    const findings = await Finding.find({ scanId: scan._id, userId: req.user._id }).sort({ severity: 1, createdAt: 1 });

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="codevigil-scan-${scan._id}.pdf"`);

    const doc = new PDFDocument({ margin: 40, size: "A4", info: { Title: "CodeVigil Scan Report" } });
    doc.pipe(res);

    doc.fontSize(20).fillColor("#0f172a").text("CodeVigil Scan Report");
    doc.moveDown(0.5);
    doc.fontSize(10).fillColor("#334155");
    doc.text(`Target: ${scan.targetLabel}`);
    doc.text(`Target type: ${scan.targetType}`);
    doc.text(`Status: ${scan.status}`);
    doc.text(`Created: ${new Date(scan.createdAt).toISOString()}`);
    doc.text(`Finished: ${scan.finishedAt ? new Date(scan.finishedAt).toISOString() : "N/A"}`);
    doc.text(`Risk score: ${scan.riskScore ?? "N/A"} / 100`);
    doc.moveDown(0.5);
    doc.text("Coverage:");
    doc.text(`- Files discovered: ${scan.coverage?.filesDiscovered ?? 0}`);
    doc.text(`- Files scanned: ${scan.coverage?.filesScanned ?? 0}`);
    doc.text(`- Files skipped: ${scan.coverage?.filesSkipped ?? 0}`);
    doc.text(`- Truncated: ${scan.coverage?.truncated ? "yes" : "no"}`);
    if (scan.coverage?.notes?.length) {
      for (const n of scan.coverage.notes.slice(0, 10)) doc.text(`- Note: ${n}`);
    }
    doc.moveDown(0.5);
    doc.text("Risk score explanation:");
    doc.text("Score is based on finding severity/count with confidence and coverage adjustments. It is not a security certification or guarantee.");
    if (scan.riskBreakdown?.explanation?.formula) doc.text(`Formula: ${scan.riskBreakdown.explanation.formula}`);
    if (scan.riskBreakdown?.uncertaintyPercent != null) doc.text(`Uncertainty adjustment: ${scan.riskBreakdown.uncertaintyPercent}%`);
    doc.moveDown();
    doc.fontSize(12).fillColor("#0f172a").text(`Findings (${findings.length})`);
    doc.moveDown(0.25);

    if (findings.length === 0) {
      doc.fontSize(10).fillColor("#334155").text("No findings were reported. This does not prove the target is secure.");
    }

    for (const f of findings.slice(0, 500)) {
      doc.moveDown(0.5);
      doc.fontSize(10).fillColor("#0f172a").text(`[${f.severity.toUpperCase()}] ${f.title}`, { continued: false });
      doc.fillColor("#334155").text(`Type: ${f.type} | Confidence: ${f.confidence} | Status: ${f.status}`);
      if (f.filePath) doc.text(`Location: ${f.filePath}${f.line ? `:${f.line}` : ""}`);
      if (f.detector) doc.text(`Detector: ${f.detector}`);
      if (f.description) doc.text(`Why: ${String(f.description).slice(0, 800)}`);
      if (f.evidence?.redactedExcerpt) doc.text(`Excerpt (redacted): ${String(f.evidence.redactedExcerpt).slice(0, 500)}`);
      if (f.evidence?.fixedVersion) doc.text(`Fixed version: ${f.evidence.fixedVersion}`);
      if (f.remediation) doc.text(`Remediation: ${String(f.remediation).slice(0, 800)}`);
      if (f.references?.length) {
        doc.text(`References: ${f.references.slice(0, 3).join(" ")}`);
      }
    }

    doc.moveDown();
    doc.fontSize(9).fillColor("#475569").text("Notice: This report excludes raw secrets and full source contents. Findings may include false positives or inconclusive results.", { align: "left" });
    doc.end();
  })
);
