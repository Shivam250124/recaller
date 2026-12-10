import * as React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';
import { Button } from '@/components/forms/Button';
import { Input } from '@/components/forms/Input';
import { Label } from '@/components/forms/Label';
import { Textarea } from '@/components/forms/Textarea';
import { Badge } from '@/components/data-display/Badge';
import { NotFoundPage } from '@/components/data-display/NotFoundPage';
import { PageSkeleton } from '@/components/feedback/Skeleton';
import { useToast } from '@/components/feedback/ToastProvider';
import { formatDueLabel, formatInUserTimezone } from '@/lib/datetime';
import { getUserErrorMessage } from '@/lib/errors';
import { ratingIntToLabel } from '@/features/reviews/ratingAdapter';
import {
  RecordAttemptDialog,
  type RecordAttemptTarget,
} from '@/features/reviews/RecordAttemptDialog';
import { useUserSettings } from '@/features/settings/hooks';
import {
  useQuestionDetail,
  useSaveQuestionNote,
  useToggleProgressStatus,
  useUpgradeQuestionUrl,
} from './hooks';

export function QuestionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data, isLoading } = useQuestionDetail(id);
  const { data: settings } = useUserSettings();
  const saveNote = useSaveQuestionNote(id ?? '');
  const toggleStatus = useToggleProgressStatus(id ?? '');
  const upgradeUrl = useUpgradeQuestionUrl();
  const { pushToast } = useToast();

  const [noteBody, setNoteBody] = React.useState('');
  const [urlInput, setUrlInput] = React.useState('');
  const [attemptTarget, setAttemptTarget] = React.useState<RecordAttemptTarget | null>(null);

  React.useEffect(() => {
    if (data) {
      setNoteBody(data.note);
    }
  }, [data]);

  if (isLoading) return <PageSkeleton />;
  if (!data) return <NotFoundPage />;

  const { question, progress, history } = data;
  const tz = settings?.timezone ?? 'UTC';
  const isPrivate = question.created_by !== null;

  const handleSaveNote = async () => {
    try {
      await saveNote.mutateAsync(noteBody);
      pushToast({ title: 'Note saved', variant: 'success' });
    } catch (err) {
      pushToast({ title: getUserErrorMessage(err), variant: 'danger' });
    }
  };

  const handleUpgradeUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const nextId = await upgradeUrl.mutateAsync({ questionId: question.id, url: urlInput });
      pushToast({ title: 'Question linked to LeetCode URL', variant: 'success' });
      if (nextId !== question.id) {
        navigate(`/app/questions/${nextId}`, { replace: true });
      }
    } catch (err) {
      pushToast({ title: getUserErrorMessage(err), variant: 'danger' });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-text">
              {question.external_id ? `${question.external_id}. ` : ''}
              {question.title}
            </h1>
            {isPrivate && <Badge variant="warning">unverified</Badge>}
            {progress?.status === 'suspended' && <Badge variant="neutral">Suspended</Badge>}
          </div>
          {question.canonical_url && (
            <a
              href={question.canonical_url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-primary-dark hover:underline"
            >
              Open on LeetCode
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>
          )}
        </div>

        <div className="flex gap-2">
          {progress && (
            <Button
              variant="secondary"
              onClick={() =>
                toggleStatus.mutate({
                  progressId: progress.id,
                  status: progress.status === 'active' ? 'suspended' : 'active',
                })
              }
            >
              {progress.status === 'active' ? 'Suspend reviews' : 'Resume reviews'}
            </Button>
          )}
          <Button
            onClick={() =>
              setAttemptTarget({
                questionId: question.id,
                progressId: progress?.id ?? null,
                title: question.title,
                canonicalUrl: question.canonical_url,
                eventType: progress?.first_solved_at ? 'review' : 'initial_solve',
                stateVersion: progress?.state_version ?? null,
              })
            }
          >
            Record attempt
          </Button>
        </div>
      </div>

      {isPrivate && (
        <form
          onSubmit={handleUpgradeUrl}
          className="flex flex-wrap items-end gap-3 rounded-lg border border-warning/40 bg-warning/5 p-4"
        >
          <div className="min-w-[240px] flex-1">
            <Label htmlFor="upgrade-url">Link a LeetCode URL to verify this question</Label>
            <Input
              id="upgrade-url"
              placeholder="https://leetcode.com/problems/two-sum/"
              className="mt-1"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
            />
          </div>
          <Button type="submit" variant="secondary" disabled={upgradeUrl.isPending}>
            Link URL
          </Button>
        </form>
      )}

      {/* Progress summary */}
      <section className="grid gap-4 sm:grid-cols-4">
        <div className="rounded-lg border border-border bg-surface p-4">
          <p className="text-xs text-text-muted">Status</p>
          <p className="mt-1 text-lg font-semibold text-text">
            {progress ? (progress.card_state ?? 'New') : 'Unsolved'}
          </p>
        </div>
        <div className="rounded-lg border border-border bg-surface p-4">
          <p className="text-xs text-text-muted">Next due</p>
          <p className="mt-1 text-sm font-semibold text-text">
            {progress?.due_at ? formatDueLabel(progress.due_at, tz) : 'Not scheduled'}
          </p>
        </div>
        <div className="rounded-lg border border-border bg-surface p-4">
          <p className="text-xs text-text-muted">Repetitions</p>
          <p className="mt-1 text-lg font-semibold text-text">{progress?.reps ?? 0}</p>
        </div>
        <div className="rounded-lg border border-border bg-surface p-4">
          <p className="text-xs text-text-muted">Lapses</p>
          <p className="mt-1 text-lg font-semibold text-text">{progress?.lapses ?? 0}</p>
        </div>
      </section>

      {/* Notes */}
      <section className="rounded-lg border border-border bg-surface p-5">
        <div className="flex items-center justify-between">
          <Label htmlFor="q-notes">Personal notes</Label>
          <span className="text-xs text-text-muted">{noteBody.length} / 20,000</span>
        </div>
        <Textarea
          id="q-notes"
          rows={5}
          maxLength={20000}
          className="mt-2"
          value={noteBody}
          onChange={(e) => setNoteBody(e.target.value)}
          placeholder="Key invariants, edge cases, complexity notes..."
        />
        <Button className="mt-3" onClick={handleSaveNote} disabled={saveNote.isPending}>
          {saveNote.isPending ? 'Saving...' : 'Save note'}
        </Button>
      </section>

      {/* Review history */}
      <section className="rounded-lg border border-border bg-surface p-5">
        <h2 className="text-base font-semibold text-text">Review history</h2>
        {history.length === 0 ? (
          <p className="mt-2 text-sm text-text-muted">No attempts recorded yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-border">
            {history.map((h) => (
              <li key={h.id} className="py-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge variant={h.rating >= 3 ? 'success' : 'warning'}>
                      {ratingIntToLabel(h.rating)}
                    </Badge>
                    <span className="text-xs text-text-muted">
                      {h.event_type === 'initial_solve' ? 'Initial solve' : 'Review'}
                    </span>
                    {h.used_hint && <Badge variant="neutral">Hint</Badge>}
                    {h.viewed_solution && <Badge variant="neutral">Solution</Badge>}
                  </div>
                  <span className="text-xs text-text-muted">
                    {formatInUserTimezone(h.reviewed_at, tz)}
                  </span>
                </div>
                {h.notes && <p className="mt-1.5 text-text-muted">{h.notes}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>

      <RecordAttemptDialog
        target={attemptTarget}
        timezone={tz}
        onClose={() => setAttemptTarget(null)}
      />
    </div>
  );
}
