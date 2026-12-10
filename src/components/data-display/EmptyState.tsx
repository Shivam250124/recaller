import * as React from 'react';
import { cn } from '@/lib/utils';

export function EmptyState({
  icon,
  title,
  description,
  action,
  tone = 'primary',
  className,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
  tone?: 'primary' | 'success';
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-lg border border-border-light bg-bg-secondary/50 px-6 py-8 text-center',
        className,
      )}
    >
      <div
        className={cn(
          'flex h-10 w-10 items-center justify-center rounded-full',
          tone === 'success' ? 'bg-success-bg text-success' : 'bg-primary-light text-primary-dark',
        )}
      >
        {icon}
      </div>
      <h3 className="mt-3 text-[15px] font-semibold text-heading">{title}</h3>
      <p className="mt-1 max-w-sm text-[13px] text-text-secondary">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
