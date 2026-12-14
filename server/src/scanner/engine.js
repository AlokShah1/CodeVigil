import path from "node:path";
import fs from "node:fs";
import crypto from "node:crypto";
import { env } from "../config.js";
import { scanTextForSecrets } from "./secrets.js";
import { parsePackageJson, parsePackageLock, parseRequirementsTxt, selectDepsForQuery } from "./deps.js";
import { queryOsvBatch, hydrateVulns, extractSeverity, extractFixedVersion } from "./osv.js";
import { scanConfigText } from "./configRules.js";
import { calculateRiskScore } from "./risk.js";
import { parseGithubRepoUrl, fetchRepoMeta, fetchRepoTree, fetchBlobRaw, fetchRepoArchiveZip } from "./github.js";
import { extractZipToDir, listFilesRecursive } from "./zip.js";
import { ensureDir, isProbablyText, readTextFileBounded, removePath } from "../utils/files.js";

const SUPPORTED_TEXT_EXTS = new Set([
  ".js",".ts",".jsx",".tsx",".mjs",".cjs",".json",".yml",".yaml",".env",".txt",".md",".py",".rb",".go",".java",".toml",".ini",".cfg",".conf",".xml",".html",".css",".sh",".ps1",
]);
const SUPPORTED_FILENAMES = new Set(["dockerfile", ".env", ".env.local", ".env.production", ".env.development", "package.json", "package-lock.json", "npm-shrinkwrap.json", "yarn.lock", "pnpm-lock.yaml", "requirements.txt"]);

function isSupportedFile(filePath) {
  const base = path.basename(filePath).toLowerCase();
  if (SUPPORTED_FILENAMES.has(base)) return true;
  if (base.startsWith(".env")) return true;
  const ext = path.extname(base).toLowerCase();
  return SUPPORTED_TEXT_EXTS.has(ext);
}

function isConfigCandidate(filePath) {
  const base = path.basename(filePath).toLowerCase();
  return /config|settings|server|app|vite|next|cors|docker|compose|\.env/.test(base) || [".yml",".yaml",".json",".env",".js",".ts",".py",".toml",".ini"].includes(path.extname(base).toLowerCase());
}

function isDependencyManifest(filePath) {
  const base = path.basename(filePath).toLowerCase();
  return ["package.json","package-lock.json","npm-shrinkwrap.json","yarn.lock","pnpm-lock.yaml","requirements.txt"].includes(base);
}

export async function scanSource({ source, limits = {}, signal, onPhase }) {
  // source: { type: 'github', repoUrl } | { type: 'upload', dir, label, targetType } | { type: 'envfile', filePath, label }
  const coverage = { filesDiscovered: 0, filesScanned: 0, filesSkipped: 0, truncated: false, notes: [], partial: false, timedOut: false };
  const skippedFiles = [];
  const findings = [];
  const depCandidates = [];
  const deadline = Date.now() + (limits.maxDurationMs || env.SCAN_MAX_DURATION_MS);

  const checkDeadline = () => { if (Date.now() > deadline) { const e = new Error("scan_timeout"); e.code = "scan_timeout"; throw e; } };
  const checkAbort = () => { if (signal?.aborted) { const e = new Error("aborted"); e.code = "aborted"; throw e; } };

  let files = []; // {path, getText():Promise<{ok,content,reason,size}>}
  let targetLabel = "";
  let repoMeta = null;
  let githubTempDir = null;

  const collectLocalFiles = async (rootDir, { stripTopLevel = false } = {}) => {
    const all = await listFilesRecursive(rootDir, { maxFiles: (limits.maxFiles || env.SCAN_MAX_FILES) * 5 });
    coverage.filesDiscovered = all.length;
    const maxFiles = limits.maxFiles || env.SCAN_MAX_FILES;
    const maxTotal = limits.maxTotalBytes || env.SCAN_MAX_TOTAL_BYTES;
    const maxFile = limits.maxFileBytes || env.SCAN_MAX_FILE_BYTES;
    let total = 0;
    for (const f of all) {
      checkAbort(); checkDeadline();
      const relPath = stripTopLevel ? f.path.replace(/^[^/]+\//, "") : f.path;
      if (!relPath || !isSupportedFile(relPath)) continue;
      let stat;
      try { stat = await fs.promises.stat(f.absPath); } catch { skippedFiles.push({ path: relPath, reason: "stat_failed" }); coverage.filesSkipped++; continue; }
      if (stat.size > maxFile) { skippedFiles.push({ path: relPath, reason: "file_too_large" }); coverage.filesSkipped++; continue; }
      if (total + stat.size > maxTotal) { coverage.partial = true; coverage.notes.push("Total scan size limit reached; some files were not scanned."); skippedFiles.push({ path: relPath, reason: "total_size_limit" }); coverage.filesSkipped++; continue; }
      if (files.length >= maxFiles) { coverage.partial = true; coverage.notes.push("File count limit reached; some files were not scanned."); break; }
      total += stat.size;
      files.push({
        path: relPath,
        getText: async () => readTextFileBounded(f.absPath, maxFile),
      });
    }
  };

  try {
  onPhase?.("retrieving_files", "Retrieving files to scan");
  checkAbort();
  if (source.type === "github") {
    const parsed = parseGithubRepoUrl(source.repoUrl);
    if (!parsed) throw Object.assign(new Error("Invalid GitHub repository URL"), { code: "invalid_repo_url", statusCode: 400 });
    targetLabel = parsed.canonical;
    try {
      const meta = await fetchRepoMeta(parsed.owner, parsed.repo, { signal });
      if (meta.private) throw Object.assign(new Error("Private repositories are not supported"), { code: "private_repo", statusCode: 400 });
      repoMeta = { owner: meta.owner, repo: meta.repo, defaultBranch: meta.defaultBranch };
      const tree = await fetchRepoTree(parsed.owner, parsed.repo, meta.defaultBranch, { signal });
      if (tree.truncated) {
        coverage.truncated = true;
        coverage.partial = true;
        coverage.notes.push("GitHub tree response was truncated; scan may be incomplete.");
      }
      const blobs = tree.entries.filter((e) => e.type === "blob");
      coverage.filesDiscovered = blobs.length;
      const maxFiles = limits.maxFiles || env.SCAN_MAX_FILES;
      const maxTotal = limits.maxTotalBytes || env.SCAN_MAX_TOTAL_BYTES;
      const maxFile = limits.maxFileBytes || env.SCAN_MAX_FILE_BYTES;
      let total = 0;
      for (const b of blobs) {
        if (!isSupportedFile(b.path)) continue;
        if (typeof b.size === "number" && b.size > maxFile) {
          skippedFiles.push({ path: b.path, reason: "file_too_large" });
          coverage.filesSkipped++;
          continue;
        }
        if (typeof b.size === "number" && total + b.size > maxTotal) {
          skippedFiles.push({ path: b.path, reason: "total_size_limit" });
          coverage.filesSkipped++;
          coverage.partial = true;
          coverage.notes.push("Total scan size limit reached; some files were not scanned.");
          continue;
        }
        if (files.length >= maxFiles) {
          coverage.partial = true;
          coverage.notes.push("File count limit reached; some files were not scanned.");
          break;
        }
        total += typeof b.size === "number" ? b.size : 0;
        files.push({
          path: b.path,
          getText: async () => {
            try {
              const buf = await fetchBlobRaw(parsed.owner, parsed.repo, b.sha, {
                filePath: b.path,
                ref: meta.defaultBranch,
                signal,
                maxBytes: maxFile,
              });
              if (!isProbablyText(buf)) return { ok: false, reason: "binary_or_unsupported", size: buf.length };
              return { ok: true, content: buf.toString("utf8"), size: buf.length };
            } catch (e) {
              if (e?.message === "file_too_large") return { ok: false, reason: "file_too_large" };
              if (e?.message === "aborted") throw e;
              return { ok: false, reason: "fetch_failed" };
            }
          },
        });
      }
    } catch (err) {
      if (!String(err?.message || "").startsWith("github_rate_limited")) throw err;
      onPhase?.("retrieving_files", "Downloading public repository archive");
      files = [];
      skippedFiles.length = 0;
      coverage.filesDiscovered = 0;
      coverage.filesSkipped = 0;
      coverage.partial = false;
      coverage.notes = [];

      const zipBuf = await fetchRepoArchiveZip(parsed.owner, parsed.repo, { signal });
      ensureDir(env.WORKER_TMP_DIR);
      githubTempDir = path.join(path.resolve(env.WORKER_TMP_DIR), `gh-${crypto.randomUUID()}`);
      const zipPath = path.join(githubTempDir, "repo.zip");
      const extractDir = path.join(githubTempDir, "extract");
      await fs.promises.mkdir(extractDir, { recursive: true });
      await fs.promises.writeFile(zipPath, zipBuf);
      const maxFiles = limits.maxFiles || env.SCAN_MAX_FILES;
      const maxTotal = limits.maxTotalBytes || env.SCAN_MAX_TOTAL_BYTES;
      const maxFile = limits.maxFileBytes || env.SCAN_MAX_FILE_BYTES;
      const zipRes = await extractZipToDir(zipPath, extractDir, {
        maxEntries: 10000,
        maxTotalBytes: maxTotal,
        maxEntryBytes: maxFile,
        maxExtractedFiles: maxFiles,
        maxRatio: env.MAX_ZIP_RATIO,
        shouldExtract: isSupportedFile,
        stripTopLevel: true,
        skipSymlinks: true,
        skipNestedZips: true,
        skipOversized: true,
        stopAtLimit: true,
      });
      repoMeta = { owner: parsed.owner, repo: parsed.repo, defaultBranch: "HEAD" };
      coverage.filesDiscovered = zipRes.filesDiscovered;
      for (const s of zipRes.skipped) {
        skippedFiles.push(s);
        coverage.filesSkipped++;
      }
      if (zipRes.truncated) {
        coverage.partial = true;
        coverage.notes.push("Repository archive reached scan limits; some files were not scanned.");
      }
      for (const item of zipRes.extracted) {
        const relPath = item.logicalPath || item.path.replace(/^[^/]+\//, "");
        files.push({
          path: relPath,
          getText: async () => readTextFileBounded(item.absPath, maxFile),
        });
      }
    }
  } else if (source.type === "upload_dir") {
    targetLabel = source.label;
    await collectLocalFiles(source.dir);
  } else if (source.type === "envfile") {
    targetLabel = source.label;
    coverage.filesDiscovered = 1;
    files.push({
      path: path.basename(source.filePath),
      getText: async () => readTextFileBounded(source.filePath, limits.maxFileBytes || env.SCAN_MAX_FILE_BYTES),
    });
  } else {
    throw Object.assign(new Error("Unsupported scan source"), { code: "unsupported_source", statusCode: 400 });
  }

  // Phase: secrets
  onPhase?.("scanning_secrets", "Scanning for exposed secrets");
  for (const f of files) {
    checkAbort(); checkDeadline();
    const r = await f.getText();
    if (!r.ok) { skippedFiles.push({ path: f.path, reason: r.reason || "unreadable" }); coverage.filesSkipped++; continue; }
    coverage.filesScanned++;
    const secretFindings = scanTextForSecrets({ content: r.content, filePath: f.path });
    findings.push(...secretFindings);

    if (isDependencyManifest(f.path)) {
      depCandidates.push({ path: f.path, content: r.content });
    }
    // config scan inline too (we'll also record; cheap)
    if (isConfigCandidate(f.path)) {
      findings.push(...scanConfigText({ content: r.content, filePath: f.path }));
    }
  }

  // Phase: dependency analysis
  onPhase?.("checking_dependencies", "Checking dependencies for known vulnerabilities");
  const allDeps = [];
  for (const m of depCandidates) {
    checkAbort(); checkDeadline();
    const base = path.basename(m.path).toLowerCase();
    if (base === "package.json") allDeps.push(...parsePackageJson(m.content, m.path).deps);
    else if (base === "package-lock.json" || base === "npm-shrinkwrap.json") allDeps.push(...parsePackageLock(m.content, m.path).deps);
    else if (base === "requirements.txt") allDeps.push(...parseRequirementsTxt(m.content, m.path).deps);
    else if (base === "yarn.lock" || base === "pnpm-lock.yaml") {
      // Parsing yarn/pnpm fully is non-trivial; mark inconclusive rather than guessing.
      findings.push({
        type: "dependency",
        severity: "info",
        confidence: "inconclusive",
        title: `Dependency manifest detected (${base})`,
        description: `${base} was found but this scanner version does not fully parse its lock format. No confirmed vulnerable versions were claimed.`,
        filePath: m.path,
        line: null,
        detector: "dependency-parser-unsupported",
        evidence: { manifest: base, supported: ["package-lock.json", "npm-shrinkwrap.json", "requirements.txt (pinned)"] },
        remediation: "Use a supported lockfile format for automated checks or verify dependencies with your package manager's audit tooling.",
        references: [],
        fingerprint: `dep-unsupported:${m.path}`,
      });
    }
  }

  const selected = selectDepsForQuery(allDeps);
  const queryable = selected.filter((d) => d.resolved && d.version && d.ecosystem && d.name);
  const unresolved = selected.filter((d) => !d.resolved || !d.version);
  for (const d of unresolved) {
    findings.push({
      type: "dependency",
      severity: "info",
      confidence: "inconclusive",
      title: `Unresolved dependency version (${d.name})`,
      description: `The dependency "${d.name}" was found (${d.versionRange || "unknown range"}) but an exact installed version could not be resolved confidently. No confirmed vulnerable version was claimed.`,
      filePath: d.filePath,
      line: null,
      detector: "dependency-version-unresolved",
      evidence: { ecosystem: d.ecosystem, name: d.name, versionRange: d.versionRange, manifest: d.filePath },
      remediation: "Pin an exact version in a lockfile so vulnerability checks can be precise.",
      references: [],
      fingerprint: `dep-unresolved:${d.ecosystem}:${d.name}:${d.filePath}`,
    });
  }

  // Query OSV in batches
  if (queryable.length > 0) {
    try {
      const batchMap = await queryOsvBatch(queryable.map((d) => ({ ecosystem: d.ecosystem, name: d.name, version: d.version })), { signal });
      for (const dep of queryable) {
        checkAbort(); checkDeadline();
        const key = `${dep.ecosystem}|${dep.name}|${dep.version}`;
        const vulns = batchMap.get(key) || [];
        if (!vulns.length) continue;
        const hydrated = await hydrateVulns(vulns, { signal, max: 20 });
        for (const v of hydrated) {
          const severity = extractSeverity(v);
          const fixed = extractFixedVersion(v, dep.ecosystem, dep.name);
          const advisoryId = v.id || "OSV-UNKNOWN";
          findings.push({
            type: "dependency",
            severity,
            confidence: "confirmed",
            title: `${dep.name}@${dep.version} has known vulnerability ${advisoryId}`,
            description: v.summary || `OSV advisory ${advisoryId} affects this package version.`,
            filePath: dep.filePath,
            line: null,
            detector: advisoryId,
            evidence: {
              ecosystem: dep.ecosystem,
              package: dep.name,
              version: dep.version,
              affected: summarizeAffected(v.affected),
              fixedVersion: fixed,
              aliases: (v.aliases || []).slice(0, 10),
            },
            remediation: fixed ? `Upgrade ${dep.name} to a fixed version (${fixed}) or later, then verify compatibility.` : `Review advisory ${advisoryId} and upgrade to a non-affected version recommended by the advisory.`,
            references: buildVulnRefs(v),
            fingerprint: `dep:${dep.ecosystem}:${dep.name}:${dep.version}:${advisoryId}`,
          });
        }
      }
    } catch (e) {
      if (e?.message === "aborted") throw e;
      coverage.partial = true;
      coverage.notes.push("Dependency vulnerability lookup failed or was incomplete (OSV). Results may be missing.");
      findings.push({
        type: "dependency",
        severity: "info",
        confidence: "inconclusive",
        title: "Dependency vulnerability lookup incomplete",
        description: "The scanner could not complete OSV.dev vulnerability lookups. No absence of vulnerabilities is implied.",
        filePath: null,
        line: null,
        detector: "osv-lookup-error",
        evidence: { error: "lookup_failed" },
        remediation: "Re-run the scan or check dependencies with your package manager's audit tooling.",
        references: ["https://osv.dev/"],
        fingerprint: "dep-lookup-error",
      });
    }
  }

  // Phase: config checks done inline; we just mark phase for UI
  onPhase?.("checking_configurations", "Checking configuration risks");

  // finalize
  const risk = calculateRiskScore(findings, coverage);
  return {
    targetLabel,
    repoMeta,
    findings,
    coverage,
    skippedFiles: skippedFiles.slice(0, 500),
    risk,
  };
  } finally {
    if (githubTempDir) {
      await removePath(githubTempDir).catch(() => {});
    }
  }
}

function summarizeAffected(affected) {
  if (!Array.isArray(affected)) return [];
  return affected.slice(0, 5).map((a) => ({
    package: a?.package?.name,
    ecosystem: a?.package?.ecosystem,
    ranges: (a?.ranges || []).slice(0, 3).map((r) => ({ type: r.type, events: (r.events || []).slice(0, 6) })),
    versions: (a?.versions || []).slice(0, 10),
  }));
}

function buildVulnRefs(v) {
  const refs = [];
  if (v.id) refs.push(`https://osv.dev/vulnerability/${v.id}`);
  const arr = Array.isArray(v.references) ? v.references : [];
  for (const r of arr) { if (r?.url) refs.push(r.url); if (refs.length >= 5) break; }
  return refs;
}

export async function runScanJob({ scan, signal, onPhase, onCancelCheck }) {
  // Returns result payload; caller handles persistence/cancellation.
  const source = buildSourceFromScan(scan);
  try {
    const result = await scanSource({ source, signal, onPhase });
    return { ok: true, result };
  } catch (e) {
    if (e?.message === "aborted" || e?.code === "aborted") return { ok: false, cancelled: true };
    if (e?.code === "scan_timeout") {
      return { ok: false, timeout: true, error: e };
    }
    return { ok: false, error: e };
  } finally {
    // cleanup for upload dir/env staging handled by caller/cleanup util
  }
}

function buildSourceFromScan(scan) {
  if (scan.targetType === "github") return { type: "github", repoUrl: scan.repoUrl };
  if (scan.targetType === "zip") return { type: "upload_dir", dir: scan.staging?.extractDir, label: scan.targetLabel };
  if (scan.targetType === "env") return { type: "envfile", filePath: scan.staging?.filePath, label: scan.targetLabel };
  throw new Error("unknown scan target type");
}
