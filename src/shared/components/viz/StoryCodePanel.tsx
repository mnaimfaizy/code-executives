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
  /** Number of the first line in `lines`, when they are a part of a longer program. */
  firstLine?: number;
  /** Keeps the panel at least this many lines high, so that a shorter part doesn't shrink it. */
  minLines?: number;
}

/** `leading-6`, and `py-3` with the border. */
const LINE_REM = 1.5;
const PADDING = '1.5rem + 2px';

/** A story's code with the current beat's line highlighted. */
const StoryCodePanel: React.FC<StoryCodePanelProps> = ({
  lines,
  activeLine,
  markedLine,
  notes,
  firstLine = 1,
  minLines,
}) => (
  <div
    className="overflow-x-auto rounded-xl border border-slate-700 bg-slate-900 py-3 shadow"
    style={minLines ? { minHeight: `calc(${minLines * LINE_REM}rem + ${PADDING})` } : undefined}
  >
    <pre className="text-[12.5px] leading-6" aria-label="Story code">
      {lines.map((text, i) => {
        const number = firstLine + i;
        const active = number === activeLine;
        const marked = number === markedLine;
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
              {number}
            </span>
            <code className={active ? 'text-amber-100' : 'text-slate-300'}>{text || ' '}</code>
            {notes?.[number]}
          </div>
        );
      })}
    </pre>
  </div>
);

export default StoryCodePanel;
