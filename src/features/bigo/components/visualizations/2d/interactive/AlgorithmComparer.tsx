import React, { useId, useState } from 'react';
import type { AlgorithmDescription } from '../../../../../../types/bigo';
import { countOperations } from '../../../../utils/operationCounts';

interface AlgorithmComparerProps {
  inputSize?: number;
  className?: string;
}

const ALGORITHMS: AlgorithmDescription[] = [
  {
    name: 'Linear Search',
    description: 'Sequential search through unsorted array',
    timeComplexity: 'O(n)',
    spaceComplexity: 'O(1)',
    code: 'for(let i = 0; i < arr.length; i++) { if(arr[i] === target) return i; }',
    category: 'search',
  },
  {
    name: 'Binary Search',
    description: 'Divide and conquer search in sorted array',
    timeComplexity: 'O(log n)',
    spaceComplexity: 'O(1)',
    code: 'let left = 0, right = arr.length - 1; while(left <= right) { const mid = Math.floor((left + right) / 2); if(arr[mid] === target) return mid; arr[mid] < target ? left = mid + 1 : right = mid - 1; }',
    category: 'search',
  },
  {
    name: 'Bubble Sort',
    description: 'Simple sorting with nested comparisons',
    timeComplexity: 'O(n²)',
    spaceComplexity: 'O(1)',
    code: 'for(let i = 0; i < arr.length; i++) { for(let j = 0; j < arr.length - i - 1; j++) { if(arr[j] > arr[j + 1]) [arr[j], arr[j + 1]] = [arr[j + 1], arr[j]]; } }',
    category: 'sort',
  },
  {
    name: 'Merge Sort',
    description: 'Efficient divide and conquer sorting',
    timeComplexity: 'O(n log n)',
    spaceComplexity: 'O(n)',
    code: 'function mergeSort(arr) { if(arr.length <= 1) return arr; const mid = Math.floor(arr.length / 2); const left = mergeSort(arr.slice(0, mid)); const right = mergeSort(arr.slice(mid)); return merge(left, right); }',
    category: 'sort',
  },
  {
    name: 'Hash Table Lookup',
    description: 'Key-value access, constant time on average',
    timeComplexity: 'O(1)',
    spaceComplexity: 'O(n)',
    code: 'return hashTable[key];',
    category: 'data-structure',
  },
  {
    name: 'Power Set Generation',
    description: 'Generate all possible subsets',
    timeComplexity: 'O(2^n)',
    spaceComplexity: 'O(2^n)',
    code: 'const result = []; for(let i = 0; i < Math.pow(2, arr.length); i++) { const subset = []; for(let j = 0; j < arr.length; j++) { if(i & (1 << j)) subset.push(arr[j]); } result.push(subset); }',
    category: 'combinatorial',
  },
];

/** The class of an algorithm, as the colours of its chip. */
const getComplexityColor = (complexity: string) => {
  switch (complexity) {
    case 'O(1)':
      return 'text-blue-600 bg-blue-100';
    case 'O(log n)':
      return 'text-green-600 bg-green-100';
    case 'O(n)':
      return 'text-orange-600 bg-orange-100';
    case 'O(n log n)':
      return 'text-purple-600 bg-purple-100';
    case 'O(n²)':
      return 'text-red-600 bg-red-100';
    case 'O(2^n)':
      return 'text-pink-600 bg-pink-100';
    default:
      return 'text-gray-600 bg-gray-100';
  }
};

/** Counts the operations of the selected algorithms for the same n. It runs and times nothing. */
const AlgorithmComparer: React.FC<AlgorithmComparerProps> = ({
  inputSize = 100,
  className = '',
}) => {
  const sliderId = useId();
  const [selected, setSelected] = useState<string[]>(['linearsearch', 'binarysearch']);
  const [size, setSize] = useState(inputSize);

  const idOf = (algorithm: AlgorithmDescription) =>
    algorithm.name.toLowerCase().replace(/\s+/g, '');

  const toggle = (id: string) =>
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((other) => other !== id) : [...prev, id]
    );

  const results = ALGORITHMS.filter((algorithm) => selected.includes(idOf(algorithm))).map(
    (algorithm) => ({ algorithm, count: countOperations(algorithm.name, size) })
  );
  const fewest =
    results.length >= 2
      ? results.reduce((best, result) => (result.count.value < best.count.value ? result : best))
      : null;

  return (
    <div
      className={`w-full space-y-4 bg-gradient-to-br from-slate-50 to-gray-100 rounded-xl border-2 border-slate-200 p-4 ${className}`}
    >
      <div>
        <h3 className="text-lg font-bold text-slate-800 mb-1">Algorithm Comparison</h3>
        <p className="text-sm text-slate-600">Count the operations for the same n, side by side</p>
      </div>

      <div className="bg-white rounded-lg p-4 shadow">
        <label htmlFor={sliderId} className="block text-sm font-bold text-gray-700 mb-2">
          Input Size: {size}
        </label>
        <input
          id={sliderId}
          type="range"
          min="10"
          max="1000"
          step="10"
          value={size}
          onChange={(e) => setSize(Number(e.target.value))}
          className="w-full sm:max-w-sm h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
        />
      </div>

      <div className="bg-white rounded-lg p-4 shadow">
        <h4 className="text-sm font-bold text-gray-700 mb-3">Select Algorithms to Compare:</h4>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
          {ALGORITHMS.map((algorithm) => {
            const id = idOf(algorithm);
            const isSelected = selected.includes(id);
            return (
              <button
                key={id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => toggle(id)}
                className={`p-2 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-blue-600 text-white shadow-md'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                <div className="font-bold">{algorithm.name}</div>
                <div
                  className={`text-xs px-1 py-0.5 rounded mt-1 ${getComplexityColor(algorithm.timeComplexity)}`}
                >
                  {algorithm.timeComplexity}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="bg-white rounded-lg p-4 shadow">
        <h4 className="text-sm font-bold text-gray-700 mb-3">
          Operations for n = {size.toLocaleString('en-US')}:
        </h4>
        <ul className="space-y-2">
          {results.map(({ algorithm, count }) => (
            <li
              key={algorithm.name}
              className="flex flex-wrap items-center justify-between gap-2 p-2 bg-gray-50 rounded"
            >
              <span className="flex items-center gap-3">
                <span className="font-medium text-sm">{algorithm.name}</span>
                <span
                  className={`text-xs px-2 py-1 rounded ${getComplexityColor(algorithm.timeComplexity)}`}
                >
                  {algorithm.timeComplexity}
                </span>
              </span>
              <span className="text-sm font-bold text-gray-800">{count.text}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-gray-700">
          {fewest
            ? `Fewest here: ${fewest.algorithm.name}, with ${fewest.count.text}. The units differ, so watch how each number grows when you move the slider.`
            : 'Select at least two algorithms to compare them.'}
        </p>
      </div>
    </div>
  );
};

export default AlgorithmComparer;
