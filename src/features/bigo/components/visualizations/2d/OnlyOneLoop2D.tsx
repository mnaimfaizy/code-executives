import React from 'react';
import { useReducedMotion } from '../../../../../shared/hooks/useReducedMotion';
import {
  counterText,
  isFocused,
  seenText,
  tableRows,
  type StoryBeat,
} from '../../../utils/onlyOneLoopStory';
import {
  BIG,
  COLORS,
  FONT,
  counterAt,
  drawBeat,
  type Cell,
  type Orientation,
} from './onlyOneLoopGeometry';

interface OnlyOneLoop2DProps {
  beat: StoryBeat;
  /** `portrait` is the phone's layout; the section decides, the view never looks. */
  orientation?: Orientation;
}

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
/** New cells appear one row after the other. */
const ROW_DELAY_MS = 60;

/** What the drawing shows, in words. */
function describeBeat(beat: StoryBeat): string {
  const count = (what: string, list: readonly unknown[] | null) =>
    `${what}: ${list ? counterText(list) : 'not run on this list yet'}.`;
  const seen = seenText(beat);
  return [
    `Names and comparisons: ${beat.title}.`,
    beat.runs ? `Running: ${beat.runs}.` : 'No code is running.',
    beat.current === null
      ? `Names: ${beat.names.join(', ')}.`
      : `Current name: ${beat.names[beat.current]}, number ${beat.current + 1} of ${beat.names.length}.`,
    ...(seen ? [beat.seen!.length ? `${seen}: ${beat.seen!.join(', ')}.` : `${seen}.`] : []),
    count('Comparisons', beat.comparisons),
    count('Lookups', beat.lookups),
    ...tableRows(beat).map(
      ({ cells: [names, comparisons, lookups] }) =>
        `${names}${/^\d/.test(names) ? ' names' : ''}: ${comparisons} comparisons, ${lookups} lookups.`
    ),
  ].join(' ');
}

const CellBox: React.FC<{
  cell: Cell;
  name: string;
  focused?: boolean;
  /** The shot is about something else: a paler box, but never a paler text. */
  pale?: boolean;
  enter?: string;
}> = ({ cell: { x, y, w, h, tone, text, row }, name, focused = false, pale = false, enter }) => (
  <g
    data-viz-label={text ? true : undefined}
    data-cell={name}
    data-tone={tone}
    data-focused={focused}
    data-pale={pale}
    className={enter}
    style={enter ? { animationDelay: `${row * ROW_DELAY_MS}ms` } : undefined}
  >
    <rect
      x={x}
      y={y}
      width={w}
      height={h}
      rx={4}
      fill={COLORS[tone].fill}
      stroke={focused ? COLORS.focus : COLORS[tone].line}
      strokeWidth={focused ? 2 : 1}
      opacity={pale ? 0.45 : undefined}
    />
    {text && (
      <text x={x + w / 2} y={y + 15} textAnchor="middle" fontSize={FONT} fill={COLORS[tone].text}>
        {text}
      </text>
    )}
  </g>
);

/** One row for each name, one square for each comparison and one box for each lookup that ran. */
const OnlyOneLoop2D: React.FC<OnlyOneLoop2DProps> = ({ beat, orientation = 'landscape' }) => {
  const reducedMotion = useReducedMotion();
  const enter = reducedMotion ? undefined : 'ool-enter';
  const { view, texts, squares, lookups, seen, pointer, rings } = drawBeat(beat, orientation);
  // For assistive technology and tests; the drawing itself says it with the title
  const counters = [
    ['comparisons', beat.comparisons],
    ['lookups', beat.lookups],
  ] as const;

  return (
    <svg
      viewBox={`0 0 ${view.width} ${view.height}`}
      className="h-full w-full"
      role="img"
      aria-label={describeBeat(beat)}
      fontFamily="ui-sans-serif, system-ui, Helvetica, Arial, sans-serif"
    >
      <style>{`
        .ool-enter { animation: ool-fade 200ms ease-out both; }
        @keyframes ool-fade { from { opacity: 0; } to { opacity: 1; } }
        @media (prefers-reduced-motion: reduce) { .ool-enter { animation: none; } }
      `}</style>

      {rings.map(({ key, x, y, w, h }) => (
        <rect
          key={key}
          data-ring={key}
          x={x}
          y={y}
          width={w}
          height={h}
          rx={4}
          fill="none"
          stroke={COLORS.focus}
          strokeWidth={2}
        />
      ))}

      {pointer && (
        <path
          data-pointer={beat.current}
          d={`M ${pointer.x} ${pointer.y} L ${pointer.x - 8} ${pointer.y - 5} L ${pointer.x - 8} ${pointer.y + 5} Z`}
          fill={COLORS.focus}
        />
      )}

      {squares.map((cell, i) => {
        const { row, with: earlier } = beat.comparisons![i];
        return (
          <CellBox
            key={cell.key}
            cell={cell}
            name={`cmp-${row}-${earlier}`}
            focused={isFocused(beat, `cmp-${row}-${earlier}`)}
            pale={beat.shot === 'lookups'}
            enter={enter}
          />
        );
      })}
      {lookups.map((cell) => (
        <CellBox
          key={cell.key}
          cell={cell}
          name={`look-${cell.row}`}
          focused={isFocused(beat, `look-${cell.row}`)}
          pale={beat.shot === 'comparisons'}
          enter={enter}
        />
      ))}
      {seen.map((cell) => (
        <CellBox key={cell.key} cell={cell} name="seen" enter={enter} />
      ))}

      {texts.map(({ x, y, text, anchor, code, soft, bold }) => (
        <text
          key={`${x} ${y}`}
          x={x}
          y={y}
          textAnchor={anchor}
          fontSize={FONT}
          fontWeight={bold ? 700 : undefined}
          fontFamily={code ? MONO : undefined}
          fill={soft ? COLORS.inkSoft : COLORS.ink}
        >
          {text}
        </text>
      ))}
      {counters.map(([name, list]) => (
        <text
          key={name}
          data-counter={name}
          {...counterAt(orientation, name)}
          fontSize={BIG}
          fontWeight={700}
          fill={COLORS.ink}
        >
          {counterText(list)}
        </text>
      ))}
    </svg>
  );
};

export default OnlyOneLoop2D;
