import * as React from 'react';
import { cn } from '@/lib/utils';

export function Badge({
  children,
  variant = 'neutral',
  className,
}: {
  children: React.ReactNode;
  variant?: 'neutral' | 'primary' | 'success' | 'warning' | 'danger';
  className?: string;
}) {
  const styles = {
    neutral: 'border-border bg-surface-muted text-text',
    primary: 'border-transparent bg-primary/10 text-primary',
    success: 'border-transparent bg-success/15 text-success',
    warning: 'border-transparent bg-warning/15 text-warning',
    danger: 'border-transparent bg-danger/15 text-danger',
  }[variant];

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 text-xs font-medium',
        styles,
        className,
      )}
    >
      {children}
    </span>
  );
}
