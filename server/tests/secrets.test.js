import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { scanTextForSecrets, redactValue, shannonEntropy } from "../src/scanner/secrets.js";

describe("secret scanner", () => {
  it("detects common secret patterns and redacts evidence", () => {
    const content = "const token = \"ghp_abcdefghijklmnopqrstuvwxyz1234567890\";\n";
    const findings = scanTextForSecrets({ content, filePath: "app.js" });
    const gh = findings.find((f) => f.detector === "github_pat");
    assert.ok(gh);
    assert.ok(!gh.evidence.redactedMatch.includes("ghp_abcdefghijklmnopqrstuvwxyz1234567890"));
    assert.ok(gh.evidence.redactedMatch.includes("[REDACTED]"));
    assert.ok(!gh.evidence.redactedExcerpt.includes("ghp_abcdefghijklmnopqrstuvwxyz1234567890"));
    assert.equal(gh.filePath, "app.js");
    assert.equal(gh.line, 1);
  });

  it("uses entropy as supporting signal for generic assignments", () => {
    const low = "API_KEY=hello123\n";
    const high = "API_KEY=\"A9fK3mP8qR2sT7vX1yZ6bC4dE5hJ8kL0\"\n";
    assert.ok(!scanTextForSecrets({ content: low, filePath: ".env" }).find((f) => f.detector === "generic_secret_assignment"));
    assert.ok(scanTextForSecrets({ content: high, filePath: ".env" }).find((f) => f.detector === "generic_secret_assignment"));
  });

  it("does not flag obvious placeholders", () => {
    const content = "password=${DB_PASSWORD}\nsecret=changeme\n";
    const findings = scanTextForSecrets({ content, filePath: ".env" });
    assert.equal(findings.length, 0);
  });

  it("handles pathological large input without crashing and bounds work", () => {
    const big = "A".repeat(250_000) + "\nAPI_KEY=\"A9fK3mP8qR2sT7vX1yZ6bC4dE5hJ8kL0\"";
    const findings = scanTextForSecrets({ content: big, filePath: "big.txt" });
    assert.ok(Array.isArray(findings));
  });

  it("redacts short values fully", () => {
    assert.equal(redactValue("abcd"), "[REDACTED]");
    assert.equal(shannonEntropy("aaaaa"), 0);
  });
});
