import * as Dialog from '@radix-ui/react-dialog';
import { Award, CheckCircle2, X } from 'lucide-react';
import { Button } from '@/components/forms/Button';
import { cn } from '@/lib/utils';

export type CelebrationKind = 'bare_minimum' | 'full_goal';

interface CelebrationModalProps {
  kind: CelebrationKind | null;
  completedCount: number;
  onClose: () => void;
}

export function CelebrationModal({ kind, completedCount, onClose }: CelebrationModalProps) {
  const isFullGoal = kind === 'full_goal';

  return (
    <Dialog.Root open={Boolean(kind)} onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-heading/40 transition-opacity duration-200" />
        <Dialog.Content
          className={cn(
            'fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 rounded-lg border border-success-border bg-surface-elevated p-6 text-center shadow-hover transition-all duration-200',
            isFullGoal ? 'max-w-md sm:p-8' : 'max-w-sm',
          )}
        >
          <Dialog.Close asChild>
            <button
              type="button"
              aria-label="Close celebration"
              className="absolute right-4 top-4 rounded-sm p-1 text-text-secondary hover:bg-surface-muted hover:text-heading"
            >
              <X className="h-4 w-4" strokeWidth={1.8} />
            </button>
          </Dialog.Close>

          <div
            className={cn(
              'mx-auto flex items-center justify-center rounded-full border border-success-border bg-success-bg text-success',
              isFullGoal ? 'h-16 w-16' : 'h-12 w-12',
            )}
          >
            {isFullGoal ? (
              <Award className="h-8 w-8" strokeWidth={1.8} />
            ) : (
              <CheckCircle2 className="h-6 w-6" strokeWidth={2} />
            )}
          </div>

          <Dialog.Title
            className={cn('mt-4 font-bold text-heading', isFullGoal ? 'text-xl' : 'text-lg')}
          >
            {isFullGoal
              ? "Today's Goal Achieved!"
              : 'Well done! You completed your Bare Minimum goal.'}
          </Dialog.Title>

          <Dialog.Description className="mt-2 text-sm text-text-secondary">
            {isFullGoal
              ? 'You completed your planned revisions and new questions. Great work!'
              : 'Even on a busy day, you made progress. Keep the consistency going!'}
          </Dialog.Description>

          {isFullGoal && (
            <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-success-border bg-success-subtle px-3.5 py-1 text-xs font-semibold text-success-dark">
              <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2} />
              <span>
                {completedCount} {completedCount === 1 ? 'task' : 'tasks'} completed today
              </span>
            </div>
          )}

          <div className="mt-6">
            <Button variant="success" className="w-full" onClick={onClose}>
              Continue
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
