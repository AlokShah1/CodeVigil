import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync } from "node:child_process";
import { extractZipToDir } from "../src/scanner/zip.js";

function makeTempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "codevigil-zip-"));
}

function createZip(zipPath, files) {
  const base = makeTempDir();
  for (const f of files) {
    const full = path.join(base, f.name);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, f.content);
  }
  const ps = `Compress-Archive -Path '${base}\\*' -DestinationPath '${zipPath}' -Force`;
  execFileSync("powershell", ["-NoProfile", "-Command", ps]);
  return base;
}

describe("zip safety", () => {
  it("extracts a normal zip safely", async () => {
    const dir = makeTempDir();
    const zipPath = path.join(dir, "ok.zip");
    createZip(zipPath, [{ name: "src/index.js", content: "console.log('ok');" }]);
    const out = path.join(dir, "out");
    const res = await extractZipToDir(zipPath, out);
    assert.equal(res.extracted.length, 1);
    assert.equal(fs.existsSync(path.join(out, "src/index.js")), true);
  });

  it("rejects zip-slip paths", async () => {
    const dir = makeTempDir();
    const zipPath = path.join(dir, "bad.zip");
    fs.writeFileSync(zipPath, Buffer.from(buildZipSlip(), "base64"));
    const out = path.join(dir, "out");
    await assert.rejects(() => extractZipToDir(zipPath, out), /zip_unsafe_path|zip_path|invalid relative path/i);
  });

  it("enforces max entry count/size limits", async () => {
    const dir = makeTempDir();
    const zipPath = path.join(dir, "big.zip");
    createZip(zipPath, [
      { name: "a.txt", content: "a" },
      { name: "b.txt", content: "b" },
    ]);
    const out = path.join(dir, "out");
    await assert.rejects(() => extractZipToDir(zipPath, out, { maxEntries: 1 }), /zip_too_many_entries/);
  });
});

function buildZipSlip() {
  const name = Buffer.from("../evil.txt");
  const data = Buffer.from("x");
  const lh = Buffer.alloc(30);
  lh.writeUInt32LE(0x04034b50, 0);
  lh.writeUInt16LE(20, 4);
  lh.writeUInt16LE(0, 6);
  lh.writeUInt16LE(0, 8);
  lh.writeUInt16LE(0, 10); lh.writeUInt16LE(0, 12);
  lh.writeUInt32LE(0, 14);
  lh.writeUInt32LE(data.length, 18);
  lh.writeUInt32LE(data.length, 22);
  lh.writeUInt16LE(name.length, 26);
  lh.writeUInt16LE(0, 28);
  const local = Buffer.concat([lh, name, data]);
  const cd = Buffer.alloc(46);
  cd.writeUInt32LE(0x02014b50, 0);
  cd.writeUInt16LE(20, 4); cd.writeUInt16LE(20, 6);
  cd.writeUInt16LE(0, 8); cd.writeUInt16LE(0, 10);
  cd.writeUInt16LE(0, 12); cd.writeUInt16LE(0, 14);
  cd.writeUInt32LE(0, 16);
  cd.writeUInt32LE(data.length, 20); cd.writeUInt32LE(data.length, 24);
  cd.writeUInt16LE(name.length, 28);
  cd.writeUInt16LE(0, 30); cd.writeUInt16LE(0, 32); cd.writeUInt16LE(0, 34); cd.writeUInt16LE(0, 36);
  cd.writeUInt32LE(0, 38);
  cd.writeUInt32LE(0, 42);
  const central = Buffer.concat([cd, name]);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4); eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(1, 8); eocd.writeUInt16LE(1, 10);
  eocd.writeUInt32LE(central.length, 12);
  eocd.writeUInt32LE(local.length, 16);
  eocd.writeUInt16LE(0, 20);
  return Buffer.concat([local, central, eocd]).toString("base64");
}
