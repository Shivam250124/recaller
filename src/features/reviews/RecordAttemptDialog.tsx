import * as React from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { ExternalLink, X } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { submitReviewFormSchema } from '@/lib/validation';
import { formatDueLabel } from '@/lib/datetime';
import { AppError, getUserErrorMessage } from '@/lib/errors';
import { Button } from '@/components/forms/Button';
import { Input } from '@/components/forms/Input';
import { Label } from '@/components/forms/Label';
import { Textarea } from '@/components/forms/Textarea';
import { RatingButtons } from './RatingButtons';
import { useSubmitReview } from './hooks';
import type { RatingLabel, SubmitReviewResponse } from '@/types/domain';

type FormValues = z.infer<typeof submitReviewFormSchema>;

export interface RecordAttemptTarget {
  questionId: string;
  progressId: string | null;
  title: string;
  canonicalUrl: string | null;
  eventType: 'initial_solve' | 'review';
  stateVersion?: number | null;
}

interface RecordAttemptDialogProps {
  target: RecordAttemptTarget | null;
  timezone: string;
  onClose: () => void;
}

export function RecordAttemptDialog({ target, timezone, onClose }: RecordAttemptDialogProps) {
  const submitMutation = useSubmitReview();
  const [idempotencyKey, setIdempotencyKey] = React.useState<string>('');
  const [confirmedResult, setConfirmedResult] = React.useState<SubmitReviewResponse | null>(null);
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [retryCountdown, setRetryCountdown] = React.useState<number>(0);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(submitReviewFormSchema),
    defaultValues: {
      rating: 'Good',
      elapsedMinutes: '',
      usedHint: false,
      viewedSolution: false,
      notes: '',
    },
  });

  React.useEffect(() => {
    if (target) {
      // Generated once when dialog opens and reused for every retry of this attempt
      setIdempotencyKey(crypto.randomUUID());
      setConfirmedResult(null);
      setSubmitError(null);
      setRetryCountdown(0);
      reset({
        rating: 'Good',
        elapsedMinutes: '',
        usedHint: false,
        viewedSolution: false,
        notes: '',
      });
    }
  }, [target, reset]);

  React.useEffect(() => {
    if (retryCountdown <= 0) return;
    const id = window.setInterval(() => {
      setRetryCountdown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [retryCountdown]);

  const selectedRating = watch('rating');

  const onSubmit = async (values: FormValues) => {
    if (!target) return;
    setSubmitError(null);

    const elapsedSeconds =
      values.elapsedMinutes !== '' && values.elapsedMinutes !== undefined
        ? Math.round(Number(values.elapsedMinutes) * 60)
        : null;

    try {
      const res = await submitMutation.mutateAsync({
        questionId: target.questionId,
        progressId: target.progressId,
        eventType: target.eventType,
        rating: values.rating,
        elapsedSeconds,
        usedHint: values.usedHint,
        viewedSolution: values.viewedSolution,
        notes: values.notes?.trim() || null,
        idempotencyKey,
        expectedStateVersion: target.stateVersion ?? null,
      });
      setConfirmedResult(res);
    } catch (err) {
      if (err instanceof AppError && err.code === 'RATE_LIMITED' && err.retryAfterSeconds) {
        setRetryCountdown(err.retryAfterSeconds);
      }
      setSubmitError(getUserErrorMessage(err));
    }
  };

  return (
    <Dialog.Root open={Boolean(target)} onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-heading/40" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[90vh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-lg border border-border bg-surface-elevated p-6 shadow-hover">
          <div className="flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="text-lg font-semibold text-text">
                Record attempt
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-sm text-text-muted">
                {target?.title}
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Close dialog"
                className="rounded p-1 text-text-muted hover:bg-surface-muted hover:text-text"
              >
                <X className="h-5 w-5" />
              </button>
            </Dialog.Close>
          </div>

          {target?.canonicalUrl && (
            <a
              href={target.canonicalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-primary-dark hover:underline"
            >
              Open problem on LeetCode
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          )}

          {confirmedResult ? (
            <div className="mt-6 space-y-4">
              <div
                role="status"
                className="rounded-md border border-success/40 bg-success/10 p-4 text-sm text-text"
              >
                <p className="font-semibold text-success">
                  Attempt recorded ({confirmedResult.rating})
                </p>
                <p className="mt-1">Scheduled: {formatDueLabel(confirmedResult.dueAt, timezone)}</p>
                {confirmedResult.replayed && (
                  <p className="mt-1 text-xs text-text-muted">
                    This submission was already recorded (idempotent replay).
                  </p>
                )}
              </div>
              <Button className="w-full" onClick={onClose}>
                Done
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4" noValidate>
              {submitError && (
                <div
                  role="alert"
                  className="rounded-md border border-danger/40 bg-danger/10 p-3 text-sm text-danger"
                >
                  {submitError}
                </div>
              )}

              <div>
                <Label className="mb-2">How well did you recall the solution?</Label>
                <RatingButtons
                  value={selectedRating}
                  onChange={(r: RatingLabel) => setValue('rating', r, { shouldValidate: true })}
                  disabled={submitMutation.isPending}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="attempt-elapsed">Elapsed time (minutes, optional)</Label>
                  <Input
                    id="attempt-elapsed"
                    type="number"
                    min={0}
                    max={600}
                    className="mt-1"
                    disabled={submitMutation.isPending}
                    {...register('elapsedMinutes')}
                  />
                  {errors.elapsedMinutes && (
                    <p className="mt-1 text-xs text-danger">{errors.elapsedMinutes.message}</p>
                  )}
                </div>

                <div className="flex flex-col justify-end gap-2 pb-1">
                  <label className="flex items-center gap-2 text-sm text-text">
                    <input
                      type="checkbox"
                      disabled={submitMutation.isPending}
                      {...register('usedHint')}
                    />
                    Used a hint
                  </label>
                  <label className="flex items-center gap-2 text-sm text-text">
                    <input
                      type="checkbox"
                      disabled={submitMutation.isPending}
                      {...register('viewedSolution')}
                    />
                    Viewed the solution
                  </label>
                </div>
              </div>

              <div>
                <Label htmlFor="attempt-notes">Notes (optional, max 2000 chars)</Label>
                <Textarea
                  id="attempt-notes"
                  className="mt-1"
                  maxLength={2000}
                  disabled={submitMutation.isPending}
                  {...register('notes')}
                />
                {errors.notes && <p className="mt-1 text-xs text-danger">{errors.notes.message}</p>}
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <Button variant="secondary" onClick={onClose} disabled={submitMutation.isPending}>
                  Cancel
                </Button>
                <Button type="submit" disabled={submitMutation.isPending || retryCountdown > 0}>
                  {submitMutation.isPending
                    ? 'Recording...'
                    : retryCountdown > 0
                      ? `Retry in ${retryCountdown}s`
                      : submitError
                        ? 'Retry'
                        : 'Save attempt'}
                </Button>
              </div>
            </form>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
