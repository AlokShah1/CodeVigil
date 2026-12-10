export function scanConfigText({ content, filePath }) {
  const findings = [];
  if (typeof content !== "string") return findings;
  const text = content.slice(0, 200_000);
  const lines = text.split(/\r?\n/);

  const rules = [
    {
      id: "wildcard_cors",
      title: "Wildcard CORS configuration",
      severity: "medium",
      confidence: "high",
      test: (t) => /Access-Control-Allow-Origin\s*[:=]\s*['"`*]\*/i.test(t) || /cors\s*\(\s*\{[^}]*origin\s*:\s*['"`*]\*/is.test(t) || /\borigin\s*:\s*['"`*]\*['"`]/i.test(t),
      why: "Wildcard CORS allows any origin to read responses, which can expose authenticated data when combined with credentials or weak assumptions.",
      remediation: "Restrict CORS to explicit trusted origins and avoid wildcard origins for credentialed endpoints.",
    },
    {
      id: "cors_credentials_wildcard",
      title: "CORS credentials with wildcard origin",
      severity: "high",
      confidence: "high",
      test: (t) => /origin\s*:\s*['"`*]\*['"`][\s\S]{0,200}credentials\s*:\s*true/i.test(t) || /credentials\s*:\s*true[\s\S]{0,200}origin\s*:\s*['"`*]\*['"`]/i.test(t),
      why: "Allowing credentials with wildcard origins is unsafe and indicates a broken CORS policy.",
      remediation: "Use an explicit allowlist of origins when credentials are enabled.",
    },
    {
      id: "debug_enabled",
      title: "Debug mode enabled",
      severity: "medium",
      confidence: "medium",
      test: (t, path) => {
        if (/\.env($|\.)/i.test(path) || /config/i.test(path) || /\.(js|ts|json|ya?ml|py)$/i.test(path)) {
          return /\bDEBUG\s*[:=]\s*(true|1|['"]true['"]|['"]1['"])\b/i.test(t) || /\bapp\.debug\s*=\s*True\b/.test(t);
        }
        return false;
      },
      why: "Debug mode can expose stack traces, secrets, or internal state in production.",
      remediation: "Disable debug mode in production and gate it behind an explicit environment-specific setting.",
    },
    {
      id: "permissive_allow_all",
      title: "Overly permissive allow-all host/origin setting",
      severity: "low",
      confidence: "heuristic",
      test: (t) => /\bALLOWED_HOSTS\s*[:=]\s*\[?\s*['"]\*['"]\s*\]?/i.test(t),
      why: "Allow-all host settings can weaken host header protections.",
      remediation: "Limit allowed hosts/origins to known domains in production.",
    },
  ];

  for (const rule of rules) {
    if (!rule.test(text, filePath)) continue;
    // find a representative line
    let lineNumber = null;
    let excerpt = "";
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      if (rule.id === "debug_enabled" ? /\bDEBUG\b|app\.debug/i.test(l) : /origin|\*|ALLOWED_HOSTS|Access-Control-Allow-Origin|credentials/i.test(l)) {
        lineNumber = i + 1;
        excerpt = l.trim().slice(0, 300);
        break;
      }
    }
    findings.push({
      type: "config",
      severity: rule.severity,
      confidence: rule.confidence,
      title: rule.title,
      description: rule.why,
      filePath,
      line: lineNumber,
      detector: rule.id,
      evidence: { excerpt, rule: rule.id },
      remediation: rule.remediation,
      references: ["https://owasp.org/www-project-top-ten/"],
      fingerprint: `config:${rule.id}:${filePath}:${lineNumber || 0}`,
    });
  }

  return findings;
}
