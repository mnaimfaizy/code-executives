import React from 'react';

export interface StoryCodePanelProps {
  /** The story's code, one entry per line. */
  lines: readonly string[];
  /** 1-based line the current beat is on. Absent when no code runs. */
  activeLine?: number;
  /** 1-based line the beat is about without running it: a dashed outline, not a highlight. */
  markedLine?: number;
  /** What stands after a line, for example the value a variable has now. By 1-based line. */
  notes?: Readonly<Record<number, React.ReactNode>>;
}

/** A story's code with the current beat's line highlighted. */
const StoryCodePanel: React.FC<StoryCodePanelProps> = ({
  lines,
  activeLine,
  markedLine,
  notes,
}) => (
  <div className="overflow-x-auto rounded-xl border border-slate-700 bg-slate-900 py-3 shadow">
    <pre className="text-[12.5px] leading-6" aria-label="Story code">
      {lines.map((text, i) => {
        const active = i + 1 === activeLine;
        const marked = i + 1 === markedLine;
        return (
          <div
            key={i}
            data-marked={marked ? '' : undefined}
            className={`flex pr-4 ${active ? 'bg-amber-400/20' : ''} ${
              marked ? 'outline-dashed outline-1 -outline-offset-1 outline-amber-400' : ''
            }`}
            aria-current={active ? 'step' : undefined}
          >
            <span
              className={`w-9 shrink-0 select-none border-l-2 pr-3 text-right ${
                active ? 'border-amber-400 text-amber-300' : 'border-transparent text-slate-500'
              }`}
            >
              {i + 1}
            </span>
            <code className={active ? 'text-amber-100' : 'text-slate-300'}>{text || ' '}</code>
            {notes?.[i + 1]}
          </div>
        );
      })}
    </pre>
  </div>
);

export default StoryCodePanel;
