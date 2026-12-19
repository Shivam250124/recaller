import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ToastProvider } from '@/components/feedback/ToastProvider';
import { RoadmapDetailPage } from './RoadmapDetailPage';

const mockAddQuestion = vi.fn();
const mockReorderQuestions = vi.fn();
const mockPushToast = vi.fn();

const sampleDetail = {
  roadmap: {
    id: 'rm-1',
    name: 'Namaste DSA',
    description: 'Core DSA',
  },
  topics: [
    {
      id: 'topic-1',
      name: 'Strings',
      position: 0,
      questions: [
        {
          membershipId: 'm-1',
          questionId: 'q-1',
          title: 'Length of Last Word',
          externalId: null,
          canonicalUrl: 'https://leetcode.com/problems/length-of-last-word/',
          isPrivate: false,
          progress: null,
        },
        {
          membershipId: 'm-2',
          questionId: 'q-2',
          title: 'Balanced Strings',
          externalId: '62',
          canonicalUrl: 'https://leetcode.com/problems/split-a-string-in-balanced-strings/',
          isPrivate: false,
          progress: null,
        },
      ],
    },
  ],
};

vi.mock('./hooks', () => ({
  useRoadmapDetail: () => ({ data: sampleDetail, isLoading: false }),
  useTopicMutations: () => ({
    create: { isPending: false, mutateAsync: vi.fn() },
    remove: { isPending: false, mutate: vi.fn() },
    reorder: { isPending: false, mutateAsync: vi.fn() },
    addQuestion: { isPending: false, mutateAsync: mockAddQuestion },
    removeQuestion: { isPending: false, mutate: vi.fn() },
    reorderQuestions: { isPending: false, mutateAsync: mockReorderQuestions },
  }),
}));

vi.mock('@/features/settings/hooks', () => ({
  useUserSettings: () => ({ data: { timezone: 'UTC' } }),
}));

vi.mock('@/components/feedback/ToastProvider', async () => {
  const actual = await vi.importActual<typeof import('@/components/feedback/ToastProvider')>(
    '@/components/feedback/ToastProvider',
  );
  return {
    ...actual,
    useToast: () => ({ pushToast: mockPushToast }),
  };
});

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ToastProvider>
        <MemoryRouter initialEntries={['/app/roadmaps/rm-1']}>
          <Routes>
            <Route path="/app/roadmaps/:id" element={<RoadmapDetailPage />} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  );
}

describe('RoadmapDetailPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAddQuestion.mockResolvedValue('m-new');
    mockReorderQuestions.mockResolvedValue(undefined);
  });

  it('inserts a question without URL between two existing questions', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole('button', { name: /Edit mode/i }));
    await user.click(screen.getByRole('button', { name: /01\. Strings/i }));

    const insertButtons = screen.getAllByRole('button', { name: /Add question here/i });
    expect(insertButtons).toHaveLength(3); // beginning, between q1 & q2, end

    // Click the slot between q-1 and q-2 (index 1)
    await user.click(insertButtons[1]!);

    await user.type(screen.getByLabelText('Title'), 'Valid Anagram');
    const form = screen.getByLabelText('Title').closest('form')!;
    await user.click(within(form).getByRole('button', { name: /^Add$/i }));

    await waitFor(() => {
      expect(mockAddQuestion).toHaveBeenCalledWith({
        topicId: 'topic-1',
        title: 'Valid Anagram',
        url: '',
        externalId: '',
        insertAtIndex: 1,
        existingQuestionIds: ['q-1', 'q-2'],
      });
    });
  });

  it('adds a question with a valid LeetCode URL and supports canceling', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole('button', { name: /Edit mode/i }));
    await user.click(screen.getByRole('button', { name: /01\. Strings/i }));

    const insertButtons = screen.getAllByRole('button', { name: /Add question here/i });
    await user.click(insertButtons[0]!);
    await user.click(screen.getByRole('button', { name: /Cancel/i }));
    expect(screen.queryByLabelText('Title')).not.toBeInTheDocument();
    expect(mockAddQuestion).not.toHaveBeenCalled();

    await user.click(screen.getAllByRole('button', { name: /Add question here/i })[0]!);
    await user.type(screen.getByLabelText('Title'), 'Two Sum');
    await user.type(
      screen.getByLabelText('LeetCode URL (optional)'),
      'https://leetcode.com/problems/two-sum/',
    );
    const form = screen.getByLabelText('Title').closest('form')!;
    await user.click(within(form).getByRole('button', { name: /^Add$/i }));

    await waitFor(() => {
      expect(mockAddQuestion).toHaveBeenCalledWith(
        expect.objectContaining({
          topicId: 'topic-1',
          title: 'Two Sum',
          url: 'https://leetcode.com/problems/two-sum/',
          insertAtIndex: 0,
        }),
      );
    });
  });

  it('displays a meaningful inline error when addQuestion fails', async () => {
    const user = userEvent.setup();
    mockAddQuestion.mockRejectedValueOnce({
      code: '23505',
      message: 'duplicate key value violates unique constraint "rq_once_per_roadmap"',
    });

    renderPage();
    await user.click(screen.getByRole('button', { name: /Edit mode/i }));
    await user.click(screen.getByRole('button', { name: /01\. Strings/i }));
    await user.click(screen.getAllByRole('button', { name: /Add question here/i })[0]!);
    await user.type(screen.getByLabelText('Title'), 'Duplicate');
    const form = screen.getByLabelText('Title').closest('form')!;
    await user.click(within(form).getByRole('button', { name: /^Add$/i }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/already in this roadmap/i);
  });

  it('reorders questions via drag handle and calls reorderQuestions', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole('button', { name: /Edit mode/i }));
    await user.click(screen.getByRole('button', { name: /01\. Strings/i }));

    const dragHandle = screen.getByRole('button', {
      name: /Drag to reorder Length of Last Word/i,
    });
    const secondItem = screen.getByText('62. Balanced Strings').closest('li')!;

    const dataTransfer = {
      effectAllowed: 'move',
      setData: vi.fn(),
    };

    fireEvent.dragStart(dragHandle, { dataTransfer });
    // Simulate dragOver in the lower half of the second item
    vi.spyOn(secondItem, 'getBoundingClientRect').mockReturnValue({
      top: 100,
      height: 40,
      bottom: 140,
      left: 0,
      right: 300,
      width: 300,
      x: 0,
      y: 100,
      toJSON: () => ({}),
    });
    fireEvent.dragOver(secondItem, { clientY: 135 });
    fireEvent.drop(secondItem);

    await waitFor(() => {
      expect(mockReorderQuestions).toHaveBeenCalledWith({
        topicId: 'topic-1',
        questionIds: ['q-2', 'q-1'],
      });
    });
  });
});
