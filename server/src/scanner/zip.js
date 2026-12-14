import fs from "node:fs";
import path from "node:path";
import yauzl from "yauzl";
import { env } from "../config.js";

function openZip(filePath) {
  return new Promise((resolve, reject) => {
    yauzl.open(filePath, { lazyEntries: true, autoClose: false, decodeStrings: true, validateEntrySizes: true }, (err, zip) => {
      if (err) reject(err);
      else resolve(zip);
    });
  });
}

function isSymlink(entry) {
  // Unix mode in externalFileAttributes (upper 16 bits)
  const mode = (entry.externalFileAttributes >>> 16) & 0o170000;
  return mode === 0o120000;
}

function normalizeZipPath(name) {
  // reject obvious bad cases
  if (typeof name !== "string" || name.length === 0) return { ok: false, reason: "empty_path" };
  if (name.includes("\0")) return { ok: false, reason: "null_byte" };
  if (name.startsWith("/") || name.startsWith("\\") ) return { ok: false, reason: "absolute_path" };
  // windows drive / UNC
  if (/^[a-zA-Z]:[\\/]/.test(name) || name.startsWith("//") || name.startsWith("\\\\")) return { ok: false, reason: "absolute_path" };
  const normalized = path.posix.normalize(name.replace(/\\/g, "/"));
  if (normalized.startsWith("../") || normalized === ".." || normalized.includes("/../")) return { ok: false, reason: "path_traversal" };
  if (normalized.split("/").some((seg) => seg.length > 255)) return { ok: false, reason: "path_too_long" };
  if (normalized.length > 1024) return { ok: false, reason: "path_too_long" };
  return { ok: true, path: normalized };
}

export async function extractZipToDir(zipPath, destDir, limits = {}) {
  const {
    maxEntries = env.MAX_ZIP_ENTRIES,
    maxTotalBytes = env.MAX_ZIP_TOTAL_BYTES,
    maxEntryBytes = env.MAX_ZIP_ENTRY_BYTES,
    maxRatio = env.MAX_ZIP_RATIO,
    maxExtractedFiles = Infinity,
    shouldExtract = null,
    stripTopLevel = false,
    skipSymlinks = false,
    skipNestedZips = false,
    skipOversized = false,
    stopAtLimit = false,
  } = limits;

  await fs.promises.mkdir(destDir, { recursive: true });
  const zip = await openZip(zipPath);
  const extracted = [];
  const skipped = [];
  const seen = new Set();
  let totalBytes = 0;
  let entryCount = 0;
  let filesDiscovered = 0;
  let truncated = false;

  const toLogicalPath = (p) => (stripTopLevel ? p.replace(/^[^/]+\//, "") : p);

  try {
    await new Promise((resolve, reject) => {
      let finished = false;
      const done = (err) => {
        if (finished) return;
        finished = true;
        try { zip.close(); } catch {}
        if (err) reject(err); else resolve();
      };

      zip.on("error", done);
      zip.on("end", () => done());
      zip.on("entry", (entry) => {
        (async () => {
          entryCount++;
          if (entryCount > maxEntries) {
            if (stopAtLimit) { truncated = true; return done(); }
            return done(new Error(`zip_too_many_entries:${maxEntries}`));
          }

          const norm = normalizeZipPath(entry.fileName);
          if (!norm.ok) return done(new Error(`zip_unsafe_path:${norm.reason}:${entry.fileName}`));
          const outPath = path.join(destDir, norm.path);
          // ensure within destDir
          const rel = path.relative(destDir, outPath);
          if (rel.startsWith("..") || path.isAbsolute(rel)) return done(new Error("zip_path_escape"));

          if (seen.has(norm.path)) return done(new Error(`zip_duplicate_path:${norm.path}`));
          seen.add(norm.path);

          const fileName = entry.fileName;
          const isDir = /\/$/.test(fileName);
          const logicalPath = toLogicalPath(norm.path);

          // reject directory traversal trick via symlinks/hard links
          if (isSymlink(entry)) {
            if (skipSymlinks) {
              if (!isDir) { filesDiscovered++; skipped.push({ path: logicalPath, reason: "symlink" }); }
              zip.readEntry();
              return;
            }
            return done(new Error(`zip_symlink_not_allowed:${norm.path}`));
          }

          // nested archive / encrypted
          if (entry.generalPurposeBitFlag & 0x0001) return done(new Error("zip_encrypted_not_allowed"));
          if (!isDir && /\.zip$/i.test(norm.path)) {
            if (skipNestedZips) {
              filesDiscovered++;
              zip.readEntry();
              return;
            }
            return done(new Error("zip_nested_archive_not_allowed"));
          }

          if (isDir) {
            if (!shouldExtract) {
              await fs.promises.mkdir(outPath, { recursive: true });
            }
            zip.readEntry();
            return;
          }

          filesDiscovered++;

          if (shouldExtract && (!logicalPath || !shouldExtract(logicalPath))) {
            zip.readEntry();
            return;
          }

          if (extracted.length >= maxExtractedFiles) {
            truncated = true;
            if (stopAtLimit) return done();
            zip.readEntry();
            return;
          }

          // size checks from metadata (not trusted alone)
          if (typeof entry.uncompressedSize === "number" && entry.uncompressedSize > maxEntryBytes) {
            if (skipOversized) {
              skipped.push({ path: logicalPath, reason: "file_too_large" });
              zip.readEntry();
              return;
            }
            return done(new Error(`zip_entry_too_large:${norm.path}`));
          }
          if (typeof entry.compressedSize === "number" && entry.compressedSize > 0 && typeof entry.uncompressedSize === "number") {
            const ratio = entry.uncompressedSize / Math.max(1, entry.compressedSize);
            if (ratio > maxRatio && entry.uncompressedSize > 1024 * 1024) {
              return done(new Error(`zip_suspicious_ratio:${norm.path}`));
            }
          }
          if (stopAtLimit && typeof entry.uncompressedSize === "number" && totalBytes + entry.uncompressedSize > maxTotalBytes) {
            truncated = true;
            skipped.push({ path: logicalPath, reason: "total_size_limit" });
            zip.readEntry();
            return;
          }

          await fs.promises.mkdir(path.dirname(outPath), { recursive: true });

          zip.openReadStream(entry, (err, stream) => {
            if (err) return done(err);
            let written = 0;
            let abortedEntry = false;
            const out = fs.createWriteStream(outPath, { flags: "wx" });
            const cleanupOnError = (e) => {
              if (abortedEntry) return;
              abortedEntry = true;
              try { stream.destroy(); } catch {}
              try { out.destroy(); } catch {}
              done(e);
            };
            const skipEntryCleanly = async (reason, finishAfter = false) => {
              if (abortedEntry) return;
              abortedEntry = true;
              totalBytes = Math.max(0, totalBytes - written);
              try { stream.destroy(); } catch {}
              try { out.destroy(); } catch {}
              if (!out.closed) {
                await new Promise((r) => {
                  out.once("close", r);
                  setTimeout(r, 50);
                });
              }
              await fs.promises.unlink(outPath).catch(() => {});
              skipped.push({ path: logicalPath, reason });
              if (finishAfter) done();
              else zip.readEntry();
            };

            stream.on("data", (chunk) => {
              if (abortedEntry) return;
              written += chunk.length;
              totalBytes += chunk.length;
              if (written > maxEntryBytes) {
                stream.pause();
                if (skipOversized) {
                  void skipEntryCleanly("file_too_large");
                  return;
                }
                return cleanupOnError(new Error(`zip_entry_too_large:${norm.path}`));
              }
              if (totalBytes > maxTotalBytes) {
                stream.pause();
                if (stopAtLimit) {
                  truncated = true;
                  void skipEntryCleanly("total_size_limit", true);
                  return;
                }
                return cleanupOnError(new Error("zip_total_too_large"));
              }
              // ratio check on actual bytes (metadata can lie)
              const compressed = typeof entry.compressedSize === "number" && entry.compressedSize > 0 ? entry.compressedSize : 1;
              if (written / compressed > maxRatio && written > 1024 * 1024) {
                stream.pause();
                return cleanupOnError(new Error(`zip_suspicious_ratio:${norm.path}`));
              }
            });
            stream.on("error", cleanupOnError);
            out.on("error", cleanupOnError);
            out.on("finish", () => {
              if (abortedEntry) return;
              extracted.push({ path: norm.path, logicalPath, size: written, absPath: outPath });
              zip.readEntry();
            });
            stream.pipe(out);
          });
        })().catch(done);
      });

      zip.readEntry();
    });
  } finally {
    try { zip.close(); } catch {}
  }

  return { extracted, skipped, totalBytes, entryCount, filesDiscovered, truncated };
}

export async function listFilesRecursive(dir, { maxFiles = 2000 } = {}) {
  const out = [];
  const stack = [dir];
  while (stack.length) {
    const cur = stack.pop();
    const entries = await fs.promises.readdir(cur, { withFileTypes: true });
    for (const e of entries) {
      const full = path.join(cur, e.name);
      const rel = path.relative(dir, full).replace(/\\/g, "/");
      if (e.isDirectory()) stack.push(full);
      else if (e.isFile()) {
        out.push({ absPath: full, path: rel });
        if (out.length >= maxFiles) return out;
      }
    }
  }
  return out;
}
