import { env } from "../config.js";
import { safeRequest, assertSafeUrl } from "../utils/safeHttp.js";

const GITHUB_API = "https://api.github.com";

function ghHeaders() {
  const headers = {
    "User-Agent": env.GITHUB_USER_AGENT,
    "Accept": "application/vnd.github+json",
  };
  if (env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${env.GITHUB_TOKEN}`;
  }
  return headers;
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
        const err = new Error(`github_rate_limited:${res.status}`);
        err.status = res.status;
        if (remaining === "0" && reset) {
          const resetMs = Number(reset) * 1000 - Date.now();
          if (resetMs > 10000) throw err;
        }
        lastErr = err;
        const waitMs = Math.min(5000, 1000 * Math.pow(2, attempt - 1));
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
      if (msg.startsWith("github_http_4") || msg.startsWith("github_rate_limited")) throw err;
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

export async function fetchBlobRaw(owner, repo, sha, { filePath, ref, signal, maxBytes = 512 * 1024, timeoutMs = 15000 } = {}) {
  if (filePath && ref) {
    const encodedPath = filePath.split("/").map(encodeURIComponent).join("/");
    const rawUrl = `https://raw.githubusercontent.com/${owner}/${repo}/${encodeURIComponent(ref)}/${encodedPath}`;
    try {
      const res = await safeRequest(rawUrl, {
        method: "GET",
        headers: { "User-Agent": env.GITHUB_USER_AGENT },
        signal,
        timeoutMs,
        allowedHosts: new Set(["raw.githubusercontent.com"]),
        maxResponseBytes: maxBytes,
      });
      if (res.status >= 200 && res.status < 300) {
        return Buffer.from(res.body);
      }
    } catch (e) {
      if (e?.message === "response_too_large") throw new Error("file_too_large");
      if (e?.message === "aborted") throw e;
      // fall back to api.github.com git/blobs below
    }
  }

  const url = `${GITHUB_API}/repos/${owner}/${repo}/git/blobs/${encodeURIComponent(sha)}`;
  await assertSafeUrl(url, { allowedHosts: new Set(["api.github.com"]) });
  let res;
  try {
    res = await safeRequest(url, {
      method: "GET",
      headers: { ...ghHeaders(), Accept: "application/vnd.github.raw+json" },
      signal,
      timeoutMs,
      allowedHosts: new Set(["api.github.com"]),
      maxResponseBytes: maxBytes,
    });
  } catch (e) {
    if (e?.message === "response_too_large") throw new Error("file_too_large");
    throw e;
  }
  if (res.status < 200 || res.status >= 300) {
    const err = new Error(`github_http_${res.status}`);
    err.status = res.status;
    throw err;
  }
  return Buffer.from(res.body);
}

export async function fetchRepoArchiveZip(owner, repo, { ref = "HEAD", signal, maxBytes = Math.max(env.MAX_ZIP_TOTAL_BYTES, 50 * 1024 * 1024), timeoutMs = 30000 } = {}) {
  const url = `https://codeload.github.com/${owner}/${repo}/zip/${encodeURIComponent(ref)}`;
  const res = await safeRequest(url, {
    method: "GET",
    headers: { "User-Agent": env.GITHUB_USER_AGENT },
    signal,
    timeoutMs,
    allowedHosts: new Set(["codeload.github.com"]),
    maxResponseBytes: maxBytes,
    maxRedirects: 2,
  });
  if (res.status === 403 || res.status === 429) {
    const err = new Error(`github_rate_limited:${res.status}`);
    err.status = res.status;
    throw err;
  }
  if (res.status < 200 || res.status >= 300) {
    const err = new Error(`github_http_${res.status}`);
    err.status = res.status;
    throw err;
  }
  return Buffer.from(res.body);
}
