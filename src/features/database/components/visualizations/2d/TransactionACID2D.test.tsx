import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import TransactionACID2D from './TransactionACID2D';

const OPEN = 'Not committed: other transactions still see the old balances';
const DONE = '✓ Consistent';
const messages = () =>
  screen.getAllByRole('button', { name: /^Step \d/ }).map((step) => {
    fireEvent.click(step);
    return screen.queryByText(OPEN) ? OPEN : screen.getByText(DONE).textContent;
  });

describe('TransactionACID2D', () => {
  it('calls the transfer not committed from its first write until T1 commits', () => {
    render(<TransactionACID2D />);
    expect(messages()).toEqual([DONE, DONE, DONE, OPEN, OPEN, DONE, DONE, DONE]);
  });

  it('calls it not committed until the crash has been undone', () => {
    render(<TransactionACID2D />);
    fireEvent.click(screen.getByRole('button', { name: 'Crash Recovery' }));
    expect(messages()).toEqual([DONE, DONE, OPEN, OPEN, DONE, DONE]);
  });

  it('writes no reads to the write-ahead log', () => {
    const { container } = render(<TransactionACID2D />);
    for (const step of screen.getAllByRole('button', { name: /^Step \d/ })) {
      fireEvent.click(step);
      expect(container.querySelector('svg')!.textContent).not.toMatch(/T\d: READ/);
    }
  });
});
