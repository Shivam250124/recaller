import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ToastProvider } from '@/components/feedback/ToastProvider';
import { RoadmapDetailPage } from './RoadmapDetailPage';

const mockAddQuestion = vi.fn();
const mockReorderQuestions = vi.fn();
const mockUpdateQuestion = vi.fn();
const mockRenameTopic = vi.fn();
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
          baseTitle: 'Length of Last Word',
          externalId: null,
          canonicalUrl: 'https://leetcode.com/problems/length-of-last-word/',
          baseUrl: 'https://leetcode.com/problems/length-of-last-word/',
          tags: ['String', 'Easy'],
          isPrivate: false,
          progress: null,
        },
        {
          membershipId: 'm-2',
          questionId: 'q-2',
          title: '62. Balanced Strings',
          baseTitle: '62. Balanced Strings',
          externalId: '62',
          canonicalUrl: null,
          baseUrl: null,
          tags: ['Greedy'],
          isPrivate: false,
          progress: null,
        },
      ],
    },
    {
      id: 'topic-2',
      name: 'Linked List',
      position: 1,
      questions: [
        {
          membershipId: 'm-3',
          questionId: 'q-3',
          title: '50. Reverse Linked List',
          baseTitle: '50. Reverse Linked List',
          externalId: '50',
          canonicalUrl: 'https://www.geeksforgeeks.org/problems/reverse-a-linked-list/1',
          baseUrl: 'https://www.geeksforgeeks.org/problems/reverse-a-linked-list/1',
          tags: [],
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
    rename: { isPending: false, mutateAsync: mockRenameTopic },
    remove: { isPending: false, mutate: vi.fn() },
    reorder: { isPending: false, mutateAsync: vi.fn() },
    addQuestion: { isPending: false, mutateAsync: mockAddQuestion },
    updateQuestion: { isPending: false, mutateAsync: mockUpdateQuestion },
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
    mockUpdateQuestion.mockResolvedValue(undefined);
    mockRenameTopic.mockResolvedValue(undefined);
  });

  it('inserts a question without URL between two existing questions', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole('button', { name: /Edit mode/i }));
    await user.click(screen.getByRole('button', { name: /01\. Strings/i }));

    const insertButtons = screen.getAllByRole('button', { name: /Add question here/i });
    expect(insertButtons).toHaveLength(5); // 3 in topic-1, 2 in topic-2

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
        existingMembershipIds: ['m-1', 'm-2'],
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
      screen.getByLabelText('Question URL (optional)'),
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
    const secondItem = screen.getByText(/2\. Balanced Strings/i).closest('li')!;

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
        membershipIds: ['m-2', 'm-1'],
      });
    });
  });

  it('edits only the question title without modifying URL or tags', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole('button', { name: /Edit mode/i }));
    await user.click(screen.getByRole('button', { name: /01\. Strings/i }));
    await user.click(screen.getByRole('button', { name: /More actions for Length of Last Word/i }));
    await user.click(screen.getByRole('menuitem', { name: /^Edit$/i }));

    const titleInput = screen.getByLabelText('Question Title');
    await user.clear(titleInput);
    await user.type(titleInput, 'Last Word Length');
    const form = titleInput.closest('form')!;
    await user.click(within(form).getByRole('button', { name: /^Save$/i }));

    await waitFor(() => {
      expect(mockUpdateQuestion).toHaveBeenCalledWith({
        membershipId: 'm-1',
        patch: { customTitle: 'Last Word Length' },
      });
    });
  });

  it('removes an existing URL (customUrl = empty string) and manages tags', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole('button', { name: /Edit mode/i }));
    await user.click(screen.getByRole('button', { name: /01\. Strings/i }));
    await user.click(screen.getByRole('button', { name: /More actions for Length of Last Word/i }));
    await user.click(screen.getByRole('menuitem', { name: /^Edit$/i }));

    const urlInput = screen.getByLabelText('Question URL (optional)');
    await user.clear(urlInput);

    // Remove Easy tag, add Important tag, and select existing Greedy tag
    await user.click(screen.getByRole('button', { name: /Remove tag Easy/i }));
    await user.type(screen.getByLabelText('Tags'), 'Important');
    await user.click(screen.getByRole('button', { name: /Add tag/i }));
    await user.click(screen.getByRole('button', { name: /^Greedy$/i }));

    const form = urlInput.closest('form')!;
    await user.click(within(form).getByRole('button', { name: /^Save$/i }));

    await waitFor(() => {
      expect(mockUpdateQuestion).toHaveBeenCalledWith({
        membershipId: 'm-1',
        patch: {
          customUrl: '',
          tags: ['String', 'Important', 'Greedy'],
        },
      });
    });
  });

  it('adds a LeetCode URL to a question without one and supports canceling', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole('button', { name: /Edit mode/i }));
    await user.click(screen.getByRole('button', { name: /01\. Strings/i }));
    await user.click(
      screen.getByRole('button', { name: /More actions for 62\. Balanced Strings/i }),
    );
    await user.click(screen.getByRole('menuitem', { name: /^Edit$/i }));

    const urlInput = screen.getByLabelText('Question URL (optional)');
    await user.type(urlInput, 'https://leetcode.com/problems/split-a-string-in-balanced-strings/');
    const form = urlInput.closest('form')!;
    await user.click(within(form).getByRole('button', { name: /Cancel/i }));
    expect(mockUpdateQuestion).not.toHaveBeenCalled();

    await user.click(
      screen.getByRole('button', { name: /More actions for 62\. Balanced Strings/i }),
    );
    await user.click(screen.getByRole('menuitem', { name: /^Edit$/i }));
    const urlInput2 = screen.getByLabelText('Question URL (optional)');
    await user.type(urlInput2, 'https://leetcode.com/problems/split-a-string-in-balanced-strings/');
    await user.click(within(urlInput2.closest('form')!).getByRole('button', { name: /^Save$/i }));

    await waitFor(() => {
      expect(mockUpdateQuestion).toHaveBeenCalledWith({
        membershipId: 'm-2',
        patch: {
          customUrl: 'https://leetcode.com/problems/split-a-string-in-balanced-strings/',
        },
      });
    });
  });

  it('renames a checkpoint using existing renameTopic mutation', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole('button', { name: /Edit mode/i }));
    await user.click(screen.getByRole('button', { name: /Checkpoint Strings actions/i }));
    await user.click(screen.getByRole('menuitem', { name: /Edit checkpoint/i }));

    const input = screen.getByLabelText('Checkpoint title');
    await user.clear(input);
    await user.type(input, 'Strings & Hashing');
    await user.click(within(input.closest('form')!).getByRole('button', { name: /^Save$/i }));

    await waitFor(() => {
      expect(mockRenameTopic).toHaveBeenCalledWith({
        topicId: 'topic-1',
        name: 'Strings & Hashing',
      });
    });
  });

  it('displays continuous sequential numbering across checkpoints without double numbers and shows GFG link', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole('button', { name: /01\. Strings/i }));
    await user.click(screen.getByRole('button', { name: /02\. Linked List/i }));

    expect(screen.getByText('1. Length of Last Word')).toBeInTheDocument();
    expect(screen.getByText('2. Balanced Strings')).toBeInTheDocument();
    expect(screen.getByText('3. Reverse Linked List')).toBeInTheDocument();
    expect(screen.queryByText(/50\. Reverse Linked List/)).not.toBeInTheDocument();

    const gfgLink = screen.getByRole('link', {
      name: /Open Reverse Linked List on GeeksforGeeks/i,
    });
    expect(gfgLink).toHaveAttribute(
      'href',
      'https://www.geeksforgeeks.org/problems/reverse-a-linked-list/1',
    );
  });
});
