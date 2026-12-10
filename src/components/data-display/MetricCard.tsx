import * as React from 'react';
import { cn } from '@/lib/utils';

export function MetricCard({
  label,
  value,
  subtext,
  icon,
  iconBgClass = 'bg-primary-light text-primary-dark',
  className,
}: {
  label: string;
  value: string | number;
  subtext?: string;
  icon: React.ReactNode;
  iconBgClass?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex items-center gap-3.5 rounded-lg border border-border bg-surface px-4 py-4 shadow-card transition-shadow duration-150 hover:shadow-hover',
        className,
      )}
    >
      <div
        className={cn(
          'flex h-11 w-11 shrink-0 items-center justify-center rounded-full',
          iconBgClass,
        )}
      >
        {icon}
      </div>
      <div className="min-w-0">
        <p className="text-xl font-bold leading-tight tracking-tight text-heading">{value}</p>
        <p className="mt-0.5 text-xs font-medium text-text-secondary">{label}</p>
        {subtext && <p className="mt-0.5 truncate text-[11px] text-text-muted">{subtext}</p>}
      </div>
    </div>
  );
}
