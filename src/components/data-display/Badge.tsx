import * as React from 'react';
import { cn } from '@/lib/utils';

export function Badge({
  children,
  variant = 'neutral',
  className,
}: {
  children: React.ReactNode;
  variant?: 'neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'info';
  className?: string;
}) {
  const styles = {
    neutral: 'border-border bg-surface-muted text-text-secondary',
    primary: 'border-primary-border bg-primary-light text-primary-dark',
    success: 'border-success-border bg-success-bg text-success-dark',
    warning: 'border-primary-border bg-primary-subtle text-primary-dark',
    danger: 'border-transparent bg-danger-bg text-danger',
    info: 'border-primary-border bg-primary-subtle text-primary-dark',
  }[variant];

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium',
        styles,
        className,
      )}
    >
      {children}
    </span>
  );
}
