export function calculateRiskScore(findings, coverage = {}) {
  const weights = { critical: 25, high: 12, medium: 5, low: 2, info: 0 };
  const counts = { critical: 0, high: 0, medium: 0, low: 0, info: 0, total: 0 };
  let raw = 0;
  for (const f of findings) {
    const sev = f.severity || "info";
    if (counts[sev] == null) counts.info++;
    else counts[sev]++;
    counts.total++;
    let w = weights[sev] ?? 0;
    // reduce weight for inconclusive/heuristic to avoid overclaiming
    if (f.confidence === "inconclusive") w *= 0.25;
    else if (f.confidence === "heuristic") w *= 0.6;
    else if (f.confidence === "medium") w *= 0.85;
    raw += w;
  }
  // cap raw score
  const base = Math.min(100, Math.round(raw));

  // coverage/uncertainty factor: partial/incomplete scans cannot look equivalent to complete ones
  let confidenceFactor = 1;
  const notes = [];
  if (coverage.truncated) { confidenceFactor *= 0.75; notes.push("Repository tree truncated; scan may be incomplete."); }
  if ((coverage.filesSkipped || 0) > 0) { confidenceFactor *= 0.9; notes.push("Some files were skipped due to limits or unsupported type."); }
  if ((coverage.filesDiscovered || 0) > 0 && (coverage.filesScanned || 0) === 0) { confidenceFactor *= 0.5; notes.push("No files were scanned."); }
  if (coverage.timedOut) { confidenceFactor *= 0.7; notes.push("Scan timed out before full completion."); }
  if (coverage.partial) { confidenceFactor *= 0.85; notes.push("Scan completed partially."); }

  const adjusted = Math.min(100, Math.round(base * confidenceFactor));
  const uncertainty = Math.round((1 - confidenceFactor) * 100);

  return {
    score: adjusted,
    baseScore: base,
    uncertaintyPercent: uncertainty,
    confidenceFactor: Number(confidenceFactor.toFixed(2)),
    counts,
    explanation: {
      weights,
      formula: "sum(severityWeight * confidenceMultiplier) capped at 100, then adjusted by coverage/uncertainty factor",
      coverageNotes: notes,
    },
  };
}

export function scoreLabel(score) {
  if (score >= 75) return "Critical risk";
  if (score >= 50) return "High risk";
  if (score >= 25) return "Moderate risk";
  if (score > 0) return "Low risk";
  return "No issues detected";
}
