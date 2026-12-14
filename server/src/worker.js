import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Worker } from "bullmq";
import mongoose from "mongoose";
import { env } from "./config.js";
import { connectDb } from "./db.js";
import { logger } from "./utils/logger.js";
import { Scan } from "./models/Scan.js";
import { Finding } from "./models/Finding.js";
import { getRedisConnection, getScanQueue, scanJobId, SCAN_QUEUE_NAME, isScanCancelRequested, clearScanCancel } from "./services/queue.js";
import { runScanJob } from "./scanner/engine.js";
import { extractZipToDir } from "./scanner/zip.js";
import { ensureDir, removePath } from "./utils/files.js";

function isActiveStatus(status) {
  return ["queued", "retrieving_files", "scanning_secrets", "checking_dependencies", "checking_configurations"].includes(status);
}

async function markScan(scan, patch) {
  Object.assign(scan, patch);
  await scan.save();
  return scan;
}

async function cleanupStaging(scan) {
  const tasks = [];
  if (scan?.staging?.filePath) tasks.push(removePath(scan.staging.filePath));
  if (scan?.staging?.extractDir) tasks.push(removePath(scan.staging.extractDir));
  if (scan?.staging?.workspaceDir) tasks.push(removePath(scan.staging.workspaceDir));
  const results = await Promise.allSettled(tasks);
  const failures = results.filter((r) => r.status === "rejected");
  if (failures.length) {
    logger.warn({ scanId: scan?._id?.toString(), failures: failures.length }, "staging cleanup had failures");
  }
}

async function processScan(scanId) {
  const scan = await Scan.findById(scanId);
  if (!scan) return;
  if (!isActiveStatus(scan.status) && scan.status !== "queued") return;

  const startedAt = new Date();
  await markScan(scan, { status: "retrieving_files", phase: "retrieving_files", progressNote: "Starting scan", startedAt, errorMessage: null });

  const controller = new AbortController();
  const signal = controller.signal;
  let cancelled = false;
  let lastPhase = "retrieving_files";

  const cancelPoll = setInterval(async () => {
    try {
      const flag = await isScanCancelRequested(scanId);
      const fresh = await Scan.findById(scanId).select("cancelRequested status").lean();
      if (flag || fresh?.cancelRequested) {
        cancelled = true;
        controller.abort();
      }
    } catch {}
  }, 1000);

  const onPhase = async (phase, note) => {
    if (signal.aborted) return;
    lastPhase = phase;
    await Scan.updateOne({ _id: scanId }, { $set: { status: phase, phase, progressNote: note } });
  };

  try {
    if (scan.targetType === "zip") {
      if (!scan.staging?.filePath) throw new Error("Missing staged ZIP file");
      ensureDir(env.WORKER_TMP_DIR);
      const workspaceDir = path.join(path.resolve(env.WORKER_TMP_DIR), `scan-${scan._id}-${Date.now()}`);
      const extractDir = path.join(workspaceDir, "extract");
      await fs.promises.mkdir(extractDir, { recursive: true });
      scan.staging.extractDir = extractDir;
      scan.staging.workspaceDir = workspaceDir;
      await scan.save();
      await onPhase("retrieving_files", "Validating and extracting ZIP safely");
      await extractZipToDir(scan.staging.filePath, extractDir, {
        maxEntries: env.MAX_ZIP_ENTRIES,
        maxTotalBytes: env.MAX_ZIP_TOTAL_BYTES,
        maxEntryBytes: env.MAX_ZIP_ENTRY_BYTES,
        maxRatio: env.MAX_ZIP_RATIO,
      });
    } else if (scan.targetType === "env") {
      if (!scan.staging?.filePath) throw new Error("Missing staged env file");
    }

    const result = await runScanJob({ scan, signal, onPhase });

    const fresh = await Scan.findById(scanId);
    if (!fresh) return;
    if (cancelled || (await isScanCancelRequested(scanId)) || fresh.cancelRequested) {
      await markScan(fresh, { status: "cancelled", phase: lastPhase, progressNote: "Scan cancelled", finishedAt: new Date(), durationMs: Date.now() - startedAt.getTime() });
      return;
    }

    if (!result.ok) {
      if (result.timeout) {
        fresh.coverage = { ...(fresh.coverage || {}), timedOut: true, partial: true, notes: [...(fresh.coverage?.notes || []), "Scan timed out."] };
        await markScan(fresh, { status: "partial", phase: "partial", progressNote: "Scan timed out with partial results", finishedAt: new Date(), durationMs: Date.now() - startedAt.getTime(), errorMessage: "Scan exceeded time limit" });
        return;
      }
      throw result.error || new Error("Scan failed");
    }

    const { findings, coverage, skippedFiles, risk, repoMeta } = result.result;
    await Finding.deleteMany({ scanId: fresh._id });
    if (findings.length) {
      const docs = findings.map((f) => ({ ...f, scanId: fresh._id, userId: fresh.userId }));
      for (let i = 0; i < docs.length; i += 200) {
        await Finding.insertMany(docs.slice(i, i + 200), { ordered: false });
      }
    }
    const counts = risk.counts || { total: 0, critical: 0, high: 0, medium: 0, low: 0, info: 0 };
    const finalStatus = coverage.partial ? "partial" : "completed";
    await markScan(fresh, {
      status: finalStatus,
      phase: finalStatus,
      progressNote: coverage.partial ? "Scan completed with partial coverage" : "Scan completed",
      finishedAt: new Date(),
      durationMs: Date.now() - startedAt.getTime(),
      riskScore: risk.score,
      riskBreakdown: risk,
      coverage,
      skippedFiles: (skippedFiles || []).slice(0, 200),
      counts,
      repoMeta: repoMeta || fresh.repoMeta,
      errorMessage: null,
    });
  } catch (err) {
    const fresh = await Scan.findById(scanId);
    if (!fresh) return;
    if (cancelled || signal.aborted || (await isScanCancelRequested(scanId)) || fresh.cancelRequested) {
      await markScan(fresh, { status: "cancelled", phase: lastPhase, progressNote: "Scan cancelled", finishedAt: new Date(), durationMs: Date.now() - startedAt.getTime() });
    } else {
      const msg = safeErrorMessage(err);
      await markScan(fresh, { status: "failed", phase: lastPhase, progressNote: "Scan failed", finishedAt: new Date(), durationMs: Date.now() - startedAt.getTime(), errorMessage: msg });
      logger.error({ err, scanId }, "scan failed");
    }
  } finally {
    clearInterval(cancelPoll);
    try { await clearScanCancel(scanId); } catch {}
    const fresh = await Scan.findById(scanId);
    if (fresh) await cleanupStaging(fresh);
  }
}

function safeErrorMessage(err) {
  const msg = err?.message || "Scan failed";
  const map = {
    invalid_repo_url: "Invalid GitHub repository URL.",
    private_repo: "Private repositories are not supported.",
    "Missing staged ZIP file": "Uploaded file could not be found for scanning.",
    "Missing staged env file": "Uploaded file could not be found for scanning.",
  };
  if (map[msg]) return map[msg];
  if (msg.startsWith("zip_")) return "The ZIP archive could not be safely processed. It may be malformed, too large, or contain unsafe entries.";
  if (msg.startsWith("github_http_404")) return "Repository not found or not publicly accessible.";
  if (msg.startsWith("github_rate_limited")) return "GitHub rate limit was reached. Please try again later.";
  if (msg.startsWith("github_")) return "GitHub API request failed. Please try again later.";
  if (msg === "response_too_large") return "Repository archive exceeds the maximum downloadable size limit.";
  if (msg === "scan_timeout") return "Scan exceeded time limit.";
  return "Scan failed. Please try again.";
}

async function requeuePendingScans() {
  try {
    const queuedScans = await Scan.find({ status: "queued" }).select("_id").limit(50).lean();
    if (!queuedScans.length) return;
    const queue = getScanQueue();
    for (const s of queuedScans) {
      const scanId = s._id.toString();
      await queue.add("scan", { scanId }, { jobId: scanJobId(scanId) });
    }
    logger.info({ count: queuedScans.length }, "Re-checked pending queued scans");
  } catch (err) {
    logger.warn({ err }, "Failed to re-check queued scans on worker startup");
  }
}

export async function startWorker() {
  ensureDir(env.STAGING_DIR);
  ensureDir(env.WORKER_TMP_DIR);

  const workerConnection = getRedisConnection().duplicate();
  const worker = new Worker(
    SCAN_QUEUE_NAME,
    async (job) => {
      const { scanId } = job.data || {};
      if (!scanId) return;
      await processScan(scanId);
    },
    { connection: workerConnection, concurrency: env.SCAN_CONCURRENCY, lockDuration: 120000 }
  );

  worker.on("failed", (job, err) => logger.error({ jobId: job?.id, err }, "worker job failed"));
  worker.on("error", (err) => logger.error({ err }, "worker error"));
  logger.info({ concurrency: env.SCAN_CONCURRENCY }, "CodeVigil worker started");

  await requeuePendingScans();

  return {
    worker,
    close: async () => {
      await worker.close();
      await workerConnection.quit().catch(() => {});
    },
  };
}

async function main() {
  await connectDb();
  const handle = await startWorker();

  const shutdown = async () => {
    logger.info("worker shutting down");
    await handle.close();
    await mongoose.disconnect();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

const isEntrypoint = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isEntrypoint) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
