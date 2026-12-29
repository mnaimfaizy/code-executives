import { describe, expect, it } from 'vitest';
import { isSameBigO } from './bigONotation';

describe('isSameBigO', () => {
  it.each([
    ['O(n^2)', 'O(n²)'],
    ['O(2^n)', 'O(2ⁿ)'],
    ['O(n*W)', 'O(nW)'],
    ['O(n × w)', 'O(nW)'],
    ['o( N log N )', 'O(n log n)'],
    ['O(n^3)', 'O(n³)'],
  ])('takes %s for %s', (answer, correct) => {
    expect(isSameBigO(answer, correct)).toBe(true);
  });

  it.each([
    ['O(n)', 'O(n²)'],
    ['O(2n)', 'O(2^n)'],
    ['O(n2)', 'O(n²)'],
    ['', 'O(1)'],
  ])('does not take "%s" for %s', (answer, correct) => {
    expect(isSameBigO(answer, correct)).toBe(false);
  });
});
