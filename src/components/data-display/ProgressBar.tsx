import { cn } from '@/lib/utils';

export function ProgressBar({
  value,
  max,
  label,
  tone = 'success',
  className,
}: {
  value: number;
  max: number;
  label?: string;
  tone?: 'success' | 'primary';
  className?: string;
}) {
  const pct = max > 0 ? Math.min(100, Math.max(0, Math.round((value / max) * 100))) : 0;

  return (
    <div
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label ?? 'Progress'}
      className={cn('h-2 w-full overflow-hidden rounded-full bg-border', className)}
    >
      <div
        className={cn(
          'h-full rounded-full transition-all duration-300',
          tone === 'primary' ? 'bg-primary' : 'bg-success',
        )}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
