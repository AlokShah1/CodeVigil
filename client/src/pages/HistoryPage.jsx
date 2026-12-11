import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api.js";
import { PageHeader, Panel, StatusBadge, EmptyState, Button } from "../components/ui.jsx";
import { formatDate } from "../lib/format.js";

export function HistoryPage() {
  const [data, setData] = useState({ scans: [], total: 0, page: 1, limit: 20 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");

  const load = async (page = 1) => {
    setLoading(true);
    try {
      const res = await api.listScans({ page, limit: 20, status });
      setData(res);
      setError("");
    } catch (e) {
      setError(e.message || "Failed to load history");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(1); /* eslint-disable-next-line */ }, [status]);

  return (
    <div>
      <PageHeader title="Scan history" description="Scans owned by your account. Open a scan to view details and findings." actions={<Link to="/scan"><Button>New scan</Button></Link>} />
      {error ? <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-500/40 dark:bg-red-950/40 dark:text-red-200">{error}</div> : null}
      <Panel className="p-5">
        <div className="mb-4 flex items-center gap-3">
          <label className="text-sm text-ink">Status</label>
          <select className="rounded-md border border-line bg-panel px-3 py-2 text-sm text-ink" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All</option>
            <option value="queued">Queued</option>
            <option value="completed">Completed</option>
            <option value="partial">Partial</option>
            <option value="failed">Failed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>
        {loading ? <p className="text-sm text-muted">Loading scans...</p> : data.scans.length === 0 ? (
          <EmptyState title="No scans found" description="You have no scans yet, or none match the selected filter." action={<Link to="/scan"><Button>Start a scan</Button></Link>} />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="py-2 pr-4 font-medium">Date</th>
                  <th className="py-2 pr-4 font-medium">Target</th>
                  <th className="py-2 pr-4 font-medium">Status</th>
                  <th className="py-2 pr-4 font-medium">Score</th>
                  <th className="py-2 pr-4 font-medium">Findings</th>
                  <th className="py-2 font-medium">Action</th>
                </tr>
              </thead>
              <tbody>
                {data.scans.map((s) => (
                  <tr key={s.id} className="border-b border-line align-top">
                    <td className="py-3 pr-4 text-muted whitespace-nowrap">{formatDate(s.createdAt)}</td>
                    <td className="py-3 pr-4">
                      <div className="font-medium text-ink break-words max-w-lg">{s.targetLabel}</div>
                      <div className="text-xs text-muted capitalize">{s.targetType}</div>
                    </td>
                    <td className="py-3 pr-4"><StatusBadge status={s.status} /></td>
                    <td className="py-3 pr-4">{s.riskScore ?? "—"}</td>
                    <td className="py-3 pr-4">{s.counts?.total ?? 0}</td>
                    <td className="py-3"><Link className="font-medium text-brand hover:underline" to={`/scans/${s.id}/results`}>View results</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
