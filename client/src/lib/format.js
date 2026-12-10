export function formatDate(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString();
}

export function formatDateShort(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString();
}

export function statusLabel(status) {
  const map = {
    queued: "Queued",
    retrieving_files: "Retrieving files",
    scanning_secrets: "Scanning secrets",
    checking_dependencies: "Checking dependencies",
    checking_configurations: "Checking configurations",
    completed: "Completed",
    partial: "Partial",
    cancelled: "Cancelled",
    failed: "Failed",
  };
  return map[status] || status || "Unknown";
}

export function isActiveStatus(status) {
  return ["queued", "retrieving_files", "scanning_secrets", "checking_dependencies", "checking_configurations"].includes(status);
}

export function severityTone(severity) {
  const map = {
    critical: { bg: "bg-red-50", text: "text-red-800", border: "border-red-200", dot: "bg-red-600" },
    high: { bg: "bg-orange-50", text: "text-orange-800", border: "border-orange-200", dot: "bg-orange-500" },
    medium: { bg: "bg-amber-50", text: "text-amber-800", border: "border-amber-200", dot: "bg-amber-500" },
    low: { bg: "bg-sky-50", text: "text-sky-800", border: "border-sky-200", dot: "bg-sky-500" },
    info: { bg: "bg-slate-100", text: "text-slate-700", border: "border-slate-200", dot: "bg-slate-500" },
  };
  return map[severity] || map.info;
}

export function scoreLabel(score) {
  if (score == null) return "No score";
  if (score >= 75) return "Critical risk";
  if (score >= 50) return "High risk";
  if (score >= 25) return "Moderate risk";
  if (score > 0) return "Low risk";
  return "No issues detected";
}

export function clampText(s, n = 140) {
  if (!s) return "";
  return s.length > n ? s.slice(0, n - 1) + "…" : s;
}
