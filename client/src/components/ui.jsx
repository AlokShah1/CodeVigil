import React, { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

export function Panel({ children, className = "" }) {
  return (
    <section
      className={`rounded-xl border border-line bg-panel/85 backdrop-blur-xl shadow-panel transition-all duration-300 focus-within:border-gold/60 focus-within:shadow-glow ${className}`}
    >
      {children}
    </section>
  );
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
    <div className="rounded-xl border border-dashed border-line bg-surfaceCard/70 px-6 py-10 text-center">
      <h2 className="text-base font-semibold text-ink">{title}</h2>
      {description ? <p className="mx-auto mt-2 max-w-xl text-sm text-muted">{description}</p> : null}
      {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
    </div>
  );
}

export function Badge({ children, tone = "slate" }) {
  const tones = {
    slate: "bg-surfaceRaised text-ink border-line",
    green: "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-200 dark:border-emerald-500/40",
    red: "bg-red-50 text-red-800 border-red-200 dark:bg-red-950/50 dark:text-red-200 dark:border-red-500/40",
    amber: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-200 dark:border-amber-500/40",
    blue: "bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/50 dark:text-sky-200 dark:border-sky-500/40",
    teal: "bg-teal-50 text-teal-800 border-teal-200 dark:bg-teal-950/50 dark:text-teal-200 dark:border-teal-500/40",
  };
  return <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${tones[tone] || tones.slate}`}>{children}</span>;
}

export function SeverityBadge({ severity }) {
  const map = {
    critical: "bg-red-50 text-red-800 border-red-200 dark:bg-red-950/50 dark:text-red-200 dark:border-red-500/40",
    high: "bg-orange-50 text-orange-800 border-orange-200 dark:bg-orange-950/50 dark:text-orange-200 dark:border-orange-500/40",
    medium: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-200 dark:border-amber-500/40",
    low: "bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/50 dark:text-sky-200 dark:border-sky-500/40",
    info: "bg-surfaceRaised text-ink border-line",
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
    primary: "bg-brand text-white hover:bg-brandHover hover:shadow-glow border-transparent",
    secondary: "bg-panel/90 text-ink hover:bg-surfaceRaised hover:border-gold/50 border-line",
    danger: "bg-red-600 text-white hover:bg-red-700 border-transparent",
    ghost: "bg-transparent text-ink hover:bg-surfaceRaised border-transparent",
  };
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-md border px-3 py-2 text-sm font-medium transition-all duration-200 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 ${styles[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function TextInput({ label, error, hint, className = "", id, ...props }) {
  const inputId = id || props.name;
  return (
    <label className={`block ${className}`}>
      {label ? <span className="mb-1 block text-sm font-medium text-ink">{label}</span> : null}
      <input
        id={inputId}
        className={`w-full rounded-md border px-3 py-2 text-sm text-ink placeholder:text-muted transition-colors focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/20 ${error ? "border-red-300 dark:border-red-500/50" : "border-line"} bg-panel/90`}
        {...props}
      />
      {hint && !error ? <span className="mt-1 block text-xs text-muted">{hint}</span> : null}
      {error ? <span className="mt-1 block text-xs text-red-700 dark:text-red-400">{error}</span> : null}
    </label>
  );
}

export function PasswordInput({ label, error, hint, className = "", id, ...props }) {
  const [visible, setVisible] = useState(false);
  const inputId = id || props.name;
  return (
    <div className={className}>
      {label ? (
        <label htmlFor={inputId} className="mb-1 block text-sm font-medium text-ink">
          {label}
        </label>
      ) : null}
      <div className="relative">
        <input
          id={inputId}
          type={visible ? "text" : "password"}
          className={`w-full rounded-md border py-2 pl-3 pr-10 text-sm text-ink placeholder:text-muted transition-colors focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/20 ${error ? "border-red-300 dark:border-red-500/50" : "border-line"} bg-panel/90`}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          className="absolute inset-y-0 right-0 flex items-center px-3 text-muted hover:text-ink"
          aria-label={visible ? "Hide password" : "Show password"}
        >
          {visible ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </div>
      {hint && !error ? <span className="mt-1 block text-xs text-muted">{hint}</span> : null}
      {error ? <span className="mt-1 block text-xs text-red-700 dark:text-red-400">{error}</span> : null}
    </div>
  );
}

export function Skeleton({ className = "" }) {
  return <div className={`animate-pulse rounded bg-surfaceRaised ${className}`} aria-hidden="true" />;
}
