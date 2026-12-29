import React, { useId, useState } from 'react';
import type { AlgorithmDescription, ComplexityType } from '../../../../../../types/bigo';
import { countOperations } from '../../../../utils/operationCounts';

interface PerformanceProfilerProps {
  inputSizes?: number[];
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

const getComplexityColor = (complexity: ComplexityType) => {
  switch (complexity) {
    case 'O(1)':
      return '#3B82F6';
    case 'O(log n)':
      return '#10B981';
    case 'O(n)':
      return '#F59E0B';
    case 'O(n log n)':
      return '#8B5CF6';
    case 'O(n²)':
      return '#EF4444';
    case 'O(2^n)':
      return '#7F1D1D';
    default:
      return '#6B7280';
  }
};

const GRAPH_WIDTH = 600;
const GRAPH_HEIGHT = 300;
const PADDING = 24;

/** How the operations of one algorithm grow with n: counted for each size, never timed. */
const PerformanceProfiler: React.FC<PerformanceProfilerProps> = ({
  inputSizes = [10, 50, 100, 500, 1000],
  className = '',
}) => {
  const selectId = useId();
  const gridId = useId();
  const [algorithm, setAlgorithm] = useState(ALGORITHMS[0]);

  const points = inputSizes.map((size) => ({ size, ...countOperations(algorithm.name, size) }));
  const most = Math.max(...points.map((point) => point.value), 1);
  const largest = Math.max(...inputSizes, 1);
  const color = getComplexityColor(algorithm.timeComplexity);
  const dots = points.map((point) => ({
    ...point,
    x: PADDING + (point.size / largest) * (GRAPH_WIDTH - 2 * PADDING),
    y: GRAPH_HEIGHT - PADDING - (point.value / most) * (GRAPH_HEIGHT - 2 * PADDING),
  }));

  return (
    <div
      className={`w-full space-y-4 bg-gradient-to-br from-slate-50 to-gray-100 rounded-xl border-2 border-slate-200 p-4 ${className}`}
    >
      <div>
        <h3 className="text-lg font-bold text-slate-800 mb-1">Growth by Input Size</h3>
        <p className="text-sm text-slate-600">
          See how the operations of one algorithm grow with n
        </p>
      </div>

      <div className="bg-white rounded-lg p-4 shadow">
        <label htmlFor={selectId} className="block text-sm font-bold text-gray-700 mb-2">
          Select Algorithm:
        </label>
        <select
          id={selectId}
          value={algorithm.name}
          onChange={(e) => {
            const next = ALGORITHMS.find(({ name }) => name === e.target.value);
            if (next) setAlgorithm(next);
          }}
          className="w-full sm:w-72 text-sm border border-gray-300 rounded px-2 py-1 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          {ALGORITHMS.map(({ name, timeComplexity }) => (
            <option key={name} value={name}>
              {name} - {timeComplexity}
            </option>
          ))}
        </select>
      </div>

      <div className="bg-white rounded-lg p-4 shadow">
        <h4 className="text-sm font-bold text-gray-700 mb-1">{algorithm.name}</h4>
        <p className="text-sm text-gray-600 mb-2">{algorithm.description}</p>
        <div className="flex flex-wrap gap-2">
          <span className="text-xs px-2 py-1 bg-blue-100 text-blue-800 rounded">
            Time: {algorithm.timeComplexity}
          </span>
          <span className="text-xs px-2 py-1 bg-green-100 text-green-800 rounded">
            Space: {algorithm.spaceComplexity}
          </span>
        </div>
      </div>

      <div className="bg-white rounded-lg p-4 shadow">
        {/* The axis names stand outside the drawing, so that they stay readable on a phone */}
        <p className="text-xs text-gray-600 mb-1">Operations</p>
        <svg
          viewBox={`0 0 ${GRAPH_WIDTH} ${GRAPH_HEIGHT}`}
          className="block w-full h-auto border border-gray-200 rounded"
          role="img"
          aria-label={`Operations of ${algorithm.name} for each input size. The table below has the numbers.`}
        >
          <defs>
            <pattern id={gridId} width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#f3f4f6" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${gridId})`} />
          <path
            d={`M ${PADDING} ${PADDING} V ${GRAPH_HEIGHT - PADDING} H ${GRAPH_WIDTH - PADDING}`}
            fill="none"
            stroke="#374151"
            strokeWidth="2"
          />
          <polyline
            points={dots.map(({ x, y }) => `${x},${y}`).join(' ')}
            fill="none"
            stroke={color}
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {dots.map(({ size, x, y }) => (
            <circle key={size} cx={x} cy={y} r="5" fill={color} stroke="white" strokeWidth="2" />
          ))}
        </svg>
        <p className="text-xs text-gray-600 mt-1 text-right">Input Size</p>
        <p className="text-sm text-gray-700 mt-2">
          Only the dots are counted. The line connects them.
        </p>
      </div>

      <div className="bg-white rounded-lg p-4 shadow">
        <table className="w-full text-sm text-left">
          <thead>
            <tr className="text-gray-600">
              <th className="py-1 pr-2 font-medium">Size</th>
              <th className="py-1 pr-2 font-medium">Operations</th>
              {/* A phone has no room for this column, and the card above shows the same value. */}
              <th className="hidden sm:table-cell py-1 font-medium">Complexity</th>
            </tr>
          </thead>
          <tbody>
            {points.map(({ size, text }) => (
              <tr key={size} className="text-gray-800 border-t border-gray-100">
                <td className="py-1 pr-2">{size.toLocaleString('en-US')}</td>
                <td className="py-1 pr-2">{text}</td>
                <td className="hidden sm:table-cell py-1">{algorithm.timeComplexity}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default PerformanceProfiler;
