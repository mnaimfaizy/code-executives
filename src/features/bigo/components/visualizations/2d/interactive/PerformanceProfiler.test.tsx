import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import PerformanceProfiler from './PerformanceProfiler';

const cells = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => [...row.children].map((cell) => cell.textContent));
const choose = (name: string) =>
  fireEvent.change(screen.getByRole('combobox', { name: 'Select Algorithm:' }), {
    target: { value: name },
  });

describe('PerformanceProfiler', () => {
  it('starts with the counts of a linear search, without a click', () => {
    render(<PerformanceProfiler />);
    expect(cells()).toEqual([
      ['10', '10 looks at most', 'O(n)'],
      ['50', '50 looks at most', 'O(n)'],
      ['100', '100 looks at most', 'O(n)'],
      ['500', '500 looks at most', 'O(n)'],
      ['1,000', '1,000 looks at most', 'O(n)'],
    ]);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it.each([
    ['Binary Search', '4 looks at most', '7 looks at most', '10 looks at most'],
    ['Bubble Sort', '45 comparisons', '4,950 comparisons', '499,500 comparisons'],
    ['Hash Table Lookup', '1 lookup', '1 lookup', '1 lookup'],
    ['Power Set Generation', '1,024 subsets', 'more than 10³⁰ subsets', 'more than 10³⁰¹ subsets'],
  ])('counts again when %s is chosen', (name, ten, hundred, thousand) => {
    render(<PerformanceProfiler inputSizes={[10, 100, 1000]} />);
    choose(name);
    expect(cells().map(([, operations]) => operations)).toEqual([ten, hundred, thousand]);
  });

  it('draws one dot for each size, inside the graph, also for 2^1000', () => {
    const { container } = render(<PerformanceProfiler />);
    for (const name of ['Linear Search', 'Power Set Generation']) {
      choose(name);
      const dots = [...container.querySelectorAll('circle')];
      expect(dots).toHaveLength(5);
      for (const dot of dots) {
        expect(Number(dot.getAttribute('cy'))).toBeGreaterThanOrEqual(24);
        expect(Number(dot.getAttribute('cy'))).toBeLessThanOrEqual(276);
      }
    }
  });

  it('shows no measured time', () => {
    const { container } = render(<PerformanceProfiler />);
    expect(container.textContent).not.toMatch(/\d\s*ms\b|\(ms\)/);
  });
});
