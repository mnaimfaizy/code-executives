import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import UnionFindVisualization from './UnionFindVisualization';

const circle = (id: number) => document.querySelectorAll('circle')[id];
const press = (target: Element) => fireEvent.click(target);
/** The tool ignores clicks while an operation is shown, for two seconds at most. */
const finish = () => act(() => vi.advanceTimersByTime(2000));
const join = (a: number, b: number) => {
  press(circle(a));
  press(circle(b));
  finish();
};
const stat = (label: string) => screen.getByText(label).previousElementSibling?.textContent;
const ranks = () => screen.queryAllByText(/^r:/).map((rank) => rank.textContent);

describe('UnionFindVisualization', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('counts one set less after a union', () => {
    render(<UnionFindVisualization />);
    expect(stat('Sets')).toBe('8');
    join(0, 1);
    expect(stat('Sets')).toBe('7');
    expect(screen.getByText('Union: Set 1 → Set 0 (rank increased)')).toBeInTheDocument();
    expect(ranks()).toEqual(['r:1']);
  });

  it('puts the root with the lower rank below the other, and keeps the rank', () => {
    render(<UnionFindVisualization />);
    join(0, 1);
    join(2, 0);
    expect(stat('Sets')).toBe('6');
    expect(screen.getByText('Union: Set 2 → Set 0 (by rank)')).toBeInTheDocument();
    expect(ranks()).toEqual(['r:1']);
  });

  it('compresses a path only when a find runs, not when the page is drawn', () => {
    render(<UnionFindVisualization />);
    join(0, 1);
    join(2, 3);
    join(0, 2);
    // 3 hangs below 2, and 2 below 0
    const at = (id: number, axis: 'cx' | 'cy') => circle(id).getAttribute(axis);
    const lineEnd = () =>
      [...document.querySelectorAll('line[stroke-dasharray]')]
        .find(
          (line) =>
            line.getAttribute('x1') === at(3, 'cx') && line.getAttribute('y1') === at(3, 'cy')
        )
        ?.getAttribute('x2');
    expect(lineEnd()).toBe(at(2, 'cx'));
    press(circle(3));
    press(screen.getByRole('button', { name: 'Find Root' }));
    finish();
    expect(screen.getByText('Find(3) = 0')).toBeInTheDocument();
    expect(lineEnd()).toBe(at(0, 'cx'));
    expect(stat('Sets')).toBe('5');
  });
});
