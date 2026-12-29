import { describe, expect, it } from 'vitest';
import {
  binarySearchLooks,
  countOperations,
  mergeSortComparisons,
  powerOfTwoText,
} from './operationCounts';

const SIZES = Array.from({ length: 1000 }, (_, i) => i + 1);

/** Runs the search on [0, 1, 2, …] and counts the elements that it looks at. */
function looksOf(n: number, target: number): number {
  let [left, right, looks] = [0, n - 1, 0];
  while (left <= right) {
    const middle = Math.floor((left + right) / 2);
    looks++;
    if (middle === target) return looks;
    if (middle < target) left = middle + 1;
    else right = middle - 1;
  }
  return looks;
}

/** Halve, sort both halves, then merge with one comparison less than elements. */
const mostComparisons = (n: number): number =>
  n < 2 ? 0 : mostComparisons(Math.floor(n / 2)) + mostComparisons(Math.ceil(n / 2)) + n - 1;

describe('the counts of the Big-O tools', () => {
  it('writes 2^n exactly up to n = 30, then as a power of ten', () => {
    expect(powerOfTwoText(10)).toBe('1,024');
    expect(powerOfTwoText(30)).toBe('1,073,741,824');
    expect(powerOfTwoText(31)).toBe('more than 10⁹');
    expect(powerOfTwoText(100)).toBe('more than 10³⁰');
    expect(powerOfTwoText(1000)).toBe('more than 10³⁰¹');
    expect(powerOfTwoText(10000)).toBe('more than 10³⁰¹⁰');
  });

  it('says what a binary search really needs at most', () => {
    for (const n of SIZES.filter((size) => size <= 130)) {
      // -1 is missing on the left, n on the right
      const looks = Array.from({ length: n + 2 }, (_, i) => looksOf(n, i - 1));
      expect(Math.max(...looks), `n = ${n}`).toBe(binarySearchLooks(n));
    }
  });

  it('says what a merge sort really needs at most', () => {
    for (const n of SIZES) expect(mergeSortComparisons(n), `n = ${n}`).toBe(mostComparisons(n));
  });

  it.each([
    ['Linear Search', '10 looks at most', '100 looks at most', '1,000 looks at most'],
    ['Binary Search', '4 looks at most', '7 looks at most', '10 looks at most'],
    ['Bubble Sort', '45 comparisons', '4,950 comparisons', '499,500 comparisons'],
    [
      'Merge Sort',
      '25 comparisons at most',
      '573 comparisons at most',
      '8,977 comparisons at most',
    ],
    ['Hash Table Lookup', '1 lookup', '1 lookup', '1 lookup'],
    ['Power Set Generation', '1,024 subsets', 'more than 10³⁰ subsets', 'more than 10³⁰¹ subsets'],
  ])('counts %s', (name, ten, hundred, thousand) => {
    expect(countOperations(name, 10).text).toBe(ten);
    expect(countOperations(name, 100).text).toBe(hundred);
    expect(countOperations(name, 1000).text).toBe(thousand);
  });

  it('has no count for an algorithm that it does not know', () => {
    expect(() => countOperations('Quick Sort', 10)).toThrow('No count for Quick Sort');
  });
});
