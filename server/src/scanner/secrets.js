import crypto from "node:crypto";

const DEFAULT_SECRET_PATTERNS = [
  { id: "aws_access_key", name: "AWS Access Key ID", severity: "critical", confidence: "high", regex: /\b(AKIA|ASIA)[0-9A-Z]{16}\b/g },
  { id: "github_pat", name: "GitHub Personal Access Token", severity: "critical", confidence: "high", regex: /\bghp_[A-Za-z0-9]{36}\b/g },
  { id: "github_fine_grained", name: "GitHub Fine-Grained Token", severity: "critical", confidence: "high", regex: /\bgithub_pat_[A-Za-z0-9_]{20,}\b/g },
  { id: "slack_token", name: "Slack Token", severity: "high", confidence: "high", regex: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/g },
  { id: "stripe_secret", name: "Stripe Secret Key", severity: "critical", confidence: "high", regex: /\bsk_(live|test)_[A-Za-z0-9]{16,}\b/g },
  { id: "google_api_key", name: "Google API Key", severity: "high", confidence: "medium", regex: /\bAIza[0-9A-Za-z\-_]{35}\b/g },
  { id: "private_key_block", name: "Private Key Block", severity: "critical", confidence: "high", regex: /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/g },
  { id: "jwt", name: "JWT-like Token", severity: "medium", confidence: "heuristic", regex: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g },
  { id: "generic_secret_assignment", name: "Generic Secret Assignment", severity: "medium", confidence: "heuristic", regex: /\b(?:api[_-]?key|secret|token|password|passwd|pwd|client_secret)\b\s*[:=]\s*["']([^"'\n]{8,200})["']/gi },
];

export function redactValue(value) {
  if (value == null) return value;
  const s = String(value);
  if (s.length <= 8) return "[REDACTED]";
  return `${s.slice(0, 4)}...[REDACTED]...${s.slice(-4)}`;
}

export function redactLine(line, match) {
  if (!line) return "";
  if (!match) return line.slice(0, 300);
  const safeMatch = String(match);
  const redacted = redactValue(safeMatch);
  return line.replace(safeMatch, redacted).slice(0, 400);
}

export function shannonEntropy(str) {
  if (!str || str.length === 0) return 0;
  const freq = new Map();
  for (const ch of str) freq.set(ch, (freq.get(ch) || 0) + 1);
  let ent = 0;
  for (const count of freq.values()) {
    const p = count / str.length;
    ent -= p * Math.log2(p);
  }
  return ent;
}

export function isProbablySecretValue(value) {
  if (!value || typeof value !== "string") return false;
  const v = value.trim();
  if (v.length < 8) return false;
  if (/^(true|false|null|none|undefined|example|changeme|your[_-]?|placeholder|\*+)$/i.test(v)) return false;
  if (/^\$\{?[A-Z0-9_]+\}?$/.test(v)) return false; // env reference
  // entropy support signal
  const ent = shannonEntropy(v);
  const hasVariety = /[A-Za-z]/.test(v) && /[0-9]/.test(v);
  return ent >= 3.2 && (hasVariety || v.length >= 16);
}

function makeFingerprint({ detector, filePath, line, match }) {
  const norm = String(match || "").slice(0, 8) + ":" + String(match || "").slice(-4) + ":" + String(match || "").length;
  return crypto.createHash("sha256").update(`${detector}|${filePath || ""}|${line || ""}|${norm}`).digest("hex");
}

export function scanTextForSecrets({ content, filePath, maxMatches = 200 }) {
  const findings = [];
  if (typeof content !== "string") return findings;
  // bound input size for regex scanning
  const text = content.length > 200_000 ? content.slice(0, 200_000) : content;
  const lines = text.split(/\r?\n/);
  const seen = new Set();

  for (const pattern of DEFAULT_SECRET_PATTERNS) {
    pattern.regex.lastIndex = 0;
    let m;
    while ((m = pattern.regex.exec(text)) !== null) {
      if (findings.length >= maxMatches) return findings;
      const rawMatch = m[0];
      const matchValue = pattern.id === "generic_secret_assignment" ? (m[1] || m[0]) : rawMatch;
      // Avoid super-long matches
      if (matchValue.length > 500) continue;

      // For heuristic patterns, require entropy/supporting signal
      if (pattern.confidence === "heuristic" && !isProbablySecretValue(matchValue)) {
        continue;
      }

      // Compute line number
      const before = text.slice(0, m.index);
      const lineNumber = before.split(/\r?\n/).length;
      const lineText = lines[lineNumber - 1] || "";
      const fingerprint = makeFingerprint({ detector: pattern.id, filePath, line: lineNumber, match: matchValue });
      if (seen.has(fingerprint)) continue;
      seen.add(fingerprint);

      findings.push({
        type: "secret",
        severity: pattern.severity,
        confidence: pattern.confidence,
        title: `${pattern.name} detected`,
        description: `A potential ${pattern.name.toLowerCase()} was detected by pattern matching. This may be a real credential or a false positive; verify and rotate if real.`,
        filePath,
        line: lineNumber,
        detector: pattern.id,
        evidence: {
          redactedMatch: redactValue(matchValue),
          redactedExcerpt: redactLine(lineText, matchValue),
          entropy: Number(shannonEntropy(matchValue).toFixed(2)),
          matchLength: matchValue.length,
        },
        remediation: "Remove the credential from source control, rotate/revoke it immediately, and load it from a secret manager or environment variable. Add the file to .gitignore if appropriate.",
        references: ["https://owasp.org/www-community/vulnerabilities/Use_of_hard-coded_password"],
        fingerprint,
      });

      // avoid zero-length infinite loops (not expected here)
      if (pattern.regex.lastIndex === m.index) pattern.regex.lastIndex++;
    }
  }
  return findings;
}
