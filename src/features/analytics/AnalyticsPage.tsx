import * as React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BookOpen, CheckCircle2, TrendingUp, Zap } from 'lucide-react';
import { PageHeader } from '@/components/data-display/PageHeader';
import { MetricCard } from '@/components/data-display/MetricCard';
import { SectionCard } from '@/components/data-display/SectionCard';
import { ProgressBar } from '@/components/data-display/ProgressBar';
import { PageSkeleton } from '@/components/feedback/Skeleton';
import { useRoadmaps } from '@/features/roadmaps/hooks';
import type { AnalyticsPeriod } from '@/types/domain';
import { useAnalytics } from './hooks';

// Forest green for Good, Saffron for Hard, Warm red for Again, Dark green for Easy
const RATING_COLORS = ['#347653', '#D99024', '#B91C1C', '#24553B'];

export function AnalyticsPage() {
  const [period, setPeriod] = React.useState<AnalyticsPeriod>('30d');
  const [roadmapId, setRoadmapId] = React.useState<string>('');
  const { data: roadmaps } = useRoadmaps();
  const { data: analytics, isLoading } = useAnalytics(period, roadmapId || null);

  if (isLoading || !analytics) {
    return <PageSkeleton />;
  }

  const totalQuestions = analytics.roadmapProgress.reduce((s, r) => s + r.totalQuestions, 0);
  const totalSolvedMemberships = analytics.roadmapProgress.reduce(
    (s, r) => s + r.solvedQuestions,
    0,
  );
  const overallProgress =
    totalQuestions > 0 ? Math.round((totalSolvedMemberships / totalQuestions) * 100) : 0;

  const ratingChartData = [
    { label: 'Good', count: analytics.ratingDistribution['3'] },
    { label: 'Hard', count: analytics.ratingDistribution['2'] },
    { label: 'Again', count: analytics.ratingDistribution['1'] },
    { label: 'Easy', count: analytics.ratingDistribution['4'] },
  ];
  const totalRatings = ratingChartData.reduce((s, r) => s + r.count, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytics"
        subtitle="Track your progress and revision performance"
        actions={
          <>
            <select
              aria-label="Period"
              value={period}
              onChange={(e) => setPeriod(e.target.value as AnalyticsPeriod)}
              className="h-9 rounded-sm border border-border bg-surface px-3 text-sm text-heading shadow-card focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
            >
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
              <option value="90d">Last 90 Days</option>
              <option value="all">All Time</option>
            </select>

            <select
              aria-label="Filter by roadmap"
              value={roadmapId}
              onChange={(e) => setRoadmapId(e.target.value)}
              className="h-9 rounded-sm border border-border bg-surface px-3 text-sm text-heading shadow-card focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
            >
              <option value="">All Roadmaps</option>
              {(roadmaps ?? []).map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </>
        }
      />

      {/* A. 4 Summary Metric Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Solved"
          value={analytics.uniqueSolved}
          icon={<CheckCircle2 className="h-5 w-5" strokeWidth={1.8} />}
          iconBgClass="bg-success-bg text-success-dark"
        />
        <MetricCard
          label="Total Questions"
          value={totalQuestions}
          icon={<BookOpen className="h-5 w-5" strokeWidth={1.8} />}
          iconBgClass="bg-bg-secondary text-heading"
        />
        <MetricCard
          label="Progress"
          value={`${overallProgress}%`}
          icon={<TrendingUp className="h-5 w-5" strokeWidth={1.8} />}
          iconBgClass="bg-success-bg text-success-dark"
        />
        <MetricCard
          label="Day Streak"
          value={analytics.currentStreak}
          icon={<Zap className="h-5 w-5" strokeWidth={1.8} />}
          iconBgClass="bg-primary-light text-primary-dark"
        />
      </div>

      {/* B & C. 2-Column Progress by Roadmap + Revision (FSRS) Donut */}
      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard title="Progress by Roadmap">
          <div className="space-y-4">
            {analytics.roadmapProgress.length === 0 ? (
              <p className="text-sm text-text-secondary">No active roadmaps.</p>
            ) : (
              analytics.roadmapProgress.map((rm) => {
                const pct =
                  rm.totalQuestions > 0
                    ? Math.round((rm.solvedQuestions / rm.totalQuestions) * 100)
                    : 0;
                return (
                  <div key={rm.roadmapId} className="grid grid-cols-12 items-center gap-3">
                    <span className="col-span-5 truncate text-sm font-medium text-heading">
                      {rm.name}
                    </span>
                    <div className="col-span-5">
                      <ProgressBar
                        value={rm.solvedQuestions}
                        max={rm.totalQuestions}
                        tone="success"
                        label={`${rm.name} progress`}
                      />
                    </div>
                    <span className="col-span-2 text-right text-xs font-semibold text-success-dark">
                      {pct}%
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </SectionCard>

        <SectionCard
          title="Revision (FSRS)"
          subtitle="Self-reported recall ratings (not an accuracy score)"
        >
          {totalRatings === 0 ? (
            <p className="py-10 text-center text-sm text-text-secondary">
              No review ratings recorded in this period.
            </p>
          ) : (
            <div className="flex flex-col items-center gap-6 sm:flex-row">
              <div className="relative h-44 w-44 shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={ratingChartData}
                      dataKey="count"
                      nameKey="label"
                      innerRadius={52}
                      outerRadius={76}
                      paddingAngle={2}
                    >
                      {ratingChartData.map((entry, idx) => (
                        <Cell key={entry.label} fill={RATING_COLORS[idx % RATING_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-2xl font-bold text-heading">{totalRatings}</span>
                  <span className="text-[11px] font-medium text-text-secondary">Total</span>
                </div>
              </div>

              <div className="w-full space-y-2.5">
                {ratingChartData.map((row, idx) => (
                  <div key={row.label} className="flex items-center gap-2.5 text-sm">
                    <span
                      className="h-3 w-3 shrink-0 rounded-full"
                      style={{ backgroundColor: RATING_COLORS[idx % RATING_COLORS.length] }}
                    />
                    <span className="font-medium text-heading">
                      {row.label} ({row.count})
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <details className="mt-4">
            <summary className="cursor-pointer text-xs font-medium text-primary-dark">
              View data table
            </summary>
            <table className="mt-2 w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border text-text-secondary">
                  <th className="py-1.5">Rating</th>
                  <th className="py-1.5">Count</th>
                </tr>
              </thead>
              <tbody>
                {ratingChartData.map((row) => (
                  <tr key={row.label} className="border-b border-border-light">
                    <td className="py-1.5">{row.label}</td>
                    <td className="py-1.5">{row.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </SectionCard>
      </div>

      {/* D. Weekly Activity */}
      <SectionCard title="Activity Overview" subtitle="Completed solves and reviews (last 7 days)">
        <div className="h-48 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={analytics.weeklyActivity}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E9E0D4" />
              <XAxis
                dataKey="date"
                tickFormatter={(v: string) => v.slice(5)}
                tick={{ fontSize: 11, fill: '#756B60' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fontSize: 11, fill: '#756B60' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip />
              <Bar dataKey="count" name="Reviews" fill="#D99024" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <details className="mt-3">
          <summary className="cursor-pointer text-xs font-medium text-primary-dark">
            View data table
          </summary>
          <table className="mt-2 w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border text-text-secondary">
                <th className="py-1.5">Local date</th>
                <th className="py-1.5">Completed events</th>
              </tr>
            </thead>
            <tbody>
              {analytics.weeklyActivity.map((row) => (
                <tr key={row.date} className="border-b border-border-light">
                  <td className="py-1.5">{row.date}</td>
                  <td className="py-1.5">{row.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </SectionCard>
    </div>
  );
}
