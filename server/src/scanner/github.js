import { env } from "../config.js";
import { safeRequest, assertSafeUrl } from "../utils/safeHttp.js";

const GITHUB_API = "https://api.github.com";

function ghHeaders() {
  return {
    "User-Agent": env.GITHUB_USER_AGENT,
    "Accept": "application/vnd.github+json",
  };
}

export function parseGithubRepoUrl(urlStr) {
  let u;
  try { u = new URL(urlStr); } catch { return null; }
  if (u.protocol !== "https:") return null;
  if (u.hostname.toLowerCase() !== "github.com") return null;
  const parts = u.pathname.replace(/^\/+/, "").replace(/\.git$/i, "").split("/").filter(Boolean);
  if (parts.length < 2) return null;
  const owner = parts[0];
  const repo = parts[1];
  if (!/^[A-Za-z0-9_.-]+$/.test(owner) || !/^[A-Za-z0-9_.-]+$/.test(repo)) return null;
  return { owner, repo, canonical: `https://github.com/${owner}/${repo}` };
}

async function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    if (signal) {
      if (signal.aborted) { clearTimeout(t); return reject(new Error("aborted")); }
      signal.addEventListener("abort", () => { clearTimeout(t); reject(new Error("aborted")); }, { once: true });
    }
  });
}

async function fetchJson(url, { signal, timeoutMs = 10000, retries = 2 } = {}) {
  let attempt = 0;
  let lastErr;
  while (attempt <= retries) {
    attempt++;
    try {
      await assertSafeUrl(url, { allowedHosts: new Set(["api.github.com"]) });
      const res = await safeRequest(url, { method: "GET", headers: ghHeaders(), signal, timeoutMs, allowedHosts: new Set(["api.github.com"]), maxResponseBytes: 2 * 1024 * 1024 });
      if (res.status === 403 || res.status === 429) {
        const remaining = res.headers["x-ratelimit-remaining"];
        const reset = res.headers["x-ratelimit-reset"];
        let waitMs = 1000 * Math.pow(2, attempt - 1);
        if (remaining === "0" && reset) {
          const resetMs = Number(reset) * 1000 - Date.now();
          waitMs = Math.min(30000, Math.max(waitMs, resetMs));
        }
        lastErr = new Error(`github_rate_limited:${res.status}`);
        lastErr.status = res.status;
        if (attempt <= retries) { await sleep(waitMs, signal); continue; }
        throw lastErr;
      }
      if (res.status >= 500) {
        lastErr = new Error(`github_http_${res.status}`);
        if (attempt <= retries) { await sleep(500 * Math.pow(2, attempt - 1), signal); continue; }
        throw lastErr;
      }
      if (res.status < 200 || res.status >= 300) {
        const err = new Error(`github_http_${res.status}`);
        err.status = res.status;
        throw err;
      }
      return res.json();
    } catch (err) {
      if (err?.message === "aborted") throw err;
      lastErr = err;
      const msg = String(err?.message || "");
      if (msg.startsWith("github_http_4") && !msg.includes("429")) throw err;
      if (attempt <= retries) { await sleep(300 * Math.pow(2, attempt - 1), signal); continue; }
    }
  }
  throw lastErr || new Error("github_request_failed");
}

export async function fetchRepoMeta(owner, repo, { signal } = {}) {
  const data = await fetchJson(`${GITHUB_API}/repos/${owner}/${repo}`, { signal });
  return {
    owner,
    repo,
    defaultBranch: data.default_branch,
    private: !!data.private,
    size: data.size,
    htmlUrl: data.html_url,
  };
}

export async function fetchRepoTree(owner, repo, ref, { signal } = {}) {
  const data = await fetchJson(`${GITHUB_API}/repos/${owner}/${repo}/git/trees/${encodeURIComponent(ref)}?recursive=1`, { signal });
  const truncated = !!data.truncated;
  const tree = Array.isArray(data.tree) ? data.tree : [];
  return {
    truncated,
    entries: tree.map((e) => ({ path: e.path, type: e.type, size: e.size, sha: e.sha })),
  };
}

export async function fetchBlobRaw(owner, repo, sha, { signal, maxBytes = 512 * 1024, timeoutMs = 15000 } = {}) {
  const url = `${GITHUB_API}/repos/${owner}/${repo}/git/blobs/${encodeURIComponent(sha)}`;
  await assertSafeUrl(url, { allowedHosts: new Set(["api.github.com"]) });
  const res = await safeRequest(url, {
    method: "GET",
    headers: { ...ghHeaders(), Accept: "application/vnd.github.raw+json" },
    signal,
    timeoutMs,
    allowedHosts: new Set(["api.github.com"]),
    maxResponseBytes: maxBytes,
  });
  if (res.status < 200 || res.status >= 300) {
    const err = new Error(`github_http_${res.status}`);
    err.status = res.status;
    throw err;
  }
  return Buffer.from(res.body);
}
