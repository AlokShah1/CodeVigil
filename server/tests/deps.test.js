import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parsePackageJson, parsePackageLock, parseRequirementsTxt, selectDepsForQuery } from "../src/scanner/deps.js";
import { extractFixedVersion, pkgKey } from "../src/scanner/osv.js";

describe("dependency parsing", () => {
  it("parses package.json ranges and marks unresolved ranges", () => {
    const { deps } = parsePackageJson(JSON.stringify({ dependencies: { react: "^18.2.0", leftpad: "1.3.0" } }));
    const react = deps.find((d) => d.name === "react");
    const leftpad = deps.find((d) => d.name === "leftpad");
    assert.equal(react.resolved, false);
    assert.equal(leftpad.resolved, true);
    assert.equal(leftpad.version, "1.3.0");
  });

  it("parses package-lock resolved versions and dedupes", () => {
    const lock = {
      packages: {
        "": { name: "x" },
        "node_modules/lodash": { name: "lodash", version: "4.17.21" },
      },
      dependencies: { lodash: { version: "4.17.21" } },
    };
    const { deps } = parsePackageLock(JSON.stringify(lock));
    const lodash = deps.filter((d) => d.name === "lodash");
    assert.equal(lodash.length, 1);
    assert.equal(lodash[0].resolved, true);
  });

  it("parses pinned requirements.txt and flags unpinned", () => {
    const { deps } = parseRequirementsTxt("requests==2.31.0\nflask>=2.0\n# comment\n-r other.txt\n");
    const req = deps.find((d) => d.name === "requests");
    const flask = deps.find((d) => d.name === "flask");
    assert.equal(req.resolved, true);
    assert.equal(flask.resolved, false);
  });

  it("prefers resolved deps for queries", () => {
    const selected = selectDepsForQuery([
      { ecosystem: "npm", name: "react", version: null, resolved: false, filePath: "package.json" },
      { ecosystem: "npm", name: "react", version: "18.2.0", resolved: true, filePath: "package-lock.json" },
    ]);
    assert.equal(selected.length, 1);
    assert.equal(selected[0].version, "18.2.0");
  });

  it("extracts fixed version and key", () => {
    const vuln = { affected: [{ package: { ecosystem: "npm", name: "lodash" }, ranges: [{ type: "SEMVER", events: [{ introduced: "0" }, { fixed: "4.17.21" }] }] }] };
    assert.equal(extractFixedVersion(vuln, "npm", "lodash"), "4.17.21");
    assert.ok(pkgKey({ ecosystem: "npm", name: "lodash", version: "4.17.20" }).includes("lodash"));
  });
});
