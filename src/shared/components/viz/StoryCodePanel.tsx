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
  /**
   * The other parts of the program that this panel shows in turn. It is always as high as the
   * tallest one, also where long lines take two rows, so what stands below it never jumps.
   */
  otherParts?: readonly (readonly string[])[];
}

/** `leading-6`, and `py-3` with the border. */
const LINE_REM = 1.5;
const PADDING = '1.5rem + 2px';

/**
 * A long line goes on in the next row. That row starts four characters further in than the line,
 * so it doesn't look like a nested statement, which is two further in.
 */
const WRAP_CH = 4;

const wrapStyle = (text: string): React.CSSProperties => {
  const start = text.length - text.trimStart().length + WRAP_CH;
  return { paddingLeft: `${start}ch`, textIndent: `-${start}ch` };
};

const ROW = 'flex pr-2 sm:pr-4';
const CODE = 'min-w-0 whitespace-pre-wrap break-words';
/** With other parts, all stand in the same grid cell, which takes the height of the tallest. */
const PART = 'col-start-1 row-start-1 min-w-0 text-[12.5px] leading-6';

/** A story's code with the current beat's line highlighted. */
const StoryCodePanel: React.FC<StoryCodePanelProps> = ({
  lines,
  activeLine,
  markedLine,
  notes,
  firstLine = 1,
  minLines,
  otherParts,
}) => (
  <div
    className={`overflow-hidden rounded-xl border border-slate-700 bg-slate-900 py-3 shadow ${
      otherParts ? 'grid grid-cols-1 content-start' : ''
    }`}
    style={minLines ? { minHeight: `calc(${minLines * LINE_REM}rem + ${PADDING})` } : undefined}
  >
    {otherParts?.map((part, i) => (
      <pre key={i} className={`invisible ${PART}`} aria-hidden="true">
        {part.map((text, j) => (
          <div key={j} className={ROW}>
            <span className="w-9 shrink-0" />
            <code className={CODE} style={wrapStyle(text)}>
              {text || ' '}
            </code>
          </div>
        ))}
      </pre>
    ))}
    <pre className={PART} aria-label="Story code">
      {lines.map((text, i) => {
        const number = firstLine + i;
        const active = number === activeLine;
        const marked = number === markedLine;
        return (
          <div
            key={i}
            data-marked={marked ? '' : undefined}
            className={`${ROW} ${active ? 'bg-amber-400/20' : ''} ${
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
            <code
              className={`${CODE} ${active ? 'text-amber-100' : 'text-slate-300'}`}
              style={wrapStyle(text)}
            >
              {text || ' '}
            </code>
            {notes?.[number]}
          </div>
        );
      })}
    </pre>
  </div>
);

export default StoryCodePanel;
