import { Link } from 'react-router-dom';
import { Archive, Map, MoreHorizontal, Plus } from 'lucide-react';
import { Button } from '@/components/forms/Button';
import { Badge } from '@/components/data-display/Badge';
import { PageHeader } from '@/components/data-display/PageHeader';
import { ProgressBar } from '@/components/data-display/ProgressBar';
import { EmptyState } from '@/components/data-display/EmptyState';
import { PageSkeleton } from '@/components/feedback/Skeleton';
import { useRoadmaps } from './hooks';

export function RoadmapListPage() {
  const { data: roadmaps, isLoading } = useRoadmaps();

  if (isLoading) {
    return <PageSkeleton />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="DSA Roadmap"
        subtitle="Your structured learning path."
        actions={
          <Link to="/app/roadmaps/new">
            <Button>
              <Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              Create Roadmap
            </Button>
          </Link>
        }
      />

      {!roadmaps || roadmaps.length === 0 ? (
        <EmptyState
          icon={<Map className="h-5 w-5" strokeWidth={1.8} />}
          title="No roadmaps yet"
          description="Create a blank roadmap or import a problem list from text or LeetCode URLs."
          action={
            <Link to="/app/roadmaps/new">
              <Button>
                <Plus className="h-4 w-4" strokeWidth={2} />
                Create or import roadmap
              </Button>
            </Link>
          }
          className="py-12"
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {roadmaps.map((rm) => {
            const pct =
              rm.totalQuestions > 0
                ? Math.round((rm.solvedQuestions / rm.totalQuestions) * 100)
                : 0;
            const isComplete = rm.totalQuestions > 0 && rm.solvedQuestions === rm.totalQuestions;
            return (
              <div
                key={rm.id}
                className="flex flex-col justify-between rounded-lg border border-border bg-surface p-5 shadow-card transition-all duration-150 hover:border-primary-border hover:shadow-hover"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      to={`/app/roadmaps/${rm.id}`}
                      className="text-[16px] font-semibold text-heading hover:text-primary-dark"
                    >
                      {rm.name}
                    </Link>
                    <div className="flex items-center gap-1.5">
                      {rm.is_archived && (
                        <Badge variant="neutral">
                          <Archive className="h-3 w-3" strokeWidth={1.8} aria-hidden="true" />
                          Archived
                        </Badge>
                      )}
                      <Link
                        to={`/app/roadmaps/${rm.id}/edit`}
                        aria-label={`Edit ${rm.name}`}
                        className="rounded-sm p-1 text-text-secondary transition-colors hover:bg-surface-muted hover:text-heading"
                      >
                        <MoreHorizontal className="h-4 w-4" strokeWidth={1.8} />
                      </Link>
                    </div>
                  </div>
                  {rm.description && (
                    <p className="mt-1.5 line-clamp-2 text-[13px] text-text-secondary">
                      {rm.description}
                    </p>
                  )}
                </div>

                <div className="mt-5">
                  <div className="flex items-center justify-between text-xs text-text-secondary">
                    <span>
                      {rm.totalQuestions === 0
                        ? 'No questions yet'
                        : `${rm.solvedQuestions} of ${rm.totalQuestions} Questions`}
                    </span>
                    <span
                      className={
                        isComplete
                          ? 'font-semibold text-success-dark'
                          : 'font-semibold text-primary-dark'
                      }
                    >
                      {pct}% Complete
                    </span>
                  </div>
                  <ProgressBar
                    value={rm.solvedQuestions}
                    max={rm.totalQuestions}
                    tone={isComplete ? 'success' : 'primary'}
                    label={`${rm.name} progress`}
                    className="mt-2"
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
