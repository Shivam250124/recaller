import * as React from 'react';
import { cn } from '@/lib/utils';

export function MetricCard({
  label,
  value,
  subtext,
  icon,
  href,
  className,
}: {
  label: string;
  value: string | number;
  subtext?: string;
  icon: React.ReactNode;
  href?: string;
  className?: string;
}) {
  const inner = (
    <div
      className={cn(
        'flex items-start justify-between gap-3 rounded-lg border border-border bg-surface p-5 shadow-card transition-shadow duration-150',
        href && 'hover:border-primary-border hover:shadow-hover',
        className,
      )}
    >
      <div className="min-w-0">
        <p className="text-[13px] font-medium text-text-secondary">{label}</p>
        <p className="mt-1.5 text-2xl font-bold tracking-tight text-heading">{value}</p>
        {subtext && <p className="mt-1 text-xs text-text-subtle">{subtext}</p>}
      </div>
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary-light text-primary">
        {icon}
      </div>
    </div>
  );

  return inner;
}
