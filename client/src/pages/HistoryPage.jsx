import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Trash2, ChevronLeft, ChevronRight } from "lucide-react";
import { api } from "../lib/api.js";
import { PageHeader, Panel, StatusBadge, EmptyState, Button } from "../components/ui.jsx";
import { formatDate, isActiveStatus } from "../lib/format.js";

export function HistoryPage() {
  const [data, setData] = useState({ scans: [], total: 0, page: 1, limit: 20 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [targetType, setTargetType] = useState("");
  const [q, setQ] = useState("");
  const [deletingId, setDeletingId] = useState("");

  const load = async (page = 1) => {
    setLoading(true);
    try {
      const res = await api.listScans({ page, limit: 20, status, targetType, q: q.trim() });
      setData(res);
      setError("");
    } catch (e) {
      setError(e.message || "Failed to load history");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(1); /* eslint-disable-next-line */ }, [status, targetType, q]);

  const onDelete = async (scanId) => {
    if (!window.confirm("Delete this scan and all its findings? This cannot be undone.")) return;
    setDeletingId(scanId);
    try {
      await api.deleteScan(scanId);
      const nextPage = data.scans.length === 1 && data.page > 1 ? data.page - 1 : data.page;
      await load(nextPage);
    } catch (e) {
      setError(e.message || "Failed to delete scan");
    } finally {
      setDeletingId("");
    }
  };

  const totalPages = Math.max(1, Math.ceil((data.total || 0) / (data.limit || 20)));
  const startIdx = data.total === 0 ? 0 : (data.page - 1) * data.limit + 1;
  const endIdx = Math.min(data.total, data.page * data.limit);

  return (
    <div>
      <PageHeader title="Scan history" description="Scans owned by your account. Open a scan to view details and findings." actions={<Link to="/scan"><Button>New scan</Button></Link>} />
      {error ? <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-500/40 dark:bg-red-950/40 dark:text-red-200">{error}</div> : null}
      <Panel className="p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <input
              aria-label="Search scans by target"
              placeholder="Search repo or filename..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="w-full sm:w-64 rounded-md border border-line bg-panel px-3 py-2 text-sm text-ink placeholder:text-muted focus:border-gold focus:outline-none"
            />
            <select aria-label="Status filter" className="rounded-md border border-line bg-panel px-3 py-2 text-sm text-ink" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">All statuses</option>
              <option value="queued">Queued</option>
              <option value="completed">Completed</option>
              <option value="partial">Partial</option>
              <option value="failed">Failed</option>
              <option value="cancelled">Cancelled</option>
            </select>
            <select aria-label="Target type filter" className="rounded-md border border-line bg-panel px-3 py-2 text-sm text-ink" value={targetType} onChange={(e) => setTargetType(e.target.value)}>
              <option value="">All targets</option>
              <option value="github">GitHub</option>
              <option value="env">.env</option>
              <option value="zip">ZIP</option>
            </select>
          </div>
          {data.total > 0 ? (
            <span className="text-xs text-muted">Showing {startIdx}–{endIdx} of {data.total}</span>
          ) : null}
        </div>

        {loading ? <p className="text-sm text-muted">Loading scans...</p> : data.scans.length === 0 ? (
          <EmptyState
            title="No scans found"
            description="You have no scans yet, or none match the selected filters."
            action={
              status || targetType || q ? (
                <Button variant="secondary" onClick={() => { setStatus(""); setTargetType(""); setQ(""); }}>Clear filters</Button>
              ) : (
                <Link to="/scan"><Button>Start a scan</Button></Link>
              )
            }
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
                  <tr>
                    <th className="py-2 pr-4 font-medium">Date</th>
                    <th className="py-2 pr-4 font-medium">Target</th>
                    <th className="py-2 pr-4 font-medium">Status</th>
                    <th className="py-2 pr-4 font-medium">Score</th>
                    <th className="py-2 pr-4 font-medium">Findings</th>
                    <th className="py-2 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {data.scans.map((s) => {
                    const active = isActiveStatus(s.status);
                    return (
                      <tr key={s.id} className="border-b border-line align-top">
                        <td className="py-3 pr-4 text-muted whitespace-nowrap">{formatDate(s.createdAt)}</td>
                        <td className="py-3 pr-4">
                          <div className="font-medium text-ink break-words max-w-lg">{s.targetLabel}</div>
                          <div className="text-xs text-muted capitalize">{s.targetType}</div>
                        </td>
                        <td className="py-3 pr-4"><StatusBadge status={s.status} /></td>
                        <td className="py-3 pr-4">{s.riskScore ?? "—"}</td>
                        <td className="py-3 pr-4">{s.counts?.total ?? 0}</td>
                        <td className="py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-3">
                            <Link className="font-medium text-brand hover:underline" to={active ? `/scans/${s.id}` : `/scans/${s.id}/results`}>
                              {active ? "View status" : "View results"}
                            </Link>
                            <button
                              type="button"
                              onClick={() => onDelete(s.id)}
                              disabled={deletingId === s.id}
                              className="rounded p-1 text-muted hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-950/40 dark:hover:text-red-300 disabled:opacity-40"
                              aria-label={`Delete scan ${s.targetLabel}`}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {totalPages > 1 ? (
              <div className="mt-4 flex items-center justify-between border-t border-line pt-4 text-sm">
                <span className="text-xs text-muted">Page {data.page} of {totalPages}</span>
                <div className="flex items-center gap-2">
                  <Button variant="secondary" disabled={data.page <= 1} onClick={() => load(data.page - 1)}>
                    <ChevronLeft size={14} /> Previous
                  </Button>
                  <Button variant="secondary" disabled={data.page >= totalPages} onClick={() => load(data.page + 1)}>
                    Next <ChevronRight size={14} />
                  </Button>
                </div>
              </div>
            ) : null}
          </>
        )}
      </Panel>
    </div>
  );
}
