import * as React from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowDown, ArrowUp, CheckCircle2, ExternalLink, Plus, Trash2 } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/forms/Button';
import { Input } from '@/components/forms/Input';
import { Label } from '@/components/forms/Label';
import { Badge } from '@/components/data-display/Badge';
import { NotFoundPage } from '@/components/data-display/NotFoundPage';
import { PageSkeleton } from '@/components/feedback/Skeleton';
import { useToast } from '@/components/feedback/ToastProvider';
import { getUserErrorMessage } from '@/lib/errors';
import {
  RecordAttemptDialog,
  type RecordAttemptTarget,
} from '@/features/reviews/RecordAttemptDialog';
import { useUserSettings } from '@/features/settings/hooks';
import { useRoadmapDetail, useTopicMutations } from './hooks';
import { addQuestionFormSchema, topicFormSchema } from './schemas';

type TopicFormValues = z.infer<typeof topicFormSchema>;
type AddQuestionValues = z.infer<typeof addQuestionFormSchema>;

export function RoadmapDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data: detail, isLoading } = useRoadmapDetail(id);
  const { data: settings } = useUserSettings();
  const mutations = useTopicMutations(id ?? '');
  const { pushToast } = useToast();

  const [addingToTopic, setAddingToTopic] = React.useState<string | null>(null);
  const [attemptTarget, setAttemptTarget] = React.useState<RecordAttemptTarget | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = React.useState('');

  const topicForm = useForm<TopicFormValues>({
    resolver: zodResolver(topicFormSchema),
    defaultValues: { name: '' },
  });

  const questionForm = useForm<AddQuestionValues>({
    resolver: zodResolver(addQuestionFormSchema),
    defaultValues: { title: '', url: '', externalId: '' },
  });

  if (isLoading) {
    return <PageSkeleton />;
  }

  if (!detail) {
    return <NotFoundPage />;
  }

  const { roadmap, topics } = detail;
  const totalQ = topics.reduce((sum, t) => sum + t.questions.length, 0);
  const solvedQ = topics.reduce(
    (sum, t) => sum + t.questions.filter((q) => q.progress?.firstSolvedAt !== null).length,
    0,
  );
  const pct = totalQ > 0 ? Math.round((solvedQ / totalQ) * 100) : 0;

  const handleAddTopic = async (values: TopicFormValues) => {
    try {
      await mutations.create.mutateAsync({ name: values.name, position: topics.length });
      topicForm.reset();
      pushToast({ title: 'Topic added', variant: 'success' });
    } catch (err) {
      pushToast({ title: getUserErrorMessage(err), variant: 'danger' });
    }
  };

  const moveTopic = async (index: number, delta: -1 | 1) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= topics.length) return;
    const ids = topics.map((t) => t.id);
    const current = ids[index]!;
    const swap = ids[nextIdx]!;
    ids[index] = swap;
    ids[nextIdx] = current;
    try {
      await mutations.reorder.mutateAsync(ids);
      setLiveAnnouncement(`Moved topic ${topics[index]?.name} to position ${nextIdx + 1}`);
    } catch (err) {
      pushToast({ title: getUserErrorMessage(err), variant: 'danger' });
    }
  };

  const handleAddQuestion = async (values: AddQuestionValues) => {
    if (!addingToTopic) return;
    try {
      await mutations.addQuestion.mutateAsync({
        topicId: addingToTopic,
        title: values.title,
        url: values.url,
        externalId: values.externalId ?? undefined,
      });
      questionForm.reset();
      setAddingToTopic(null);
      pushToast({ title: 'Question added', variant: 'success' });
    } catch (err) {
      pushToast({ title: getUserErrorMessage(err), variant: 'danger' });
    }
  };

  const moveQuestion = async (topicId: string, qIds: string[], index: number, delta: -1 | 1) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= qIds.length) return;
    const next = [...qIds];
    const curr = next[index]!;
    next[index] = next[nextIdx]!;
    next[nextIdx] = curr;
    try {
      await mutations.reorderQuestions.mutateAsync({ topicId, questionIds: next });
      setLiveAnnouncement(`Reordered question to position ${nextIdx + 1}`);
    } catch (err) {
      pushToast({ title: getUserErrorMessage(err), variant: 'danger' });
    }
  };

  return (
    <div className="space-y-6">
      <div aria-live="polite" className="sr-only">
        {liveAnnouncement}
      </div>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-text">{roadmap.name}</h1>
            {roadmap.is_archived && <Badge>Archived</Badge>}
          </div>
          {roadmap.description && (
            <p className="mt-1 text-sm text-text-muted">{roadmap.description}</p>
          )}
          <p className="mt-2 text-xs text-text-muted">
            {totalQ === 0
              ? 'No questions yet'
              : `Solved ${solvedQ} of ${totalQ} questions in this roadmap (${pct}%)`}
          </p>
        </div>
        <Link to={`/app/roadmaps/${roadmap.id}/edit`}>
          <Button variant="secondary">Edit roadmap</Button>
        </Link>
      </div>

      {/* Add Topic Form */}
      <form
        onSubmit={topicForm.handleSubmit(handleAddTopic)}
        className="flex flex-wrap items-end gap-3 rounded-lg border border-border bg-surface p-4"
      >
        <div className="min-w-[200px] flex-1">
          <Label htmlFor="new-topic-name">Add topic</Label>
          <Input
            id="new-topic-name"
            placeholder="e.g. Sliding Window"
            className="mt-1"
            {...topicForm.register('name')}
          />
          {topicForm.formState.errors.name && (
            <p className="mt-1 text-xs text-danger">{topicForm.formState.errors.name.message}</p>
          )}
        </div>
        <Button type="submit" disabled={mutations.create.isPending}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add topic
        </Button>
      </form>

      {/* Topics List */}
      <div className="space-y-4">
        {topics.map((topic, tIdx) => {
          const topicSolved = topic.questions.filter(
            (q) => q.progress?.firstSolvedAt !== null,
          ).length;
          const qIds = topic.questions.map((q) => q.questionId);

          return (
            <section
              key={topic.id}
              className="rounded-lg border border-border bg-surface p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                <div>
                  <h2 className="text-base font-semibold text-text">{topic.name}</h2>
                  <p className="text-xs text-text-muted">
                    {topic.questions.length === 0
                      ? 'No questions yet'
                      : `Solved ${topicSolved} of ${topic.questions.length}`}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Move topic ${topic.name} up`}
                    disabled={tIdx === 0 || mutations.reorder.isPending}
                    onClick={() => moveTopic(tIdx, -1)}
                  >
                    <ArrowUp className="h-4 w-4" />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Move topic ${topic.name} down`}
                    disabled={tIdx === topics.length - 1 || mutations.reorder.isPending}
                    onClick={() => moveTopic(tIdx, 1)}
                  >
                    <ArrowDown className="h-4 w-4" />
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setAddingToTopic(addingToTopic === topic.id ? null : topic.id)}
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Question
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Delete topic ${topic.name}`}
                    onClick={() => mutations.remove.mutate(topic.id)}
                  >
                    <Trash2 className="h-4 w-4 text-danger" />
                  </Button>
                </div>
              </div>

              {addingToTopic === topic.id && (
                <form
                  onSubmit={questionForm.handleSubmit(handleAddQuestion)}
                  className="mt-3 grid gap-3 rounded-md border border-border bg-surface-muted p-3 sm:grid-cols-3"
                >
                  <div>
                    <Label htmlFor={`q-title-${topic.id}`}>Title</Label>
                    <Input
                      id={`q-title-${topic.id}`}
                      placeholder="Two Sum"
                      className="mt-1"
                      {...questionForm.register('title')}
                    />
                    {questionForm.formState.errors.title && (
                      <p className="mt-1 text-xs text-danger">
                        {questionForm.formState.errors.title.message}
                      </p>
                    )}
                  </div>
                  <div>
                    <Label htmlFor={`q-url-${topic.id}`}>LeetCode URL (optional)</Label>
                    <Input
                      id={`q-url-${topic.id}`}
                      placeholder="https://leetcode.com/problems/two-sum/"
                      className="mt-1"
                      {...questionForm.register('url')}
                    />
                    {questionForm.formState.errors.url && (
                      <p className="mt-1 text-xs text-danger">
                        {questionForm.formState.errors.url.message}
                      </p>
                    )}
                  </div>
                  <div className="flex items-end gap-2">
                    <Button type="submit" disabled={mutations.addQuestion.isPending}>
                      Add
                    </Button>
                    <Button variant="ghost" onClick={() => setAddingToTopic(null)}>
                      Cancel
                    </Button>
                  </div>
                </form>
              )}

              <ul className="mt-3 divide-y divide-border">
                {topic.questions.map((q, qIdx) => (
                  <li
                    key={q.membershipId}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      {q.progress?.firstSolvedAt ? (
                        <CheckCircle2
                          className="h-4 w-4 shrink-0 text-success"
                          aria-label="Solved"
                        />
                      ) : (
                        <span
                          className="h-4 w-4 shrink-0 rounded-full border border-border"
                          aria-label="Unsolved"
                        />
                      )}
                      <Link
                        to={`/app/questions/${q.questionId}`}
                        className="truncate text-sm font-medium text-text hover:text-primary hover:underline"
                      >
                        {q.externalId ? `${q.externalId}. ` : ''}
                        {q.title}
                      </Link>
                      {q.isPrivate && (
                        <Badge variant="warning" className="text-[11px]">
                          unverified
                        </Badge>
                      )}
                      {q.canonicalUrl && (
                        <a
                          href={q.canonicalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Open ${q.title} on LeetCode`}
                          className="text-text-muted hover:text-primary"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Move ${q.title} up`}
                        disabled={qIdx === 0 || mutations.reorderQuestions.isPending}
                        onClick={() => moveQuestion(topic.id, qIds, qIdx, -1)}
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Move ${q.title} down`}
                        disabled={
                          qIdx === topic.questions.length - 1 ||
                          mutations.reorderQuestions.isPending
                        }
                        onClick={() => moveQuestion(topic.id, qIds, qIdx, 1)}
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          setAttemptTarget({
                            questionId: q.questionId,
                            progressId: q.progress?.id ?? null,
                            title: q.title,
                            canonicalUrl: q.canonicalUrl,
                            eventType: q.progress?.firstSolvedAt ? 'review' : 'initial_solve',
                            stateVersion: q.progress?.stateVersion ?? null,
                          })
                        }
                      >
                        Record attempt
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Remove ${q.title} from roadmap`}
                        onClick={() => mutations.removeQuestion.mutate(q.membershipId)}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-danger" />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>

      <RecordAttemptDialog
        target={attemptTarget}
        timezone={settings?.timezone ?? 'UTC'}
        onClose={() => setAttemptTarget(null)}
      />
    </div>
  );
}
