// src/components/models2d/bigo/casestudies/DatabaseIndexingVisualization.tsx
// Interactive visualization of database indexing and query performance

import React, { useState, useEffect } from 'react';

interface DatabaseIndexingVisualizationProps {
  isActive?: boolean;
  animationStep?: number;
  onStepChange?: (step: number) => void;
  className?: string;
}

interface QueryResult {
  algorithm: string;
  /** Pages read to find one row. */
  pages: number;
  description: string;
}

/**
 * Pages that SQLite read to find one row by an indexed number, without and with its B-tree
 * index. Measured, not calculated: 4 KB pages, about 43 rows on each table page, nothing in the
 * cache at the start.
 */
const PAGES_READ: Record<number, { scan: number; lookup: number }> = {
  100: { scan: 4, lookup: 3 },
  1000: { scan: 25, lookup: 4 },
  10000: { scan: 234, lookup: 4 },
  100000: { scan: 2333, lookup: 6 },
  1000000: { scan: 23315, lookup: 6 },
};

const resultsFor = (size: number): QueryResult[] => [
  {
    algorithm: 'Table Scan',
    pages: PAGES_READ[size].scan,
    description: 'O(n): reads every page of the table',
  },
  {
    algorithm: 'B-Tree Index',
    pages: PAGES_READ[size].lookup,
    description: 'O(log n): reads a few pages of the index, then a few to reach the row',
  },
];

const DatabaseIndexingVisualization: React.FC<DatabaseIndexingVisualizationProps> = ({
  className = '',
}) => {
  const [dataSize, setDataSize] = useState(1000);
  const [queryResults, setQueryResults] = useState<QueryResult[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [selectedAlgorithm, setSelectedAlgorithm] = useState<string | null>(null);

  const runQueries = async () => {
    setIsRunning(true);
    const results: QueryResult[] = [];

    for (const result of resultsFor(dataSize)) {
      results.push(result);
      setQueryResults([...results]);
      await new Promise((resolve) => setTimeout(resolve, 500)); // Animation delay
    }

    setIsRunning(false);
  };

  useEffect(() => {
    // Reset results when data size changes
    setQueryResults([]);
  }, [dataSize]);

  const getBarHeight = (pages: number) => {
    const maxPages = Math.max(...queryResults.map((r) => r.pages));
    return Math.max((pages / maxPages) * 160, 2); // Max height of 160px, and never invisible
  };

  const getPagesColor = (pages: number) => {
    const maxPages = Math.max(...queryResults.map((r) => r.pages));
    const ratio = pages / maxPages;
    if (ratio < 0.25) return '#10b981'; // green
    if (ratio < 0.5) return '#3b82f6'; // blue
    if (ratio < 0.75) return '#f59e0b'; // amber
    return '#ef4444'; // red
  };

  const selected = queryResults.find((r) => r.algorithm === selectedAlgorithm);

  return (
    <div
      className={`relative w-full min-h-96 bg-white rounded-lg border-2 border-gray-200 p-4 ${className}`}
    >
      {/* Title */}
      <div className="text-center mb-4">
        <h3 className="text-lg font-bold text-gray-800 mb-2">Database Query Performance</h3>
        <p className="text-sm text-gray-600">
          How an index turns an O(n) table scan into an O(log n) lookup
        </p>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap justify-center items-center gap-x-4 gap-y-2 mb-4 sm:flex-nowrap">
        <div className="flex items-center space-x-2">
          <label className="text-sm font-medium text-gray-700">Data Size:</label>
          <select
            value={dataSize}
            onChange={(e) => setDataSize(Number(e.target.value))}
            className="px-2 py-1 border border-gray-300 rounded text-sm"
            disabled={isRunning}
          >
            <option value={100}>100 records</option>
            <option value={1000}>1,000 records</option>
            <option value={10000}>10,000 records</option>
            <option value={100000}>100,000 records</option>
            <option value={1000000}>1M records</option>
          </select>
        </div>
        <button
          onClick={runQueries}
          disabled={isRunning}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed text-sm font-medium"
        >
          {isRunning ? 'Running...' : 'Run Queries'}
        </button>
      </div>

      {/* Performance Visualization */}
      <div className="mb-4">
        <div className="text-sm font-medium text-gray-700 mb-2">
          Pages read to find one row, measured in SQLite:
        </div>
        <div className="flex items-end justify-center space-x-4 h-48">
          {queryResults.map((result, index) => (
            <div key={index} className="flex flex-col items-center">
              <div className="text-xs font-mono text-gray-700 mb-1">
                {result.pages.toLocaleString('en-US')}
              </div>
              <div
                className="w-12 bg-gradient-to-t rounded-t cursor-pointer transition-all hover:opacity-80"
                style={{
                  height: `${getBarHeight(result.pages)}px`,
                  backgroundColor: getPagesColor(result.pages),
                }}
                onClick={() => setSelectedAlgorithm(result.algorithm)}
                title={`${result.algorithm}: ${result.pages.toLocaleString('en-US')} pages`}
              />
              <div className="text-xs text-gray-600 mt-2 text-center whitespace-nowrap">
                {result.algorithm}
              </div>
            </div>
          ))}
        </div>
        <div className="flex justify-center space-x-6 mt-2 text-xs text-gray-500">
          <span>Pages</span>
        </div>
      </div>

      {/* Algorithm Details */}
      {selected && (
        <div className="mb-4 p-3 bg-gray-50 rounded-lg text-sm">
          <h4 className="font-semibold text-gray-800 mb-2">{selected.algorithm}</h4>
          <div>
            <span className="text-gray-600">Pages read:</span>
            <span className="font-mono ml-1">{selected.pages.toLocaleString('en-US')}</span>
          </div>
          <div>
            <span className="text-gray-600">Description:</span>
            <span className="ml-1">{selected.description}</span>
          </div>
        </div>
      )}

      {/* Performance Insights */}
      <div className="grid grid-cols-2 gap-4 text-xs text-gray-600">
        <div>
          <strong className="text-green-700">Hash Index (O(1) on average):</strong> For exact
          matches only. In PostgreSQL, only a B-tree index can be unique, so primary keys use a
          B-tree.
        </div>
        <div>
          <strong className="text-blue-600">B-Tree Index (O(log n)):</strong> Excellent for range
          queries, sorting, and partial matches. Most common index type.
        </div>
      </div>

      {/* What the numbers are */}
      <div className="mt-4 p-3 bg-blue-50 rounded-lg">
        <div className="text-xs text-blue-800">
          <strong>What the numbers mean:</strong> With 1M records, the scan read 23,315 pages and
          the lookup 6. A page that is read may already be in memory, so the number of pages is not
          a time. Other databases store tables and indexes differently.
        </div>
      </div>
    </div>
  );
};

export default DatabaseIndexingVisualization;
