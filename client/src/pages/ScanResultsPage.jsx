import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  Download,
  FileJson,
  Info,
  X,
  ExternalLink,
  Copy,
  Check,
  ChevronLeft,
  ChevronRight,
  Trash2,
  RotateCw,
  Activity,
} from "lucide-react";
import { api } from "../lib/api.js";
import { PageHeader, Panel, StatusBadge, SeverityBadge, Button, Badge, EmptyState } from "../components/ui.jsx";
import { scoreLabel } from "../lib/format.js";

const SEV_RANK = { critical: 0, high: 1, medium: 2, low: 3, info: 4 };
const DISMISS_PRESETS = [
  "False positive",
  "Test fixture or mock data",
  "Example placeholder value",
  "Accepted risk / mitigated externally",
];

function useQueryState() {
  const [sp, setSp] = useSearchParams();
  const get = (k, def = "") => sp.get(k) ?? def;
  const set = (patch) => {
    const next = new URLSearchParams(sp);
    Object.entries(patch).forEach(([k, v]) => {
      if (v === "" || v == null) next.delete(k);
      else next.set(k, v);
    });
    setSp(next);
  };
  return { sp, get, set };
}

function CopyButton({ value, label = "Copy" }) {
  const [copied, setCopied] = useState(false);
  if (!value) return null;
  const onCopy = async (e) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {}
  };
  return (
    <button
      type="button"
      onClick={onCopy}
      className="inline-flex items-center gap-1 rounded border border-line bg-panel px-2 py-0.5 text-[11px] font-medium text-muted hover:border-gold/60 hover:text-ink"
      title={`Copy ${label}`}
    >
      {copied ? <Check size={11} className="text-emerald-600 dark:text-emerald-400" /> : <Copy size={11} />}
      <span>{copied ? "Copied" : label}</span>
    </button>
  );
}

export function ScanResultsPage() {
  const { scanId } = useParams();
  const navigate = useNavigate();
  const { get, set } = useQueryState();
  const [scan, setScan] = useState(null);
  const [findings, setFindings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeId, setActiveId] = useState(get("finding", ""));
  const [updating, setUpdating] = useState(false);
  const [hideDismissed, setHideDismissed] = useState(false);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [dismissReason, setDismissReason] = useState("False positive");
  const [rerunning, setRerunning] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const filters = {
    q: get("q", ""),
    severity: get("severity", ""),
    type: get("type", ""),
    confidence: get("confidence", ""),
    status: get("status", ""),
  };
  const hasActiveFilters = !!(filters.q || filters.severity || filters.type || filters.confidence || filters.status || hideDismissed);

  const load = async () => {
    setLoading(true);
    try {
      const [scanRes, findingsRes] = await Promise.all([
        api.getScan(scanId),
        api.getFindings(scanId, filters),
      ]);
      setScan(scanRes.scan);
      setFindings(findingsRes.findings || []);
      setError("");
    } catch (e) {
      setError(e.message || "Failed to load results");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    setSelectedIds(new Set());
    /* eslint-disable-next-line */
  }, [scanId, filters.q, filters.severity, filters.type, filters.confidence, filters.status]);

  useEffect(() => {
    setActiveId(get("finding", ""));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scanId, get("finding", "")]);

  const sortedFindings = useMemo(() => {
    const list = hideDismissed && !filters.status
      ? findings.filter((f) => f.status !== "dismissed")
      : findings;
    return [...list].sort((a, b) => (SEV_RANK[a.severity] ?? 9) - (SEV_RANK[b.severity] ?? 9));
  }, [findings, hideDismissed, filters.status]);

  const activeIndex = useMemo(
    () => sortedFindings.findIndex((f) => f.id === activeId),
    [sortedFindings, activeId]
  );
  const activeFinding = activeIndex >= 0 ? sortedFindings[activeIndex] : null;

  useEffect(() => {
    if (activeFinding) {
      setDismissReason(activeFinding.dismissedReason || "False positive");
    }
  }, [activeFinding]);

  useEffect(() => {
    if (!activeFinding) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") set({ finding: "" });
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeFinding]);

  const triageStats = useMemo(() => {
    const s = { open: 0, reviewed: 0, dismissed: 0 };
    for (const f of findings) {
      if (s[f.status] != null) s[f.status]++;
    }
    return s;
  }, [findings]);

  const openFinding = (id) => set({ finding: id });
  const closeFinding = () => set({ finding: "" });
  const stepFinding = (delta) => {
    if (activeIndex < 0) return;
    const next = sortedFindings[activeIndex + delta];
    if (next) set({ finding: next.id });
  };

  const clearFilters = () => {
    setHideDismissed(false);
    set({ q: "", severity: "", type: "", confidence: "", status: "" });
  };

  const toggleSelect = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allSelected = sortedFindings.length > 0 && sortedFindings.every((f) => selectedIds.has(f.id));
  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(sortedFindings.map((f) => f.id)));
    }
  };

  const onUpdateFinding = async (status) => {
    if (!activeFinding) return;
    setUpdating(true);
    try {
      await api.updateFinding(scanId, activeFinding.id, {
        status,
        dismissedReason: status === "dismissed" ? (dismissReason.trim() || "Marked as false positive by user") : null,
      });
      await load();
    } catch (e) {
      setError(e.message || "Failed to update finding");
    } finally {
      setUpdating(false);
    }
  };

  const onBulkUpdate = async (status) => {
    const ids = [...selectedIds];
    if (!ids.length) return;
    setUpdating(true);
    try {
      await api.bulkUpdateFindings(scanId, {
        ids,
        status,
        dismissedReason: status === "dismissed" ? (dismissReason.trim() || "Bulk dismissed by user") : null,
      });
      setSelectedIds(new Set());
      await load();
    } catch (e) {
      setError(e.message || "Bulk update failed");
    } finally {
      setUpdating(false);
    }
  };

  const onRerunScan = async () => {
    if (!scan?.repoUrl) return;
    setRerunning(true);
    try {
      const fd = new FormData();
      fd.append("targetType", "github");
      fd.append("repoUrl", scan.repoUrl);
      fd.append("idempotencyKey", crypto.randomUUID());
      const res = await api.createScan(fd);
      navigate(`/scans/${res.scan.id}`);
    } catch (e) {
      setError(e.message || "Failed to re-run scan");
      setRerunning(false);
    }
  };

  const onDeleteScan = async () => {
    if (!scan || !window.confirm("Delete this scan and all its findings? This cannot be undone.")) return;
    setDeleting(true);
    try {
      await api.deleteScan(scan.id);
      navigate("/history");
    } catch (e) {
      setError(e.message || "Failed to delete scan");
      setDeleting(false);
    }
  };

  const counts = scan?.counts || {};
  const coverage = scan?.coverage || {};

  return (
    <div>
      <PageHeader
        title="Scan results"
        description="Triage findings by severity, confidence, and state. A clean or partial result is not proof of security."
        actions={
          scan ? (
            <div className="flex flex-wrap gap-2">
              <Link to={`/scans/${scan.id}`} className="inline-flex items-center gap-1.5 rounded-md border border-line bg-panel px-3 py-2 text-sm font-medium text-ink hover:bg-surfaceRaised">
                <Activity size={15} /> Status
              </Link>
              {scan.targetType === "github" && scan.repoUrl ? (
                <Button variant="secondary" onClick={onRerunScan} disabled={rerunning}>
                  <RotateCw size={15} className={rerunning ? "animate-spin" : ""} />
                  {rerunning ? "Starting..." : "Re-scan"}
                </Button>
              ) : null}
              <a href={api.exportJsonUrl(scan.id)} className="inline-flex items-center gap-1.5 rounded-md border border-line bg-panel px-3 py-2 text-sm font-medium text-ink hover:bg-surfaceRaised">
                <FileJson size={15} /> JSON
              </a>
              <a href={api.exportPdfUrl(scan.id)} className="inline-flex items-center gap-1.5 rounded-md border border-line bg-panel px-3 py-2 text-sm font-medium text-ink hover:bg-surfaceRaised">
                <Download size={15} /> PDF
              </a>
              <Button variant="ghost" onClick={onDeleteScan} disabled={deleting} className="text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40" aria-label="Delete scan">
                <Trash2 size={15} />
              </Button>
            </div>
          ) : null
        }
      />

      {error ? <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-500/40 dark:bg-red-950/40 dark:text-red-200">{error}</div> : null}

      {scan ? (
        <>
          <div className="grid gap-4 lg:grid-cols-4">
            <Panel className="p-5 lg:col-span-2">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-sm text-muted">Target</p>
                  <p className="mt-1 font-medium text-ink break-words">{scan.targetLabel}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <StatusBadge status={scan.status} />
                    <Badge tone="slate">{scan.targetType}</Badge>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-sm text-muted">Risk score</p>
                  <p className="mt-1 text-3xl font-semibold text-ink">{scan.riskScore ?? "—"}<span className="text-base font-normal text-muted">/100</span></p>
                  <p className="text-sm text-muted">{scoreLabel(scan.riskScore)}</p>
                </div>
              </div>
              <div className="mt-4 rounded-md border border-line bg-surfaceRaised p-3 text-sm text-ink">
                <div className="flex items-start gap-2">
                  <Info size={16} className="mt-0.5 shrink-0 text-muted" />
                  <div>
                    <p className="font-medium">How this score is calculated</p>
                    <p className="mt-1 text-muted">Score is based on severity and count, adjusted down for heuristic/inconclusive findings and incomplete coverage. It is an aid for prioritization, not a security certification.</p>
                    {scan.riskBreakdown?.uncertaintyPercent != null ? <p className="mt-1 text-muted">Uncertainty adjustment: {scan.riskBreakdown.uncertaintyPercent}%.</p> : null}
                  </div>
                </div>
              </div>
            </Panel>

            <Panel className="p-5">
              <h2 className="text-base font-semibold text-ink">Severity summary</h2>
              <dl className="mt-3 space-y-2 text-sm">
                <div className="flex justify-between"><dt className="text-muted">Critical</dt><dd className="font-medium text-critical">{counts.critical ?? 0}</dd></div>
                <div className="flex justify-between"><dt className="text-muted">High</dt><dd className="font-medium text-high">{counts.high ?? 0}</dd></div>
                <div className="flex justify-between"><dt className="text-muted">Medium</dt><dd className="font-medium text-medium">{counts.medium ?? 0}</dd></div>
                <div className="flex justify-between"><dt className="text-muted">Low</dt><dd className="font-medium text-low">{counts.low ?? 0}</dd></div>
                <div className="flex justify-between"><dt className="text-muted">Info</dt><dd className="font-medium text-ink">{counts.info ?? 0}</dd></div>
                <div className="flex justify-between border-t border-line pt-2"><dt className="text-ink font-medium">Total</dt><dd className="font-semibold">{counts.total ?? 0}</dd></div>
              </dl>
            </Panel>

            <Panel className="p-5">
              <h2 className="text-base font-semibold text-ink">Coverage &amp; triage</h2>
              <dl className="mt-3 space-y-2 text-sm">
                <div className="flex justify-between"><dt className="text-muted">Discovered</dt><dd>{coverage.filesDiscovered ?? 0}</dd></div>
                <div className="flex justify-between"><dt className="text-muted">Scanned</dt><dd>{coverage.filesScanned ?? 0}</dd></div>
                <div className="flex justify-between"><dt className="text-muted">Skipped</dt><dd>{coverage.filesSkipped ?? 0}</dd></div>
                <div className="flex justify-between"><dt className="text-muted">Truncated</dt><dd>{coverage.truncated ? "Yes" : "No"}</dd></div>
              </dl>
              <div className="mt-3 flex flex-wrap gap-1.5 border-t border-line pt-3 text-xs">
                <Badge tone="blue">Open: {triageStats.open}</Badge>
                <Badge tone="green">Reviewed: {triageStats.reviewed}</Badge>
                <Badge tone="slate">Dismissed: {triageStats.dismissed}</Badge>
              </div>
              {coverage.notes?.length ? (
                <div className="mt-3 space-y-1">
                  {coverage.notes.slice(0, 3).map((n, i) => <p key={i} className="text-xs text-amber-800 bg-amber-50 border border-amber-100 rounded px-2 py-1 dark:text-amber-200 dark:bg-amber-950/40 dark:border-amber-500/40">{n}</p>)}
                </div>
              ) : null}
            </Panel>
          </div>

          <Panel className="mt-6 p-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-semibold text-ink">Findings</h2>
                  <span className="text-xs text-muted">Showing {sortedFindings.length} finding{sortedFindings.length === 1 ? "" : "s"}</span>
                </div>
                <p className="text-sm text-muted">Filter, select rows for bulk triage, or click a row for full evidence.</p>
              </div>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
                <input aria-label="Search findings" className="rounded-md border border-line bg-panel px-3 py-2 text-sm text-ink placeholder:text-muted" placeholder="Search title/path/detector" value={filters.q} onChange={(e) => set({ q: e.target.value })} />
                <select aria-label="Severity filter" className="rounded-md border border-line bg-panel px-3 py-2 text-sm text-ink" value={filters.severity} onChange={(e) => set({ severity: e.target.value })}>
                  <option value="">All severities</option>
                  {["critical", "high", "medium", "low", "info"].map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
                <select aria-label="Type filter" className="rounded-md border border-line bg-panel px-3 py-2 text-sm text-ink" value={filters.type} onChange={(e) => set({ type: e.target.value })}>
                  <option value="">All types</option>
                  <option value="secret">Secret</option>
                  <option value="dependency">Dependency</option>
                  <option value="config">Configuration</option>
                </select>
                <select aria-label="Confidence filter" className="rounded-md border border-line bg-panel px-3 py-2 text-sm text-ink" value={filters.confidence} onChange={(e) => set({ confidence: e.target.value })}>
                  <option value="">All confidence</option>
                  {["confirmed", "high", "medium", "low", "heuristic", "inconclusive"].map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
                <select aria-label="Status filter" className="rounded-md border border-line bg-panel px-3 py-2 text-sm text-ink" value={filters.status} onChange={(e) => set({ status: e.target.value })}>
                  <option value="">All statuses</option>
                  <option value="open">Open</option>
                  <option value="reviewed">Reviewed</option>
                  <option value="dismissed">Dismissed</option>
                </select>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <button type="button" onClick={() => set({ status: "open", severity: "" })} className={`rounded-full border px-2.5 py-1 transition-colors ${filters.status === "open" ? "border-brand bg-brand text-white" : "border-line bg-panel text-ink hover:bg-surfaceRaised"}`}>
                  Open only
                </button>
                <button type="button" onClick={() => set({ severity: "critical", status: "open" })} className={`rounded-full border px-2.5 py-1 transition-colors ${filters.severity === "critical" && filters.status === "open" ? "border-brand bg-brand text-white" : "border-line bg-panel text-ink hover:bg-surfaceRaised"}`}>
                  Open critical
                </button>
                <button type="button" onClick={() => set({ type: "secret" })} className={`rounded-full border px-2.5 py-1 transition-colors ${filters.type === "secret" ? "border-brand bg-brand text-white" : "border-line bg-panel text-ink hover:bg-surfaceRaised"}`}>
                  Secrets
                </button>
                <button type="button" onClick={() => set({ type: "dependency" })} className={`rounded-full border px-2.5 py-1 transition-colors ${filters.type === "dependency" ? "border-brand bg-brand text-white" : "border-line bg-panel text-ink hover:bg-surfaceRaised"}`}>
                  Dependencies
                </button>
                <label className="ml-1 inline-flex cursor-pointer items-center gap-1.5 text-muted hover:text-ink">
                  <input type="checkbox" checked={hideDismissed} onChange={(e) => setHideDismissed(e.target.checked)} className="rounded border-line accent-brand" />
                  <span>Hide dismissed</span>
                </label>
                {hasActiveFilters ? (
                  <button type="button" onClick={clearFilters} className="ml-1 text-brand hover:underline">
                    Clear filters
                  </button>
                ) : null}
              </div>
            </div>

            {selectedIds.size > 0 ? (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-gold/40 bg-surfaceRaised px-3 py-2 text-sm">
                <span className="font-medium text-ink">{selectedIds.size} selected</span>
                <div className="flex flex-wrap gap-2">
                  <Button variant="secondary" disabled={updating} onClick={() => onBulkUpdate("reviewed")}>Mark reviewed</Button>
                  <Button variant="secondary" disabled={updating} onClick={() => onBulkUpdate("dismissed")}>Dismiss selected</Button>
                  <Button variant="ghost" disabled={updating} onClick={() => onBulkUpdate("open")}>Reopen</Button>
                  <Button variant="ghost" disabled={updating} onClick={() => setSelectedIds(new Set())}>Clear</Button>
                </div>
              </div>
            ) : null}

            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
                  <tr>
                    <th className="py-2 pr-3 w-8">
                      <input type="checkbox" aria-label="Select all findings" checked={allSelected} onChange={toggleSelectAll} className="rounded border-line accent-brand" />
                    </th>
                    <th className="py-2 pr-4 font-medium">Severity</th>
                    <th className="py-2 pr-4 font-medium">Type</th>
                    <th className="py-2 pr-4 font-medium">Finding</th>
                    <th className="py-2 pr-4 font-medium">Location</th>
                    <th className="py-2 pr-4 font-medium">Confidence</th>
                    <th className="py-2 font-medium">State</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan={7} className="py-8 text-center text-muted">Loading findings...</td></tr>
                  ) : sortedFindings.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8">
                        <EmptyState
                          title="No findings to show"
                          description="No findings match the current filters, or the scan reported no issues. No reported issues does not guarantee the target is secure."
                          action={hasActiveFilters ? <Button variant="secondary" onClick={clearFilters}>Clear filters</Button> : null}
                        />
                      </td>
                    </tr>
                  ) : sortedFindings.map((f) => (
                    <tr key={f.id} className="border-b border-line hover:bg-surfaceRaised cursor-pointer" onClick={() => openFinding(f.id)} onKeyDown={(e) => { if (e.key === "Enter") openFinding(f.id); }} tabIndex={0}>
                      <td className="py-3 pr-3" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          aria-label={`Select ${f.title}`}
                          checked={selectedIds.has(f.id)}
                          onChange={() => toggleSelect(f.id)}
                          className="rounded border-line accent-brand"
                        />
                      </td>
                      <td className="py-3 pr-4"><SeverityBadge severity={f.severity} /></td>
                      <td className="py-3 pr-4 capitalize text-muted">{f.type}</td>
                      <td className="py-3 pr-4">
                        <div className="font-medium text-ink">{f.title}</div>
                        <div className="text-xs text-muted">{f.detector}</div>
                      </td>
                      <td className="py-3 pr-4 font-mono text-xs text-ink break-all">{f.filePath || "—"}{f.line ? `:${f.line}` : ""}</td>
                      <td className="py-3 pr-4 capitalize text-muted">{f.confidence}</td>
                      <td className="py-3 capitalize text-muted">{f.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>

          {scan.skippedFiles?.length ? (
            <Panel className="mt-6 p-5">
              <h2 className="text-base font-semibold text-ink">Skipped files</h2>
              <p className="mt-1 text-sm text-muted">Files not scanned due to limits or unsupported content.</p>
              <div className="mt-3 max-h-56 overflow-auto rounded border border-line">
                <table className="min-w-full text-left text-xs">
                  <thead className="bg-surfaceRaised text-muted"><tr><th className="px-3 py-2 font-medium">Path</th><th className="px-3 py-2 font-medium">Reason</th></tr></thead>
                  <tbody>
                    {scan.skippedFiles.slice(0, 100).map((s, i) => (
                      <tr key={i} className="border-t border-line"><td className="px-3 py-2 font-mono break-all">{s.path}</td><td className="px-3 py-2 text-muted">{s.reason}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
          ) : null}
        </>
      ) : loading ? <p className="text-sm text-muted">Loading results...</p> : null}

      {/* Drawer */}
      {activeFinding ? (
        <div className="fixed inset-0 z-40" aria-labelledby="finding-title" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-[1px]" onClick={closeFinding} />
          <div className="absolute inset-y-0 right-0 w-full max-w-2xl overflow-y-auto border-l border-line bg-panel shadow-xl">
            <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-line bg-panel/95 backdrop-blur px-5 py-4">
              <div>
                <div className="flex items-center gap-2">
                  <p className="text-xs uppercase tracking-wide text-muted">Finding details</p>
                  <span className="text-xs text-muted">({activeIndex + 1} of {sortedFindings.length})</span>
                </div>
                <h2 id="finding-title" className="mt-1 text-lg font-semibold text-ink">{activeFinding.title}</h2>
                <div className="mt-2 flex flex-wrap gap-2">
                  <SeverityBadge severity={activeFinding.severity} />
                  <Badge tone="slate">{activeFinding.type}</Badge>
                  <Badge tone="blue">Confidence: {activeFinding.confidence}</Badge>
                  <Badge tone="slate">Status: {activeFinding.status}</Badge>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => stepFinding(-1)}
                  disabled={activeIndex <= 0}
                  className="rounded-md border border-line p-2 text-muted hover:bg-surfaceRaised hover:text-ink disabled:opacity-40"
                  aria-label="Previous finding"
                >
                  <ChevronLeft size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => stepFinding(1)}
                  disabled={activeIndex >= sortedFindings.length - 1}
                  className="rounded-md border border-line p-2 text-muted hover:bg-surfaceRaised hover:text-ink disabled:opacity-40"
                  aria-label="Next finding"
                >
                  <ChevronRight size={16} />
                </button>
                <button onClick={closeFinding} className="rounded-md border border-line p-2 text-muted hover:bg-surfaceRaised hover:text-ink" aria-label="Close details">
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="space-y-5 px-5 py-5 text-sm">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-medium text-ink">Location</h3>
                  {activeFinding.filePath ? (
                    <CopyButton value={`${activeFinding.filePath}${activeFinding.line ? `:${activeFinding.line}` : ""}`} label="Copy path" />
                  ) : null}
                </div>
                <p className="mt-1 font-mono text-xs text-ink break-all">{activeFinding.filePath || "Not applicable"}{activeFinding.line ? `:${activeFinding.line}` : ""}</p>
                {activeFinding.detector ? (
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-muted">
                    <span>Detector: <span className="font-mono text-xs text-ink">{activeFinding.detector}</span></span>
                    <CopyButton value={activeFinding.detector} label="Copy ID" />
                  </div>
                ) : null}
              </div>

              <div>
                <h3 className="font-medium text-ink">Explanation</h3>
                <p className="mt-1 text-muted whitespace-pre-wrap">{activeFinding.description}</p>
              </div>

              {activeFinding.evidence?.redactedExcerpt ? (
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-medium text-ink">Redacted excerpt</h3>
                    <CopyButton value={activeFinding.evidence.redactedExcerpt} label="Copy excerpt" />
                  </div>
                  <pre className="mt-2 overflow-x-auto rounded-md border border-line bg-surfaceRaised p-3 text-xs text-ink"><code>{activeFinding.evidence.redactedExcerpt}</code></pre>
                  <p className="mt-1 text-xs text-muted">Secrets are redacted before storage and display.</p>
                </div>
              ) : null}

              {activeFinding.evidence?.fixedVersion ? (
                <div>
                  <h3 className="font-medium text-ink">Fixed version</h3>
                  <p className="mt-1 text-muted">{String(activeFinding.evidence.fixedVersion)}</p>
                </div>
              ) : null}

              {activeFinding.evidence?.versionRange ? (
                <div>
                  <h3 className="font-medium text-ink">Version / range evidence</h3>
                  <p className="mt-1 text-muted font-mono text-xs break-all">{JSON.stringify(activeFinding.evidence, null, 2)}</p>
                </div>
              ) : null}

              <div>
                <h3 className="font-medium text-ink">Remediation</h3>
                <p className="mt-1 text-muted whitespace-pre-wrap">{activeFinding.remediation || "No remediation guidance available."}</p>
              </div>

              {activeFinding.references?.length ? (
                <div>
                  <h3 className="font-medium text-ink">References</h3>
                  <ul className="mt-2 space-y-1">
                    {activeFinding.references.map((r, i) => (
                      <li key={i}>
                        <a href={r} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-brand hover:underline break-all">
                          <span>{r}</span><ExternalLink size={12} />
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {activeFinding.status === "dismissed" && activeFinding.dismissedReason ? (
                <div className="rounded-md border border-line bg-surfaceRaised p-3 text-xs text-ink">
                  <span className="font-medium">Dismissal reason:</span> {activeFinding.dismissedReason}
                </div>
              ) : null}

              <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-500/40 dark:bg-amber-950/40 dark:text-amber-200">
                Confidence matters: heuristic and inconclusive findings may be false positives or incomplete signals. Verify before taking action.
              </div>

              <div className="space-y-3 border-t border-line pt-4">
                <div>
                  <label className="block text-xs font-medium text-muted mb-1">Dismissal reason (used if dismissing)</label>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {DISMISS_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setDismissReason(preset)}
                        className={`rounded-full border px-2 py-0.5 text-[11px] ${dismissReason === preset ? "border-brand bg-brand text-white" : "border-line bg-panel text-muted hover:text-ink"}`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    maxLength={500}
                    value={dismissReason}
                    onChange={(e) => setDismissReason(e.target.value)}
                    placeholder="Reason for dismissing false positive..."
                    className="w-full rounded-md border border-line bg-panel px-3 py-1.5 text-xs text-ink placeholder:text-muted focus:border-gold focus:outline-none"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button variant="secondary" disabled={updating} onClick={() => onUpdateFinding("reviewed")}>Mark reviewed</Button>
                  <Button variant="secondary" disabled={updating} onClick={() => onUpdateFinding("dismissed")}>Dismiss false positive</Button>
                  <Button variant="ghost" disabled={updating} onClick={() => onUpdateFinding("open")}>Reopen</Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
