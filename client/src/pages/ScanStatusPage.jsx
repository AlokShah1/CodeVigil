import React, { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../lib/api.js";
import { PageHeader, Panel, StatusBadge, Button, Badge } from "../components/ui.jsx";
import { ScanWaveLoader } from "../components/ScanWaveLoader.jsx";
import { formatDate, isActiveStatus, statusLabel } from "../lib/format.js";

const PHASES = [
  { key: "queued", label: "Queued" },
  { key: "retrieving_files", label: "Retrieving files" },
  { key: "scanning_secrets", label: "Scanning secrets" },
  { key: "checking_dependencies", label: "Checking dependencies" },
  { key: "checking_configurations", label: "Checking configurations" },
  { key: "completed", label: "Completed" },
];

function phaseIndex(scan) {
  const status = scan?.status;
  const idx = PHASES.findIndex((p) => p.key === status);
  if (idx >= 0) return idx;
  if (status === "partial") return PHASES.length - 1;
  if (status === "failed" || status === "cancelled") {
    const recordedIdx = PHASES.findIndex((p) => p.key === scan?.phase);
    return recordedIdx >= 0 ? recordedIdx : PHASES.length - 1;
  }
  return 0;
}

export function ScanStatusPage() {
  const { scanId } = useParams();
  const [scan, setScan] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [canceling, setCanceling] = useState(false);
  const inFlight = useRef(false);
  const timer = useRef(null);
  const mounted = useRef(true);

  const fetchScan = async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      const res = await api.getScan(scanId);
      if (!mounted.current) return;
      setScan(res.scan);
      setError("");
      if (!isActiveStatus(res.scan.status)) {
        if (timer.current) { clearInterval(timer.current); timer.current = null; }
      }
    } catch (e) {
      if (!mounted.current) return;
      setError(e.message || "Failed to load scan");
      // stop polling on 404/auth errors
      if (e.status === 404 || e.status === 401) {
        if (timer.current) { clearInterval(timer.current); timer.current = null; }
      }
    } finally {
      inFlight.current = false;
      if (mounted.current) setLoading(false);
    }
  };

  useEffect(() => {
    mounted.current = true;
    fetchScan();
    timer.current = setInterval(fetchScan, 2500);
    return () => {
      mounted.current = false;
      if (timer.current) clearInterval(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scanId]);

  const cancel = async () => {
    setCanceling(true);
    try {
      const res = await api.cancelScan(scanId);
      setScan(res.scan);
    } catch (e) {
      setError(e.message || "Cancel failed");
    } finally {
      setCanceling(false);
    }
  };

  const active = scan ? isActiveStatus(scan.status) : true;
  const currentIdx = phaseIndex(scan);
  const recordedPhaseIdx = scan ? PHASES.findIndex((p) => p.key === scan.phase) : -1;

  return (
    <div>
      <PageHeader
        title="Scan status"
        description="Track the real scan state. This page polls every 2.5 seconds while the scan is active."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link to="/history"><Button variant="ghost">Back to history</Button></Link>
            {scan ? <Link to={`/scans/${scan.id}/results`}><Button variant="secondary">View results</Button></Link> : null}
          </div>
        }
      />

      {error ? <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-500/40 dark:bg-red-950/40 dark:text-red-200">{error}</div> : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel className="p-5 lg:col-span-2">
          {loading && !scan ? (
            <div className="py-4">
              <ScanWaveLoader status="queued" note="Loading scan status..." />
            </div>
          ) : scan ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-sm text-muted">Target</p>
                  <p className="mt-1 text-base font-medium text-ink break-words">{scan.targetLabel}</p>
                  <p className="mt-1 text-xs text-muted capitalize">{scan.targetType} scan</p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={scan.status} />
                  {active ? <Badge tone="blue">Polling</Badge> : <Badge tone="slate">Idle</Badge>}
                </div>
              </div>

              <div className="mt-6 grid gap-6 sm:grid-cols-12 sm:items-center">
                {active ? (
                  <div className="sm:col-span-5">
                    <ScanWaveLoader status={scan.status} note={scan.progressNote} />
                  </div>
                ) : null}

                <div className={`space-y-3 ${active ? "sm:col-span-7" : "sm:col-span-12"}`}>
                  {PHASES.map((p, idx) => {
                  const isFailedOrCancelled = scan.status === "failed" || scan.status === "cancelled";
                  const done = isFailedOrCancelled
                    ? recordedPhaseIdx >= 0 && idx < recordedPhaseIdx
                    : idx < currentIdx || (!active && scan.status === "completed");
                  const current = idx === currentIdx && active;
                  const failedEnd = isFailedOrCancelled
                    ? idx === (recordedPhaseIdx >= 0 ? recordedPhaseIdx : PHASES.length - 1)
                    : scan.status === "partial" && idx === currentIdx;
                  return (
                    <div key={p.key} className="flex items-start gap-3">
                      <div className={`mt-0.5 flex h-5 w-5 items-center justify-center rounded-full border text-[10px] font-semibold ${
                        failedEnd ? "border-amber-400 bg-amber-50 text-amber-700 dark:border-amber-500/50 dark:bg-amber-950/40 dark:text-amber-200" :
                        done ? "border-teal-600 bg-teal-600 text-white" :
                        current ? "border-brand bg-surfaceRaised text-brand" :
                        "border-line bg-panel text-muted"
                      }`}>
                        {done ? "✓" : idx + 1}
                      </div>
                      <div>
                        <p className={`text-sm ${current || done || failedEnd ? "text-ink font-medium" : "text-muted"}`}>
                          {p.label}
                          {failedEnd && scan.status !== "completed" ? ` (${statusLabel(scan.status)})` : ""}
                        </p>
                        {current ? <p className="text-xs text-muted">{scan.progressNote || "In progress..."}</p> : null}
                      </div>
                    </div>
                  );
                })}
                </div>
              </div>

              {scan.errorMessage ? (
                <div className="mt-6 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-500/40 dark:bg-red-950/40 dark:text-red-200" role="alert">
                  {scan.errorMessage}
                </div>
              ) : null}

              {!active && (scan.status === "completed" || scan.status === "partial") ? (
                <div className="mt-6 rounded-lg border border-gold/40 bg-surfaceRaised p-4 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold text-ink">Scan finished — {scan.counts?.total ?? 0} finding(s)</p>
                      <p className="text-xs text-muted mt-0.5">
                        Risk score: {scan.riskScore ?? "—"}/100 · Critical: {scan.counts?.critical ?? 0} · High: {scan.counts?.high ?? 0} · Medium: {scan.counts?.medium ?? 0}
                      </p>
                    </div>
                    <Link to={`/scans/${scan.id}/results`}><Button>Inspect findings</Button></Link>
                  </div>
                </div>
              ) : null}

              <div className="mt-6 flex flex-wrap gap-3">
                {active ? <Button variant="secondary" onClick={cancel} disabled={canceling || scan.cancelRequested}>{scan.cancelRequested ? "Cancellation requested..." : (canceling ? "Cancelling..." : "Cancel scan")}</Button> : null}
                <Link to={`/scans/${scan.id}/results`}><Button variant={active ? "ghost" : "primary"}>Open results</Button></Link>
              </div>
            </>
          ) : null}
        </Panel>

        <Panel className="p-5">
          <h2 className="text-base font-semibold text-ink">Details</h2>
          {scan ? (
            <dl className="mt-4 space-y-3 text-sm">
              <div><dt className="text-muted">Created</dt><dd className="text-ink">{formatDate(scan.createdAt)}</dd></div>
              <div><dt className="text-muted">Started</dt><dd className="text-ink">{formatDate(scan.startedAt)}</dd></div>
              <div><dt className="text-muted">Finished</dt><dd className="text-ink">{formatDate(scan.finishedAt)}</dd></div>
              <div><dt className="text-muted">Duration</dt><dd className="text-ink">{scan.durationMs != null ? `${(scan.durationMs / 1000).toFixed(1)}s` : "—"}</dd></div>
              <div><dt className="text-muted">Current phase</dt><dd className="text-ink">{statusLabel(scan.status)}</dd></div>
              <div><dt className="text-muted">Risk score</dt><dd className="text-ink">{scan.riskScore ?? "—"}</dd></div>
            </dl>
          ) : <p className="mt-4 text-sm text-muted">No scan loaded.</p>}
          <p className="mt-6 text-xs text-muted">This page shows real backend job status. It does not estimate percentage completion.</p>
        </Panel>
      </div>
    </div>
  );
}
