import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { env } from "../config.js";

export function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

export function sha256File(filePath) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash("sha256");
    const s = fs.createReadStream(filePath);
    s.on("error", reject);
    s.on("data", (d) => hash.update(d));
    s.on("end", () => resolve(hash.digest("hex")));
  });
}

export function safeJoin(base, rel) {
  const target = path.resolve(base, rel);
  const baseResolved = path.resolve(base);
  if (!target.startsWith(baseResolved + path.sep) && target !== baseResolved) {
    throw new Error("path_escape");
  }
  return target;
}

export async function removePath(target) {
  if (!target) return;
  await fs.promises.rm(target, { recursive: true, force: true });
}

export function stagingPathFor(stagingId, originalName) {
  const ext = path.extname(originalName || "").slice(0, 20);
  const safeExt = /^[a-zA-Z0-9.]+$/.test(ext) ? ext : "";
  return path.join(env.STAGING_DIR, `${stagingId}${safeExt}`);
}

export function isProbablyText(buffer) {
  // Heuristic: reject if NUL bytes present or too many non-printables.
  let nonPrintable = 0;
  const len = Math.min(buffer.length, 4096);
  for (let i = 0; i < len; i++) {
    const b = buffer[i];
    if (b === 0) return false;
    // allow tab, lf, cr
    if (b === 9 || b === 10 || b === 13) continue;
    if (b < 32 || b === 127) nonPrintable++;
  }
  return nonPrintable / Math.max(1, len) < 0.1;
}

export async function readTextFileBounded(filePath, maxBytes) {
  const stat = await fs.promises.stat(filePath);
  if (stat.size > maxBytes) return { ok: false, reason: "file_too_large", size: stat.size };
  const buf = await fs.promises.readFile(filePath);
  if (!isProbablyText(buf)) return { ok: false, reason: "binary_or_unsupported", size: buf.length };
  return { ok: true, content: buf.toString("utf8"), size: buf.length };
}
