import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import DatabaseIndexingVisualization from './DatabaseIndexingVisualization';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('DatabaseIndexingVisualization', () => {
  it('shows the measured pages for each table size, and no times', async () => {
    const { container } = render(<DatabaseIndexingVisualization />);
    const size = screen.getByRole('combobox');
    for (const [rows, scan, lookup] of [
      ['100', '4', '3'],
      ['1000', '25', '4'],
      ['1000000', '23,315', '6'],
    ]) {
      fireEvent.change(size, { target: { value: rows } });
      fireEvent.click(screen.getByRole('button', { name: 'Run Queries' }));
      await act(() => vi.advanceTimersByTimeAsync(1000));
      expect(screen.getByTitle(`Table Scan: ${scan} pages`)).toBeInTheDocument();
      expect(screen.getByTitle(`B-Tree Index: ${lookup} pages`)).toBeInTheDocument();
    }
    expect(container.textContent).toContain('measured in SQLite');
    expect(container.textContent).not.toMatch(/\bms\b|seconds/);
  });
});
