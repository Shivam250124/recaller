import { Link } from 'react-router-dom';
import { Archive, Plus } from 'lucide-react';
import { Button } from '@/components/forms/Button';
import { Badge } from '@/components/data-display/Badge';
import { PageSkeleton } from '@/components/feedback/Skeleton';
import { useRoadmaps } from './hooks';

export function RoadmapListPage() {
  const { data: roadmaps, isLoading } = useRoadmaps();

  if (isLoading) {
    return <PageSkeleton />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text">Roadmaps</h1>
          <p className="mt-1 text-sm text-text-muted">Organize your DSA problem lists by topic.</p>
        </div>
        <Link to="/app/roadmaps/new">
          <Button>
            <Plus className="h-4 w-4" aria-hidden="true" />
            New roadmap
          </Button>
        </Link>
      </div>

      {!roadmaps || roadmaps.length === 0 ? (
        <div className="rounded-lg border border-border bg-surface p-8 text-center">
          <h2 className="text-lg font-semibold text-text">No roadmaps yet</h2>
          <p className="mt-2 text-sm text-text-muted">
            Create a blank roadmap or import a problem list from text or LeetCode URLs.
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <Link to="/app/roadmaps/new">
              <Button>Create or import roadmap</Button>
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {roadmaps.map((rm) => {
            const pct =
              rm.totalQuestions > 0
                ? Math.round((rm.solvedQuestions / rm.totalQuestions) * 100)
                : 0;
            return (
              <Link
                key={rm.id}
                to={`/app/roadmaps/${rm.id}`}
                className="block rounded-lg border border-border bg-surface p-5 transition-colors hover:border-primary/60"
              >
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-base font-semibold text-text">{rm.name}</h2>
                  {rm.is_archived && (
                    <Badge variant="neutral">
                      <Archive className="h-3 w-3" aria-hidden="true" />
                      Archived
                    </Badge>
                  )}
                </div>
                {rm.description && (
                  <p className="mt-1 line-clamp-2 text-sm text-text-muted">{rm.description}</p>
                )}
                <div className="mt-4">
                  <div className="flex justify-between text-xs text-text-muted">
                    <span>
                      {rm.totalQuestions === 0
                        ? 'No questions yet'
                        : `Solved ${rm.solvedQuestions} of ${rm.totalQuestions} questions`}
                    </span>
                    <span>{pct}%</span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-muted">
                    <div
                      className="h-full rounded-full bg-primary transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
