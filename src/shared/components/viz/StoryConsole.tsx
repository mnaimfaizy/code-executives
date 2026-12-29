import React from 'react';

export interface StoryConsoleProps {
  /** Every line printed so far, oldest first. A story prints no line twice. */
  lines: readonly string[];
  /** How many of them, counted from the end, the current beat itself printed. */
  fresh: number;
}

/** What a story's program has printed by the current beat, with this beat's lines marked. */
const StoryConsole: React.FC<StoryConsoleProps> = ({ lines, fresh: freshCount }) => (
  <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
    <h4 className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
      Console so far
    </h4>
    {lines.length === 0 ? (
      <p className="font-mono text-xs text-slate-500">Nothing printed yet.</p>
    ) : (
      <ol className="space-y-1 font-mono text-xs" aria-label="Console output so far">
        {lines.map((line, i) => {
          const fresh = i >= lines.length - freshCount;
          return (
            <li
              key={line}
              data-fresh={fresh || undefined}
              className={`rounded border-l-2 px-2 py-0.5 ${
                fresh
                  ? 'border-amber-500 bg-amber-100 font-semibold text-slate-900'
                  : 'border-transparent text-slate-700'
              }`}
            >
              {line}
              {fresh && <span className="sr-only"> (printed on this beat)</span>}
            </li>
          );
        })}
      </ol>
    )}
  </div>
);

export default StoryConsole;
