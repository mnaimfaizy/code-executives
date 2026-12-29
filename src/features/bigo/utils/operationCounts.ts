const SUPERSCRIPT = '⁰¹²³⁴⁵⁶⁷⁸⁹';

/** 2^n as a text: exact up to n = 30, then "more than" the power of ten below it. */
export function powerOfTwoText(n: number): string {
  if (n <= 30) return (2 ** n).toLocaleString('en-US');
  const exponent = String(Math.floor(n * Math.log10(2)));
  return `more than 10${exponent.replace(/\d/g, (digit) => SUPERSCRIPT[Number(digit)])}`;
}

/** The most elements that a binary search looks at. */
export const binarySearchLooks = (n: number): number => Math.floor(Math.log2(n)) + 1;

/** The most comparisons that a merge sort makes if it always halves the list. */
export function mergeSortComparisons(n: number): number {
  const levels = Math.ceil(Math.log2(n));
  return n * levels - 2 ** levels + 1;
}

export interface OperationCount {
  value: number;
  text: string;
}

/** What one of the tools' algorithms does for n elements: counted, never timed. */
export function countOperations(algorithm: string, n: number): OperationCount {
  const count = (value: number, unit: string): OperationCount => ({
    value,
    text: `${value.toLocaleString('en-US')} ${unit}`,
  });
  switch (algorithm) {
    case 'Linear Search':
      return count(n, 'looks at most');
    case 'Binary Search':
      return count(binarySearchLooks(n), 'looks at most');
    case 'Bubble Sort':
      return count((n * (n - 1)) / 2, 'comparisons');
    case 'Merge Sort':
      return count(mergeSortComparisons(n), 'comparisons at most');
    case 'Hash Table Lookup':
      return count(1, 'lookup');
    case 'Power Set Generation':
      return { value: 2 ** n, text: `${powerOfTwoText(n)} subsets` };
    default:
      throw new Error(`No count for ${algorithm}`);
  }
}
