import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ImportPreviewEditor } from './ImportPreviewEditor';
import type { ParsedTopic } from './classify';

const sampleTopics: ParsedTopic[] = [
  {
    name: 'Arrays',
    lineNumber: 1,
    questions: [
      {
        lineNumber: 2,
        raw: '1. Two Sum',
        title: 'Two Sum',
        externalId: '1',
        slug: null,
        canonicalUrl: null,
        confidence: 'id_and_title',
        warnings: ['ambiguous_leading_number'],
      },
      {
        lineNumber: 3,
        raw: '3Sum',
        title: '3Sum',
        externalId: null,
        slug: null,
        canonicalUrl: null,
        confidence: 'title_only',
        warnings: [],
      },
    ],
  },
];

describe('ImportPreviewEditor', () => {
  it('renders parsed topics, allows editing title, toggling number mode, and saving', async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();
    const onChangeTopics = vi.fn();
    const onSave = vi.fn();

    render(
      <ImportPreviewEditor
        topics={sampleTopics}
        skippedDuplicates={[]}
        truncated={false}
        treatNumbersAsIds={true}
        onToggleNumbersAsIds={onToggle}
        onChangeTopics={onChangeTopics}
        onBackToPaste={vi.fn()}
        onSave={onSave}
        isSaving={false}
        saveError={null}
      />,
    );

    const toggle = screen.getByRole('checkbox', {
      name: /Leading numbers are LeetCode problem IDs/i,
    });
    await user.click(toggle);
    expect(onToggle).toHaveBeenCalledWith(false);

    const titleInputs = screen.getAllByLabelText('Question title');
    await user.clear(titleInputs[0]!);
    await user.type(titleInputs[0]!, 'Two Sum Updated');
    expect(onChangeTopics).toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: /Save roadmap/i }));
    expect(onSave).toHaveBeenCalled();
  });
});
