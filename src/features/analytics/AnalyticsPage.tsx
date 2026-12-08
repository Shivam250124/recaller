import * as React from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { PageSkeleton } from '@/components/feedback/Skeleton';
import { useRoadmaps } from '@/features/roadmaps/hooks';
import type { AnalyticsPeriod } from '@/types/domain';
import { useAnalytics } from './hooks';

export function AnalyticsPage() {
  const [period, setPeriod] = React.useState<AnalyticsPeriod>('30d');
  const [roadmapId, setRoadmapId] = React.useState<string>('');
  const { data: roadmaps } = useRoadmaps();
  const { data: analytics, isLoading } = useAnalytics(period, roadmapId || null);

  if (isLoading || !analytics) {
    return <PageSkeleton />;
  }

  const ratingChartData = [
    { label: 'Again (1)', count: analytics.ratingDistribution['1'] },
    { label: 'Hard (2)', count: analytics.ratingDistribution['2'] },
    { label: 'Good (3)', count: analytics.ratingDistribution['3'] },
    { label: 'Easy (4)', count: analytics.ratingDistribution['4'] },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text">Analytics</h1>
          <p className="mt-1 text-sm text-text-muted">
            Review volume, recall rating distribution, and roadmap completion.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Period"
            value={period}
            onChange={(e) => setPeriod(e.target.value as AnalyticsPeriod)}
            className="h-9 rounded-md border border-border bg-surface px-3 text-sm text-text"
          >
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="90d">Last 90 days</option>
            <option value="all">All time</option>
          </select>

          <select
            aria-label="Filter by roadmap"
            value={roadmapId}
            onChange={(e) => setRoadmapId(e.target.value)}
            className="h-9 rounded-md border border-border bg-surface px-3 text-sm text-text"
          >
            <option value="">All roadmaps</option>
            {(roadmaps ?? []).map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* KPI Summary */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-border bg-surface p-4">
          <p className="text-xs text-text-muted">Unique solved problems</p>
          <p className="mt-1 text-2xl font-bold text-text">{analytics.uniqueSolved}</p>
        </div>
        <div className="rounded-lg border border-border bg-surface p-4">
          <p className="text-xs text-text-muted">Reviews completed (initial + repeat)</p>
          <p className="mt-1 text-2xl font-bold text-text">{analytics.reviewsCompleted}</p>
        </div>
        <div className="rounded-lg border border-border bg-surface p-4">
          <p className="text-xs text-text-muted">Due now ({analytics.overdue} overdue)</p>
          <p className="mt-1 text-2xl font-bold text-text">{analytics.dueNow}</p>
        </div>
        <div className="rounded-lg border border-border bg-surface p-4">
          <p className="text-xs text-text-muted">Retention proxy</p>
          <p className="mt-1 text-2xl font-bold text-text">
            {analytics.retentionProxy !== null
              ? `${Math.round(analytics.retentionProxy * 100)}%`
              : '—'}
          </p>
          <p className="mt-1 text-[11px] text-text-muted">
            self-reported recall, not an accuracy score
          </p>
        </div>
      </div>

      {/* Weekly Activity Chart + Table */}
      <section className="rounded-lg border border-border bg-surface p-5">
        <h2 className="text-base font-semibold text-text">Weekly activity (last 7 local days)</h2>
        <div className="mt-4 h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={analytics.weeklyActivity}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="count" name="Reviews" fill="#1d4ed8" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <details className="mt-3">
          <summary className="cursor-pointer text-xs font-medium text-primary">
            View data table
          </summary>
          <table className="mt-2 w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border text-text-muted">
                <th className="py-1.5">Local date</th>
                <th className="py-1.5">Completed events</th>
              </tr>
            </thead>
            <tbody>
              {analytics.weeklyActivity.map((row) => (
                <tr key={row.date} className="border-b border-border/50">
                  <td className="py-1.5">{row.date}</td>
                  <td className="py-1.5">{row.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </section>

      {/* Rating Distribution Chart + Table */}
      <section className="rounded-lg border border-border bg-surface p-5">
        <h2 className="text-base font-semibold text-text">How often you rated each way</h2>
        <div className="mt-4 h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={ratingChartData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="label" />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="count" name="Count" fill="#15803d" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <details className="mt-3">
          <summary className="cursor-pointer text-xs font-medium text-primary">
            View data table
          </summary>
          <table className="mt-2 w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border text-text-muted">
                <th className="py-1.5">Rating</th>
                <th className="py-1.5">Count</th>
              </tr>
            </thead>
            <tbody>
              {ratingChartData.map((row) => (
                <tr key={row.label} className="border-b border-border/50">
                  <td className="py-1.5">{row.label}</td>
                  <td className="py-1.5">{row.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </section>

      {/* Roadmap Progress */}
      <section className="rounded-lg border border-border bg-surface p-5">
        <h2 className="text-base font-semibold text-text">Roadmap progress</h2>
        <div className="mt-4 space-y-4">
          {analytics.roadmapProgress.length === 0 ? (
            <p className="text-sm text-text-muted">No active roadmaps.</p>
          ) : (
            analytics.roadmapProgress.map((rm) => {
              const pct =
                rm.totalQuestions > 0
                  ? Math.round((rm.solvedQuestions / rm.totalQuestions) * 100)
                  : 0;
              return (
                <div key={rm.roadmapId}>
                  <div className="flex justify-between text-sm">
                    <span className="font-medium text-text">{rm.name}</span>
                    <span className="text-text-muted">
                      {rm.totalQuestions === 0
                        ? 'No questions yet'
                        : `Solved ${rm.solvedQuestions} of ${rm.totalQuestions} (${pct}%)`}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-muted">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
