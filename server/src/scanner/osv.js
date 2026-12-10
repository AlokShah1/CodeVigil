import { env } from "../config.js";
import { safeRequest } from "../utils/safeHttp.js";

function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    if (signal) {
      if (signal.aborted) { clearTimeout(t); return reject(new Error("aborted")); }
      signal.addEventListener("abort", () => { clearTimeout(t); reject(new Error("aborted")); }, { once: true });
    }
  });
}

const OSV_ALLOWED = new Set(["api.osv.dev"]);

export async function queryOsvBatch(packages, { signal, timeoutMs = 10000, batchSize = 100 } = {}) {
  const results = new Map();
  for (let i = 0; i < packages.length; i += batchSize) {
    const batch = packages.slice(i, i + batchSize);
    const body = { queries: batch.map((p) => ({ package: { ecosystem: p.ecosystem, name: p.name }, version: p.version })) };
    const res = await fetchWithRetry(`${env.OSV_API_URL}/querybatch`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal,
      timeoutMs,
    });
    const data = res.json();
    const arr = Array.isArray(data?.results) ? data.results : [];
    for (let j = 0; j < batch.length; j++) {
      const p = batch[j];
      const key = pkgKey(p);
      const vulns = arr[j]?.vulns || [];
      results.set(key, vulns);
    }
  }
  return results;
}

export async function hydrateVulns(vulns, { signal, timeoutMs = 10000, max = 50 } = {}) {
  const out = [];
  for (const v of vulns.slice(0, max)) {
    if (v && v.id && v.summary && (v.affected || v.severity || v.database_specific)) {
      out.push(v);
      continue;
    }
    if (!v?.id) continue;
    try {
      const res = await fetchWithRetry(`${env.OSV_API_URL}/vulns/${encodeURIComponent(v.id)}`, { signal, timeoutMs });
      out.push(res.json());
    } catch {
      out.push(v);
    }
  }
  return out;
}

async function fetchWithRetry(url, { method = "GET", headers, body, signal, timeoutMs = 10000, retries = 2 } = {}) {
  let attempt = 0;
  let lastErr;
  while (attempt <= retries) {
    attempt++;
    try {
      const res = await safeRequest(url, {
        method,
        headers,
        body,
        signal,
        timeoutMs,
        allowedHosts: OSV_ALLOWED,
        maxResponseBytes: 2 * 1024 * 1024,
      });
      if (res.status === 429 || res.status >= 500) {
        lastErr = new Error(`OSV HTTP ${res.status}`);
        if (attempt <= retries) {
          await sleep(300 * Math.pow(2, attempt - 1), signal);
          continue;
        }
      }
      if (res.status < 200 || res.status >= 300) throw new Error(`OSV HTTP ${res.status}`);
      return res;
    } catch (err) {
      if (err?.message === "aborted") throw err;
      lastErr = err;
      if (attempt <= retries) {
        await sleep(300 * Math.pow(2, attempt - 1), signal);
        continue;
      }
    }
  }
  throw lastErr || new Error("OSV request failed");
}

export function pkgKey(p) {
  return `${p.ecosystem}|${p.name}|${p.version}`;
}

export function extractSeverity(vuln) {
  // OSV severity can be CVSS vector or ecosystem-specific.
  const sev = vuln?.severity;
  if (Array.isArray(sev)) {
    for (const s of sev) {
      const score = parseCvssScore(s?.score);
      if (score != null) return scoreToLevel(score);
    }
  }
  // database_specific severity sometimes
  const ds = vuln?.database_specific?.severity;
  if (typeof ds === "string") {
    const m = ds.toLowerCase();
    if (["critical","high","medium","low"].includes(m)) return m;
  }
  return "medium"; // unknown -> default medium (reported as provided/unknown in UI)
}

function parseCvssScore(score) {
  if (typeof score !== "string") return null;
  // sometimes numeric string, sometimes vector "CVSS:3.1/..."
  const num = Number(score);
  if (Number.isFinite(num)) return num;
  // cannot compute from vector without lib; return null so we fall back
  return null;
}

function scoreToLevel(score) {
  if (score >= 9) return "critical";
  if (score >= 7) return "high";
  if (score >= 4) return "medium";
  if (score > 0) return "low";
  return "info";
}

export function extractFixedVersion(vuln, ecosystem, name) {
  const affected = Array.isArray(vuln?.affected) ? vuln.affected : [];
  for (const a of affected) {
    if (a?.package?.ecosystem !== ecosystem) continue;
    if (name && a?.package?.name && a.package.name.toLowerCase() !== name.toLowerCase()) continue;
    const ranges = Array.isArray(a.ranges) ? a.ranges : [];
    for (const r of ranges) {
      const events = Array.isArray(r.events) ? r.events : [];
      for (const e of events) {
        if (e.fixed) return e.fixed;
      }
    }
  }
  return null;
}
