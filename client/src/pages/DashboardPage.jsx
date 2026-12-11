import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ShieldAlert, Clock, FileWarning } from "lucide-react";
import { api } from "../lib/api.js";
import { PageHeader, Panel, StatCard, EmptyState, Badge, StatusBadge, Skeleton, Button } from "../components/ui.jsx";
import { formatDate, scoreLabel } from "../lib/format.js";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";

export function DashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;
    api.getScanSummary()
      .then((d) => { if (mounted) setData(d); })
      .catch((e) => { if (mounted) setError(e.message); })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, []);

  const totals = data?.totals || { critical: 0, high: 0, medium: 0, low: 0, info: 0, totalFindings: 0 };
  const chartData = [
    { name: "Critical", value: totals.critical, fill: "#b91c1c" },
    { name: "High", value: totals.high, fill: "#c2410c" },
    { name: "Medium", value: totals.medium, fill: "#b45309" },
    { name: "Low", value: totals.low, fill: "#0369a1" },
    { name: "Info", value: totals.info, fill: "#64748b" },
  ];
  const hasScans = (data?.totalScans || 0) > 0;

  return (
    <div>
      <PageHeader
        title="Dashboard"
        description="Overview of your recent scans and reported findings. Results are based on configured checks and may be incomplete."
        actions={<Link to="/scan"><Button><ArrowRight size={16} />New scan</Button></Link>}
      />

      {error ? <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-500/40 dark:bg-red-950/40 dark:text-red-200">{error}</div> : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard label="Total scans" value={loading ? "—" : data?.totalScans ?? 0} detail="Scans owned by your account" />
        <StatCard label="Critical findings" value={loading ? "—" : totals.critical} tone="critical" detail="Highest severity reported" />
        <StatCard label="High findings" value={loading ? "—" : totals.high} tone="high" detail="Needs prompt review" />
        <StatCard label="Medium findings" value={loading ? "—" : totals.medium} tone="medium" detail="Review and prioritize" />
        <StatCard label="Low / Info" value={loading ? "—" : (totals.low + totals.info)} tone="low" detail="Lower urgency or informational" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Panel className="p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-ink">Severity breakdown</h2>
              <p className="text-sm text-muted">Aggregated from your scan findings (including heuristic/inconclusive results).</p>
            </div>
          </div>
          {loading ? <Skeleton className="h-64 w-full" /> : hasScans ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-color)" />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: "var(--text-muted)" }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "var(--text-muted)" }} axisLine={false} tickLine={false} />
                  <Tooltip
                    cursor={{ fill: "var(--surface-raised)", opacity: 0.45 }}
                    contentStyle={{
                      backgroundColor: "var(--surface-card)",
                      borderColor: "var(--border-color)",
                      color: "var(--text-primary)",
                      borderRadius: "8px",
                    }}
                  />
                  <Bar dataKey="value" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState
              title="No scan data yet"
              description="Run your first scan to see severity totals and recent activity. New accounts start with no scans."
              action={<Link to="/scan"><Button>Start a scan</Button></Link>}
            />
          )}
        </Panel>

        <Panel className="p-5">
          <h2 className="text-base font-semibold text-ink">Latest scan</h2>
          <p className="mt-1 text-sm text-muted">Most recent scan for your account.</p>
          <div className="mt-4">
            {loading ? <div className="space-y-3"><Skeleton className="h-4 w-3/4" /><Skeleton className="h-4 w-1/2" /><Skeleton className="h-20 w-full" /></div> : data?.latestScan ? (
              <div className="space-y-3">
                <div>
                  <p className="text-sm font-medium text-ink break-words">{data.latestScan.targetLabel}</p>
                  <p className="text-xs text-muted mt-1">{formatDate(data.latestScan.createdAt)}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={data.latestScan.status} />
                  <Badge tone="slate">Score: {data.latestScan.riskScore ?? "—"}</Badge>
                </div>
                <p className="text-sm text-muted">{scoreLabel(data.latestScan.riskScore)}. {data.latestScan.counts?.total ?? 0} finding(s) reported.</p>
                <div className="pt-2">
                  <Link to={`/scans/${data.latestScan.id}/results`} className="text-sm font-medium text-brand hover:underline">View results</Link>
                </div>
              </div>
            ) : (
              <div className="rounded-lg bg-surfaceRaised p-4 text-sm text-muted">
                <div className="flex items-start gap-3">
                  <ShieldAlert size={18} className="mt-0.5 text-muted" />
                  <div>
                    <p className="font-medium text-ink">No scans yet</p>
                    <p className="mt-1">Your latest scan summary will appear here after you run a scan.</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </Panel>
      </div>

      <Panel className="mt-6 p-5">
        <div className="mb-4 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-ink">Recent activity</h2>
            <p className="text-sm text-muted">Recent scans across GitHub URLs and uploaded files.</p>
          </div>
          <Link to="/history" className="text-sm font-medium text-brand hover:underline">View history</Link>
        </div>
        {loading ? <div className="space-y-3">{Array.from({length:3}).map((_,i)=><Skeleton key={i} className="h-12 w-full" />)}</div> : data?.recentScans?.length ? (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="py-2 pr-4 font-medium">Target</th>
                  <th className="py-2 pr-4 font-medium">Status</th>
                  <th className="py-2 pr-4 font-medium">Score</th>
                  <th className="py-2 pr-4 font-medium">Findings</th>
                  <th className="py-2 pr-4 font-medium">Date</th>
                  <th className="py-2 font-medium">Action</th>
                </tr>
              </thead>
              <tbody>
                {data.recentScans.map((s) => (
                  <tr key={s.id} className="border-b border-line align-top">
                    <td className="py-3 pr-4">
                      <div className="font-medium text-ink break-words max-w-md">{s.targetLabel}</div>
                      <div className="text-xs text-muted capitalize">{s.targetType}</div>
                    </td>
                    <td className="py-3 pr-4"><StatusBadge status={s.status} /></td>
                    <td className="py-3 pr-4">{s.riskScore ?? "—"}</td>
                    <td className="py-3 pr-4">{s.counts?.total ?? 0}</td>
                    <td className="py-3 pr-4 text-muted">{formatDate(s.createdAt)}</td>
                    <td className="py-3">
                      <Link to={`/scans/${s.id}/results`} className="text-brand hover:underline font-medium">Open</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="No recent activity" description="When you create scans, they will appear here with status, score, and finding count." action={<Link to="/scan"><Button variant="secondary">Create a scan</Button></Link>} />
        )}
      </Panel>
    </div>
  );
}
