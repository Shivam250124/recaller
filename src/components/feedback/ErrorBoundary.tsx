import * as React from 'react';
import { Button } from '@/components/forms/Button';

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="mx-auto my-12 max-w-md rounded-lg border border-border bg-surface p-6 text-center"
        >
          <h2 className="text-lg font-semibold text-text">Something went wrong on our side.</h2>
          <p className="mt-2 text-sm text-text-muted">
            An unexpected error occurred while rendering this view.
          </p>
          <Button className="mt-4" onClick={() => window.location.reload()}>
            Reload
          </Button>
        </div>
      );
    }
    return this.props.children;
  }
}
