import { describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { ToastProvider } from '@/components/feedback/ToastProvider';
import type { DailyQueuePayload } from '@/types/domain';
import { TodayPage } from './TodayPage';

const sampleQueue: DailyQueuePayload = {
  localDate: '2026-12-30',
  timezone: 'UTC',
  workloadMode: 'standard',
  maxNewPerDay: 5,
  maxReviewsPerDay: 50,
  dueCount: 2,
  overdueCount: 2,
  newDoneToday: 0,
  reviewsDoneToday: 0,
  dueItems: [
    {
      progressId: 'p-1',
      questionId: 'q-ins',
      title: '43. Insertion Sort',
      canonicalUrl: null,
      externalId: '43',
      slug: null,
      dueAt: '2026-12-28T10:00:00Z',
      firstSolvedAt: '2026-12-25T10:00:00Z',
      reps: 1,
      lapses: 0,
      cardState: 'Review',
      stateVersion: 1,
      isOverdue: true,
      roadmaps: [
        {
          membershipId: 'm-ins',
          roadmapId: 'rm-1',
          roadmapName: 'NAMASTE DSA',
          topicId: 't-6',
          topicName: 'CHECKPOINT 6: SEARCHING & SORTING',
          customTitle: null,
          customUrl: 'https://www.geeksforgeeks.org/problems/insertion-sort/1',
          tags: ['Sorting'],
          roadmapNumber: 41,
        },
      ],
    },
    {
      progressId: 'p-2',
      questionId: 'q-orphan',
      title: '47. Insertion',
      canonicalUrl: null,
      externalId: '47',
      slug: null,
      dueAt: '2026-12-28T10:00:00Z',
      firstSolvedAt: '2026-12-25T10:00:00Z',
      reps: 1,
      lapses: 0,
      cardState: 'Review',
      stateVersion: 1,
      isOverdue: true,
      roadmaps: [],
    },
  ],
  newItems: [
    {
      questionId: 'q-merge',
      title: '44. Merge Sort',
      canonicalUrl: null,
      externalId: '44',
      slug: null,
      roadmaps: [
        {
          membershipId: 'm-merge',
          roadmapId: 'rm-1',
          roadmapName: 'NAMASTE DSA',
          topicId: 't-6',
          topicName: 'CHECKPOINT 6: SEARCHING & SORTING',
          customTitle: null,
          customUrl: 'https://www.geeksforgeeks.org/problems/merge-sort/1',
          tags: [],
          roadmapNumber: 42,
        },
      ],
    },
    {
      questionId: 'q-cycle',
      title: '51. Cycle Detection —',
      canonicalUrl: 'https://leetcode.com/problems/linked-list-cycle/',
      externalId: '51',
      slug: 'linked-list-cycle',
      roadmaps: [
        {
          membershipId: 'm-cycle',
          roadmapId: 'rm-1',
          roadmapName: 'NAMASTE DSA',
          topicId: 't-7',
          topicName: 'CHECKPOINT 7: LINKED LIST',
          customTitle: 'Linked List Cycle - Hash Table',
          customUrl: null,
          tags: ['Hash Table'],
          roadmapNumber: 49,
        },
      ],
    },
  ],
  completedToday: [
    {
      reviewId: 'r-1',
      questionId: 'q-sel',
      title: '42. Selection Sort',
      rating: 3,
      eventType: 'review',
      reviewedAt: '2026-12-30T07:00:00Z',
      dueAtAfter: '2027-01-02T07:00:00Z',
      roadmaps: [
        {
          membershipId: 'm-sel',
          roadmapId: 'rm-1',
          roadmapName: 'NAMASTE DSA',
          topicId: 't-6',
          topicName: 'CHECKPOINT 6: SEARCHING & SORTING',
          customTitle: null,
          customUrl: null,
          tags: [],
          roadmapNumber: 40,
        },
      ],
    },
  ],
};

vi.mock('./hooks', () => ({
  useDailyQueue: () => ({ data: sampleQueue, isLoading: false }),
}));

vi.mock('@/features/auth/useSession', () => ({
  useSession: () => ({ user: { id: 'u-1', email: 'test@example.com' } }),
}));

vi.mock('@/features/settings/hooks', () => ({
  useSaveDefaultWorkloadMode: () => ({ isPending: false, mutateAsync: vi.fn() }),
}));

function renderToday() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ToastProvider>
        <MemoryRouter>
          <TodayPage />
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  );
}

describe('TodayPage roadmap consistency', () => {
  it('displays roadmap-specific titles, sequential numbers, GFG/LC links, and no invented number when unmapped', async () => {
    const user = userEvent.setup();
    renderToday();

    // Due for Revision (active by default)
    expect(screen.getByText('41. Insertion Sort')).toBeInTheDocument();
    expect(screen.queryByText('43. Insertion Sort')).not.toBeInTheDocument();
    expect(screen.getByText('Sorting')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /Open Insertion Sort on GeeksforGeeks/i }),
    ).toHaveAttribute('href', 'https://www.geeksforgeeks.org/problems/insertion-sort/1');

    // Orphan question without roadmap entry shows clean title without invented number
    expect(screen.getByText('Insertion')).toBeInTheDocument();
    expect(screen.queryByText('47. Insertion')).not.toBeInTheDocument();

    // Completed Today uses roadmap number
    expect(screen.getByText('40. Selection Sort')).toBeInTheDocument();

    // Switch to New Questions bucket
    const startButtons = screen.getAllByRole('button', { name: /Start/i });
    await user.click(startButtons[1]!);

    expect(screen.getByText('42. Merge Sort')).toBeInTheDocument();
    expect(screen.queryByText('44. Merge Sort')).not.toBeInTheDocument();
    expect(screen.getByText('49. Linked List Cycle - Hash Table')).toBeInTheDocument();
    expect(screen.queryByText(/51\. Cycle Detection/)).not.toBeInTheDocument();

    // Switch to Bare Minimum bucket
    await user.click(startButtons[2]!);
    expect(screen.getByText('41. Insertion Sort')).toBeInTheDocument();
    expect(screen.getByText('42. Merge Sort')).toBeInTheDocument();
  });
});
