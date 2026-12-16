import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CelebrationModal } from './CelebrationModal';

describe('CelebrationModal', () => {
  it('renders Bare Minimum celebration message', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    render(<CelebrationModal kind="bare_minimum" completedCount={3} onClose={onClose} />);
    expect(
      screen.getByText('Well done! You completed your Bare Minimum goal.'),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    expect(onClose).toHaveBeenCalled();
  });

  it('renders Full Goal celebration with completed task count', () => {
    render(<CelebrationModal kind="full_goal" completedCount={7} onClose={vi.fn()} />);
    expect(screen.getByText("Today's Goal Achieved!")).toBeInTheDocument();
    expect(screen.getByText('7 tasks completed today')).toBeInTheDocument();
  });
});
