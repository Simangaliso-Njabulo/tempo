import { render, screen } from '@testing-library/react';
import { Header } from './Header';

function props(overrides: Partial<Parameters<typeof Header>[0]> = {}) {
  return {
    date: '2026-10-25',
    today: '2026-10-26',
    canCloseDay: true,
    onDate: vi.fn(),
    onSettings: vi.fn(),
    onCloseDay: vi.fn(),
    ...overrides,
  };
}

it('shows icon-only header actions that keep their accessible names', () => {
  render(<Header {...props()} />);

  const settings = screen.getByRole('button', { name: 'Settings' });
  const closeDay = screen.getByRole('button', { name: 'Close day' });

  expect(settings.querySelector('svg')).not.toBeNull();
  expect(closeDay.querySelector('svg')).not.toBeNull();
  // The visible label is gone; the name lives on the button for screen readers.
  expect(settings).toHaveTextContent('');
  expect(closeDay).toHaveTextContent('');
});

it('hides the close-day action when the day cannot close', () => {
  render(<Header {...props({ canCloseDay: false })} />);

  expect(screen.queryByRole('button', { name: 'Close day' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Settings' })).toBeInTheDocument();
});
