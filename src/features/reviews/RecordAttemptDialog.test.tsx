import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RecordAttemptDialog } from './RecordAttemptDialog';

vi.mock('./hooks', () => ({
  useSubmitReview: () => ({
    isPending: false,
    mutateAsync: vi.fn().mockResolvedValue({
      success: true,
      reviewId: 'rev-1',
      progressId: 'prog-1',
      rating: 'Good',
      dueAt: new Date(Date.now() + 6 * 86400_000).toISOString(),
      scheduledDays: 6,
      cardState: 'Review',
      stateVersion: 1,
      replayed: false,
    }),
  }),
}));

describe('RecordAttemptDialog', () => {
  it('submits a rating and displays the confirmed next due date', async () => {
    const user = userEvent.setup();
    const qc = new QueryClient();

    render(
      <QueryClientProvider client={qc}>
        <RecordAttemptDialog
          target={{
            questionId: 'q-1',
            progressId: null,
            title: 'Two Sum',
            canonicalUrl: 'https://leetcode.com/problems/two-sum/',
            eventType: 'initial_solve',
            stateVersion: null,
          }}
          timezone="UTC"
          onClose={vi.fn()}
        />
      </QueryClientProvider>,
    );

    expect(screen.getByText('Two Sum')).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: /Good/i }));
    await user.click(screen.getByRole('button', { name: /Save attempt/i }));

    expect(await screen.findByText(/Attempt recorded \(Good\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Scheduled: next review in/i)).toBeInTheDocument();
  });
});
