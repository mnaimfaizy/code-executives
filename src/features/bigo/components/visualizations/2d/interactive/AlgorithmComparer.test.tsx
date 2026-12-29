import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import AlgorithmComparer from './AlgorithmComparer';

const rows = () => screen.getAllByRole('listitem').map((row) => row.textContent);
const move = (n: number) =>
  fireEvent.change(screen.getByRole('slider', { name: /Input Size/ }), { target: { value: n } });
const press = (name: RegExp) => fireEvent.click(screen.getByRole('button', { name }));

describe('AlgorithmComparer', () => {
  it('starts with two algorithms and their counts, without a click', () => {
    render(<AlgorithmComparer />);
    expect(rows()).toEqual([
      'Linear SearchO(n)100 looks at most',
      'Binary SearchO(log n)7 looks at most',
    ]);
    expect(screen.getByText(/^Fewest here: Binary Search, with 7 looks at most\./)).toBeVisible();
    expect(screen.getByRole('button', { name: /Linear Search/, pressed: true })).toBeVisible();
    expect(screen.getByRole('button', { name: /Bubble Sort/, pressed: false })).toBeVisible();
  });

  it('counts again as soon as the slider or a button changes', () => {
    render(<AlgorithmComparer />);
    press(/Bubble Sort/);
    move(1000);
    expect(screen.getByText('Operations for n = 1,000:')).toBeVisible();
    expect(rows()).toEqual([
      'Linear SearchO(n)1,000 looks at most',
      'Binary SearchO(log n)10 looks at most',
      'Bubble SortO(n²)499,500 comparisons',
    ]);
    expect(screen.queryByRole('button', { name: /run/i })).toBeNull();
  });

  it('asks for a second algorithm', () => {
    render(<AlgorithmComparer />);
    press(/Binary Search/);
    expect(screen.getByText('Select at least two algorithms to compare them.')).toBeVisible();
    expect(screen.queryByText(/Fewest here/)).toBeNull();
  });

  it('never has a tie for the fewest', () => {
    render(<AlgorithmComparer />);
    for (const name of [/Bubble Sort/, /Merge Sort/, /Hash Table/, /Power Set/]) press(name);
    const order = [
      'Hash Table Lookup',
      'Binary Search',
      'Linear Search',
      'Merge Sort',
      'Bubble Sort',
      'Power Set Generation',
    ];
    for (const n of [10, 20, 500, 1000]) {
      move(n);
      for (const [i, name] of order.slice(0, 5).entries()) {
        expect(screen.getByText(new RegExp(`^Fewest here: ${name},`)), `n = ${n}`).toBeVisible();
        if (i < 4) press(new RegExp(name));
      }
      for (const name of order.slice(0, 4)) press(new RegExp(name));
    }
  });

  it('shows no time', () => {
    const { container } = render(<AlgorithmComparer />);
    expect(container.textContent).not.toMatch(/\d\s*ms\b|Time/);
  });
});
