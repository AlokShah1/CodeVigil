import React from "react";

export function Panel({ children, className = "" }) {
  return <section className={`rounded-xl border border-line bg-panel shadow-panel ${className}`}>{children}</section>;
}

export function PageHeader({ title, description, actions }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">{title}</h1>
        {description ? <p className="mt-1 max-w-3xl text-sm text-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function StatCard({ label, value, detail, tone = "default" }) {
  const tones = {
    default: "text-ink",
    critical: "text-critical",
    high: "text-high",
    medium: "text-medium",
    low: "text-low",
  };
  return (
    <Panel className="p-4">
      <p className="text-sm text-muted">{label}</p>
      <p className={`mt-2 text-2xl font-semibold ${tones[tone] || tones.default}`}>{value}</p>
      {detail ? <p className="mt-1 text-xs text-muted">{detail}</p> : null}
    </Panel>
  );
}

export function EmptyState({ title, description, action }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-6 py-10 text-center">
      <h2 className="text-base font-semibold text-ink">{title}</h2>
      {description ? <p className="mx-auto mt-2 max-w-xl text-sm text-muted">{description}</p> : null}
      {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
    </div>
  );
}

export function Badge({ children, tone = "slate" }) {
  const tones = {
    slate: "bg-slate-100 text-slate-700 border-slate-200",
    green: "bg-emerald-50 text-emerald-800 border-emerald-200",
    red: "bg-red-50 text-red-800 border-red-200",
    amber: "bg-amber-50 text-amber-800 border-amber-200",
    blue: "bg-sky-50 text-sky-800 border-sky-200",
    teal: "bg-teal-50 text-teal-800 border-teal-200",
  };
  return <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${tones[tone] || tones.slate}`}>{children}</span>;
}

export function SeverityBadge({ severity }) {
  const map = {
    critical: "bg-red-50 text-red-800 border-red-200",
    high: "bg-orange-50 text-orange-800 border-orange-200",
    medium: "bg-amber-50 text-amber-800 border-amber-200",
    low: "bg-sky-50 text-sky-800 border-sky-200",
    info: "bg-slate-100 text-slate-700 border-slate-200",
  };
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium ${map[severity] || map.info}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true"></span>
      <span className="capitalize">{severity || "info"}</span>
    </span>
  );
}

export function StatusBadge({ status }) {
  const tone = {
    completed: "green",
    partial: "amber",
    failed: "red",
    cancelled: "slate",
    queued: "blue",
    retrieving_files: "blue",
    scanning_secrets: "blue",
    checking_dependencies: "blue",
    checking_configurations: "blue",
  }[status] || "slate";
  const label = {
    queued: "Queued",
    retrieving_files: "Retrieving files",
    scanning_secrets: "Scanning secrets",
    checking_dependencies: "Checking dependencies",
    checking_configurations: "Checking configurations",
    completed: "Completed",
    partial: "Partial",
    cancelled: "Cancelled",
    failed: "Failed",
  }[status] || status;
  return <Badge tone={tone}>{label}</Badge>;
}

export function Button({ children, variant = "primary", className = "", ...props }) {
  const styles = {
    primary: "bg-brand text-white hover:bg-brandDark border-transparent",
    secondary: "bg-white text-slate-700 hover:bg-slate-50 border-line",
    danger: "bg-red-600 text-white hover:bg-red-700 border-transparent",
    ghost: "bg-transparent text-slate-700 hover:bg-slate-100 border-transparent",
  };
  return (
    <button className={`inline-flex items-center justify-center gap-2 rounded-md border px-3 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-60 ${styles[variant]} ${className}`} {...props}>
      {children}
    </button>
  );
}

export function TextInput({ label, error, hint, className = "", id, ...props }) {
  const inputId = id || props.name;
  return (
    <label className={`block ${className}`}>
      {label ? <span className="mb-1 block text-sm font-medium text-slate-700">{label}</span> : null}
      <input id={inputId} className={`w-full rounded-md border px-3 py-2 text-sm text-ink placeholder:text-slate-400 ${error ? "border-red-300" : "border-slate-300"} bg-white`} {...props} />
      {hint && !error ? <span className="mt-1 block text-xs text-muted">{hint}</span> : null}
      {error ? <span className="mt-1 block text-xs text-red-700">{error}</span> : null}
    </label>
  );
}

export function Skeleton({ className = "" }) {
  return <div className={`animate-pulse rounded bg-slate-200 ${className}`} aria-hidden="true" />;
}
