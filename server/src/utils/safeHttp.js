import dns from "node:dns/promises";
import net from "node:net";
import https from "node:https";
import http from "node:http";
import { URL } from "node:url";

const ALLOWED_HOSTS = new Set([
  "api.github.com",
  "api.osv.dev",
  "github.com",
  "codeload.github.com",
  "raw.githubusercontent.com",
]);

function isPrivateIp(ip) {
  const kind = net.isIP(ip);
  if (kind === 4) {
    const parts = ip.split(".").map(Number);
    const [a,b] = parts;
    if (a === 10) return true;
    if (a === 127) return true;
    if (a === 0) return true;
    if (a === 169 && b === 254) return true; // link-local + metadata
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    if (a === 192 && b === 0 && parts[2] === 0) return true;
    if (a >= 224) return true; // multicast/reserved
    return false;
  }
  if (kind === 6) {
    const n = ip.toLowerCase();
    if (n === "::1" || n === "::") return true;
    if (n.startsWith("fc") || n.startsWith("fd")) return true; // fc00::/7
    if (n.startsWith("fe8") || n.startsWith("fe9") || n.startsWith("fea") || n.startsWith("feb")) return true; // fe80::/10
    if (n.startsWith("::ffff:")) return isPrivateIp(n.slice(7));
    if (n.startsWith("2001:db8")) return true; // doc
    // block link-local/multicast
    if (n.startsWith("ff")) return true;
    return false;
  }
  return true; // unknown => block
}

export async function assertSafeUrl(urlStr, { allowedHosts = ALLOWED_HOSTS } = {}) {
  let u;
  try { u = new URL(urlStr); } catch { throw new Error("invalid_url"); }
  if (u.protocol !== "https:") throw new Error("https_required");
  if (u.username || u.password) throw new Error("url_credentials_not_allowed");
  const host = u.hostname.toLowerCase();
  if (!allowedHosts.has(host)) throw new Error("host_not_allowlisted");
  // resolve and validate all addresses
  const records = await dns.lookup(host, { all: true, verbatim: true });
  if (!records.length) throw new Error("dns_resolution_failed");
  for (const r of records) {
    if (isPrivateIp(r.address)) throw new Error("blocked_private_ip");
  }
  return { url: u, addresses: records.map((r) => r.address) };
}

// Safe request using Node http/https with validated DNS lookup. Redirects disabled unless explicitly allowed & re-validated.
export async function safeRequest(urlStr, {
  method = "GET",
  headers = {},
  body = null,
  timeoutMs = 10000,
  signal,
  allowedHosts = ALLOWED_HOSTS,
  maxResponseBytes = 2 * 1024 * 1024,
  maxRedirects = 0,
} = {}) {
  const { url } = await assertSafeUrl(urlStr, { allowedHosts });
  const lib = url.protocol === "https:" ? https : http;

  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (err, value) => { if (settled) return; settled = true; err ? reject(err) : resolve(value); };

    const req = lib.request(url, {
      method,
      headers,
      timeout: timeoutMs,
      // Enforce validated DNS at connect time too
      lookup: (hostname, options, cb) => {
        dns.lookup(hostname, { all: true, verbatim: true }).then((records) => {
          if (!records.length) return cb(new Error("dns_resolution_failed"));
          for (const r of records) {
            if (isPrivateIp(r.address)) return cb(new Error("blocked_private_ip"));
          }
          if (options.all) return cb(null, records);
          const r = records[0];
          return cb(null, r.address, r.family);
        }).catch(cb);
      },
    }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400) {
        const location = res.headers.location;
        res.resume();
        if (maxRedirects > 0 && location) {
          let nextUrl;
          try { nextUrl = new URL(location, url).toString(); } catch { nextUrl = ""; }
          if (nextUrl) {
            safeRequest(nextUrl, {
              method,
              headers,
              body,
              timeoutMs,
              signal,
              allowedHosts,
              maxResponseBytes,
              maxRedirects: maxRedirects - 1,
            }).then((val) => finish(null, val), (err) => finish(err));
            return;
          }
        }
        return finish(Object.assign(new Error("redirect_not_allowed"), { status: res.statusCode }));
      }
      const chunks = [];
      let total = 0;
      res.on("data", (chunk) => {
        total += chunk.length;
        if (total > maxResponseBytes) {
          req.destroy(new Error("response_too_large"));
          return;
        }
        chunks.push(chunk);
      });
      res.on("end", () => {
        const buf = Buffer.concat(chunks);
        finish(null, {
          status: res.statusCode,
          headers: res.headers,
          body: buf,
          text: () => buf.toString("utf8"),
          json: () => JSON.parse(buf.toString("utf8")),
        });
      });
      res.on("error", (e) => finish(e));
    });

    req.on("timeout", () => req.destroy(new Error("timeout")));
    req.on("error", (e) => finish(e));
    if (signal) {
      if (signal.aborted) { req.destroy(new Error("aborted")); return; }
      signal.addEventListener("abort", () => req.destroy(new Error("aborted")), { once: true });
    }
    if (body) req.write(body);
    req.end();
  });
}
