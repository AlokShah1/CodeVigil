export function parsePackageJson(content, filePath = "package.json") {
  const deps = [];
  let pkg;
  try {
    pkg = JSON.parse(content);
  } catch {
    return { deps, error: "invalid_json" };
  }
  for (const field of ["dependencies", "devDependencies", "optionalDependencies"]) {
    const obj = pkg[field];
    if (!obj || typeof obj !== "object") continue;
    for (const [name, versionRange] of Object.entries(obj)) {
      if (typeof versionRange !== "string") continue;
      const resolved = resolvePinnedVersion(versionRange);
      deps.push({
        ecosystem: "npm",
        name,
        versionRange,
        version: resolved.version,
        resolved: resolved.resolved,
        filePath,
        field,
      });
    }
  }
  return { deps, error: null };
}

export function parsePackageLock(content, filePath = "package-lock.json") {
  const deps = [];
  let lock;
  try {
    lock = JSON.parse(content);
  } catch {
    return { deps, error: "invalid_json" };
  }
  // lockfile v2/v3 packages
  if (lock.packages && typeof lock.packages === "object") {
    for (const [key, meta] of Object.entries(lock.packages)) {
      if (!key) continue; // root
      if (!meta || typeof meta !== "object") continue;
      const name = meta.name || key.replace(/^node_modules\//, "").replace(/.*node_modules\//, "");
      const version = meta.version;
      if (name && typeof version === "string") {
        deps.push({ ecosystem: "npm", name, versionRange: version, version, resolved: true, filePath, field: "packages" });
      }
    }
  }
  // lockfile v1 dependencies
  if (lock.dependencies && typeof lock.dependencies === "object") {
    collectLockV1Deps(lock.dependencies, deps, filePath);
  }
  // dedupe
  const seen = new Set();
  const out = [];
  for (const d of deps) {
    const k = `${d.ecosystem}|${d.name}|${d.version}|${d.filePath}`;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(d);
  }
  return { deps: out, error: null };
}

function collectLockV1Deps(obj, deps, filePath) {
  for (const [name, meta] of Object.entries(obj)) {
    if (!meta || typeof meta !== "object") continue;
    if (typeof meta.version === "string") {
      deps.push({ ecosystem: "npm", name, versionRange: meta.version, version: meta.version, resolved: true, filePath, field: "dependencies" });
    }
    if (meta.dependencies && typeof meta.dependencies === "object") collectLockV1Deps(meta.dependencies, deps, filePath);
  }
}

export function parseRequirementsTxt(content, filePath = "requirements.txt") {
  const deps = [];
  const lines = content.split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.split("#")[0].trim();
    if (!line || line.startsWith("-")) continue; // skip options/includes for safety
    // pinned only: name==version
    const m = line.match(/^([A-Za-z0-9_.-]+)\s*==\s*([A-Za-z0-9_.+-]+)$/);
    if (m) {
      deps.push({ ecosystem: "PyPI", name: m[1], versionRange: `==${m[2]}`, version: m[2], resolved: true, filePath, field: "requirements" });
      continue;
    }
    // range/unpinned -> inconclusive record (no OSV query as confirmed)
    const m2 = line.match(/^([A-Za-z0-9_.-]+)\s*(>=|<=|~=|!=|>|<|===)?\s*([A-Za-z0-9_.+-]+)?/);
    if (m2 && m2[1]) {
      deps.push({ ecosystem: "PyPI", name: m2[1], versionRange: line, version: null, resolved: false, filePath, field: "requirements" });
    }
  }
  return { deps, error: null };
}

export function resolvePinnedVersion(range) {
  if (typeof range !== "string") return { resolved: false, version: null };
  const v = range.trim();
  // exact version like 1.2.3 or =1.2.3
  const m = v.match(/^=?\s*v?(\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?)$/);
  if (m) return { resolved: true, version: m[1] };
  return { resolved: false, version: null };
}

export function selectDepsForQuery(allDeps) {
  // Prefer resolved lockfile entries. Keep unresolved as inconclusive findings.
  const key = (d) => `${d.ecosystem}|${d.name.toLowerCase()}`;
  const byKey = new Map();
  for (const d of allDeps) {
    const k = key(d);
    const existing = byKey.get(k);
    if (!existing) { byKey.set(k, d); continue; }
    // prefer resolved
    if (!existing.resolved && d.resolved) byKey.set(k, d);
    // prefer lockfile source
    if (existing.filePath === "package.json" && /lock|shrinkwrap/.test(d.filePath)) byKey.set(k, d);
  }
  return [...byKey.values()];
}
