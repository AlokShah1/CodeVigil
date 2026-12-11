import React, { useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { Download, FileJson, Info, X, ExternalLink } from "lucide-react";
import { api } from "../lib/api.js";
import { PageHeader, Panel, StatusBadge, SeverityBadge, Button, Badge, EmptyState } from "../components/ui.jsx";
import { formatDate, scoreLabel } from "../lib/format.js";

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

export function ScanResultsPage() {
  const { scanId } = useParams();
  const { get, set } = useQueryState();
  const [scan, setScan] = useState(null);
  const [findings, setFindings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeId, setActiveId] = useState(get("finding", ""));
  const [updating, setUpdating] = useState(false);

  const filters = {
    q: get("q", ""),
    severity: get("severity", ""),
    type: get("type", ""),
    confidence: get("confidence", ""),
    status: get("status", ""),
  };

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

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [scanId, filters.q, filters.severity, filters.type, filters.confidence, filters.status]);

  useEffect(() => {
    // sync activeId from URL
    setActiveId(get("finding", ""));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scanId, get("finding", "")]);

  const activeFinding = useMemo(() => findings.find((f) => f.id === activeId) || null, [findings, activeId]);

  const openFinding = (id) => {
    set("finding", id);
  };
  const closeFinding = () => {
    set("finding", "");
  };

  const onUpdateFinding = async (status) => {
    if (!activeFinding) return;
    setUpdating(true);
    try {
      await api.updateFinding(scanId, activeFinding.id, { status, dismissedReason: status === "dismissed" ? "Marked as false positive by user" : null });
      await load();
    } catch (e) {
      setError(e.message || "Failed to update finding");
    } finally {
      setUpdating(false);
    }
  };

  const counts = scan?.counts || {};
  const coverage = scan?.coverage || {};

  return (
    <div>
      <PageHeader
        title="Scan results"
        description="Review findings with severity, confidence, location, and remediation. A clean or partial result is not proof of security."
        actions={
          scan ? (
            <div className="flex flex-wrap gap-2">
              <a href={api.exportJsonUrl(scan.id)} className="inline-flex items-center gap-2 rounded-md border border-line bg-panel px-3 py-2 text-sm font-medium text-ink hover:bg-surfaceRaised">
                <FileJson size={16} /> JSON
              </a>
              <a href={api.exportPdfUrl(scan.id)} className="inline-flex items-center gap-2 rounded-md border border-line bg-panel px-3 py-2 text-sm font-medium text-ink hover:bg-surfaceRaised">
                <Download size={16} /> PDF
              </a>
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
                    <Badge tone="slate" >{scan.targetType}</Badge>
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
                  <Info size={16} className="mt-0.5 text-muted" />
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
              <h2 className="text-base font-semibold text-ink">Coverage</h2>
              <dl className="mt-3 space-y-2 text-sm">
                <div className="flex justify-between"><dt className="text-muted">Discovered</dt><dd>{coverage.filesDiscovered ?? 0}</dd></div>
                <div className="flex justify-between"><dt className="text-muted">Scanned</dt><dd>{coverage.filesScanned ?? 0}</dd></div>
                <div className="flex justify-between"><dt className="text-muted">Skipped</dt><dd>{coverage.filesSkipped ?? 0}</dd></div>
                <div className="flex justify-between"><dt className="text-muted">Truncated</dt><dd>{coverage.truncated ? "Yes" : "No"}</dd></div>
              </dl>
              {coverage.notes?.length ? (
                <div className="mt-3 space-y-1">
                  {coverage.notes.slice(0, 4).map((n, i) => <p key={i} className="text-xs text-amber-800 bg-amber-50 border border-amber-100 rounded px-2 py-1 dark:text-amber-200 dark:bg-amber-950/40 dark:border-amber-500/40">{n}</p>)}
                </div>
              ) : <p className="mt-3 text-xs text-muted">No coverage warnings reported.</p>}
            </Panel>
          </div>

          <Panel className="mt-6 p-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <h2 className="text-base font-semibold text-ink">Findings</h2>
                <p className="text-sm text-muted">Filter by severity, type, confidence, or status. Click a row to view details.</p>
              </div>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
                <input aria-label="Search findings" className="rounded-md border border-line bg-panel px-3 py-2 text-sm text-ink placeholder:text-muted" placeholder="Search title/path/detector" value={filters.q} onChange={(e) => set({ q: e.target.value })} />
                <select aria-label="Severity filter" className="rounded-md border border-line bg-panel px-3 py-2 text-sm text-ink" value={filters.severity} onChange={(e) => set({ severity: e.target.value })}>
                  <option value="">All severities</option>
                  {['critical','high','medium','low','info'].map(s => <option key={s} value={s}>{s}</option>)}
                </select>
                <select aria-label="Type filter" className="rounded-md border border-line bg-panel px-3 py-2 text-sm text-ink" value={filters.type} onChange={(e) => set({ type: e.target.value })}>
                  <option value="">All types</option>
                  <option value="secret">Secret</option>
                  <option value="dependency">Dependency</option>
                  <option value="config">Configuration</option>
                </select>
                <select aria-label="Confidence filter" className="rounded-md border border-line bg-panel px-3 py-2 text-sm text-ink" value={filters.confidence} onChange={(e) => set({ confidence: e.target.value })}>
                  <option value="">All confidence</option>
                  {['confirmed','high','medium','low','heuristic','inconclusive'].map(s => <option key={s} value={s}>{s}</option>)}
                </select>
                <select aria-label="Status filter" className="rounded-md border border-line bg-panel px-3 py-2 text-sm text-ink" value={filters.status} onChange={(e) => set({ status: e.target.value })}>
                  <option value="">All statuses</option>
                  <option value="open">Open</option>
                  <option value="reviewed">Reviewed</option>
                  <option value="dismissed">Dismissed</option>
                </select>
              </div>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
                  <tr>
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
                    <tr><td colSpan={6} className="py-8 text-center text-muted">Loading findings...</td></tr>
                  ) : findings.length === 0 ? (
                    <tr><td colSpan={6} className="py-8"><EmptyState title="No findings to show" description="No findings match the current filters, or the scan reported no issues. No reported issues does not guarantee the target is secure." /></td></tr>
                  ) : findings.map((f) => (
                    <tr key={f.id} className="border-b border-line hover:bg-surfaceRaised cursor-pointer" onClick={() => openFinding(f.id)} onKeyDown={(e) => { if (e.key === 'Enter') openFinding(f.id); }} tabIndex={0}>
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
          <div className="absolute inset-0 bg-slate-900/30" onClick={closeFinding} />
          <div className="absolute inset-y-0 right-0 w-full max-w-2xl overflow-y-auto border-l border-line bg-panel shadow-xl">
            <div className="sticky top-0 flex items-start justify-between gap-4 border-b border-line bg-panel px-5 py-4">
              <div>
                <p className="text-xs uppercase tracking-wide text-muted">Finding details</p>
                <h2 id="finding-title" className="mt-1 text-lg font-semibold text-ink">{activeFinding.title}</h2>
                <div className="mt-2 flex flex-wrap gap-2">
                  <SeverityBadge severity={activeFinding.severity} />
                  <Badge tone="slate">{activeFinding.type}</Badge>
                  <Badge tone="blue">Confidence: {activeFinding.confidence}</Badge>
                  <Badge tone="slate">Status: {activeFinding.status}</Badge>
                </div>
              </div>
              <button onClick={closeFinding} className="rounded-md border border-line p-2 text-muted hover:bg-surfaceRaised" aria-label="Close details">
                <X size={18} />
              </button>
            </div>
            <div className="space-y-5 px-5 py-5 text-sm">
              <div>
                <h3 className="font-medium text-ink">Location</h3>
                <p className="mt-1 font-mono text-xs text-ink break-all">{activeFinding.filePath || "Not applicable"}{activeFinding.line ? `:${activeFinding.line}` : ""}</p>
                {activeFinding.detector ? <p className="mt-1 text-muted">Detector: <span className="font-mono text-xs">{activeFinding.detector}</span></p> : null}
              </div>
              <div>
                <h3 className="font-medium text-ink">Explanation</h3>
                <p className="mt-1 text-muted whitespace-pre-wrap">{activeFinding.description}</p>
              </div>
              {activeFinding.evidence?.redactedExcerpt ? (
                <div>
                  <h3 className="font-medium text-ink">Redacted excerpt</h3>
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
              <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-500/40 dark:bg-amber-950/40 dark:text-amber-200">
                Confidence matters: heuristic and inconclusive findings may be false positives or incomplete signals. Verify before taking action.
              </div>
              <div className="flex flex-wrap gap-2 border-t border-line pt-4">
                <Button variant="secondary" disabled={updating} onClick={() => onUpdateFinding("reviewed")}>Mark reviewed</Button>
                <Button variant="secondary" disabled={updating} onClick={() => onUpdateFinding("dismissed")}>Dismiss false positive</Button>
                <Button variant="ghost" disabled={updating} onClick={() => onUpdateFinding("open")}>Reopen</Button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
