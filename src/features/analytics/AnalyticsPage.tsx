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
import { BookOpen, CalendarDays, CheckCircle2, TrendingUp } from 'lucide-react';
import { PageHeader } from '@/components/data-display/PageHeader';
import { MetricCard } from '@/components/data-display/MetricCard';
import { SectionCard } from '@/components/data-display/SectionCard';
import { ProgressBar } from '@/components/data-display/ProgressBar';
import { PageSkeleton } from '@/components/feedback/Skeleton';
import { useRoadmaps } from '@/features/roadmaps/hooks';
import type { AnalyticsPeriod } from '@/types/domain';
import { useAnalytics } from './hooks';

const RATING_COLORS = ['#dc2626', '#d97706', '#5145e5', '#16a34a'];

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
    { label: 'Again', count: analytics.ratingDistribution['1'] },
    { label: 'Hard', count: analytics.ratingDistribution['2'] },
    { label: 'Good', count: analytics.ratingDistribution['3'] },
    { label: 'Easy', count: analytics.ratingDistribution['4'] },
  ];
  const totalRatings = ratingChartData.reduce((s, r) => s + r.count, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytics"
        subtitle="Track your revision consistency, ratings, and roadmap progress."
        actions={
          <>
            <select
              aria-label="Period"
              value={period}
              onChange={(e) => setPeriod(e.target.value as AnalyticsPeriod)}
              className="h-9 rounded-sm border border-border bg-surface px-3 text-sm text-heading shadow-card focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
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
              className="h-9 rounded-sm border border-border bg-surface px-3 text-sm text-heading shadow-card focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
            >
              <option value="">All roadmaps</option>
              {(roadmaps ?? []).map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </>
        }
      />

      {/* A. Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Questions Solved"
          value={analytics.uniqueSolved}
          subtext={`${analytics.reviewsCompleted} total attempts`}
          icon={<CheckCircle2 className="h-5 w-5" strokeWidth={1.8} />}
        />
        <MetricCard
          label="Total Questions"
          value={totalQuestions}
          subtext={`${analytics.dueNow} due now`}
          icon={<BookOpen className="h-5 w-5" strokeWidth={1.8} />}
        />
        <MetricCard
          label="Overall Progress"
          value={`${overallProgress}%`}
          subtext={`${totalSolvedMemberships} of ${totalQuestions} completed`}
          icon={<TrendingUp className="h-5 w-5" strokeWidth={1.8} />}
        />
        <MetricCard
          label="Day Streak"
          value={`${analytics.currentStreak}d`}
          subtext={`Longest: ${analytics.longestStreak}d`}
          icon={<CalendarDays className="h-5 w-5" strokeWidth={1.8} />}
        />
      </div>

      {/* B. Progress by Roadmap */}
      <SectionCard title="Progress by Roadmap" subtitle="Completion across your active roadmaps">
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
                <div key={rm.roadmapId}>
                  <div className="flex justify-between text-sm">
                    <span className="font-medium text-heading">{rm.name}</span>
                    <span className="text-xs font-medium text-text-secondary">
                      {rm.totalQuestions === 0 ? 'No questions yet' : `${pct}%`}
                    </span>
                  </div>
                  <ProgressBar
                    value={rm.solvedQuestions}
                    max={rm.totalQuestions}
                    label={`${rm.name} progress`}
                    className="mt-1.5"
                  />
                </div>
              );
            })
          )}
        </div>
      </SectionCard>

      {/* C & D. Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Revision Performance */}
        <SectionCard
          title="Revision Performance"
          subtitle="How often you rated each recall level (self-reported, not an accuracy score)"
        >
          {totalRatings === 0 ? (
            <p className="py-8 text-center text-sm text-text-secondary">
              No review ratings recorded in this period.
            </p>
          ) : (
            <div className="flex flex-col items-center gap-4 sm:flex-row">
              <div className="h-48 w-48 shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={ratingChartData}
                      dataKey="count"
                      nameKey="label"
                      innerRadius={48}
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
              </div>
              <div className="w-full space-y-2">
                {ratingChartData.map((row, idx) => (
                  <div key={row.label} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: RATING_COLORS[idx % RATING_COLORS.length] }}
                      />
                      <span className="font-medium text-heading">{row.label}</span>
                    </div>
                    <span className="text-text-secondary">{row.count}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <details className="mt-4">
            <summary className="cursor-pointer text-xs font-medium text-primary">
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

        {/* Weekly Activity */}
        <SectionCard
          title="Activity Overview"
          subtitle="Completed solves and reviews (last 7 days)"
        >
          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.weeklyActivity}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis
                  dataKey="date"
                  tickFormatter={(v: string) => v.slice(5)}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip />
                <Bar dataKey="count" name="Reviews" fill="#5145e5" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <details className="mt-4">
            <summary className="cursor-pointer text-xs font-medium text-primary">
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
    </div>
  );
}
