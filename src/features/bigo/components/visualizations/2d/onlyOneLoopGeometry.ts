/**
 * Where the Only One Loop drawing puts things, and its colours. Pure data: no React.
 *
 * One row for each name: the name, one square for each earlier name that it was compared with,
 * and one box for its lookup. The rows are the same in both layouts, and with four names the
 * last four stay empty, so nothing jumps. Only the counters and the shared place below or beside
 * them differ.
 */
import {
  seenText,
  tableRows,
  type Comparison,
  type Lookup,
  type StoryBeat,
} from '../../../utils/onlyOneLoopStory';

export type Orientation = 'landscape' | 'portrait';

export interface Point {
  x: number;
  y: number;
}
export interface Box extends Point {
  w: number;
  h: number;
}

/** No text in the drawing is smaller, so `labelPx` for 12 units covers all of it. */
export const FONT = 12;
/** The two counters. */
export const BIG = 20;

export const COLORS = {
  ink: '#0f172a',
  inkSoft: '#475569',
  comparison: { text: '#1e3a8a', fill: '#dbeafe', line: '#1d4ed8' },
  lookup: { text: '#064e3b', fill: '#d1fae5', line: '#047857' },
  match: { text: '#78350f', fill: '#fef3c7', line: '#b45309' },
  seen: { text: '#0f172a', fill: '#f1f5f9', line: '#475569' },
  focus: '#b45309',
} as const;
export type Tone = 'comparison' | 'lookup' | 'match' | 'seen';

const TITLE: Point = { x: 8, y: 16 };
const HEADINGS_Y = 34;
const COLUMN_NAMES_Y = 52;
const NAMES_X = 22;
const ROW = { y: 62, step: 27, h: 22 };
const SQUARE = { x: 68, step: 30, w: 22 };
const LOOKUP = { x: 286, w: 32 };
const SEEN = { stepX: 56, stepY: 30, w: 50, h: 22, perRow: 4 };
const TABLE_STEP = 24;
/** From a box's top edge to the baseline of the 12-unit text in it. */
const BASELINE = 15;

interface Layout {
  view: { width: number; height: number };
  /** Left edge and baseline of each counter's word; its number stands 24 below. */
  comparisons: Point;
  lookups: Point;
  /** The list or the Set while a function runs, and the table at the end. Never both. */
  shared: { left: number; right: number; y: number; boxesY: number; middle: number };
}

export const LAYOUTS: Record<Orientation, Layout> = {
  landscape: {
    view: { width: 590, height: 284 },
    comparisons: { x: 346, y: 34 },
    lookups: { x: 474, y: 34 },
    shared: { left: 346, right: 584, y: 92, boxesY: 102, middle: 472 },
  },
  portrait: {
    view: { width: 410, height: 460 },
    comparisons: { x: 328, y: 60 },
    lookups: { x: 328, y: 122 },
    shared: { left: 22, right: 388, y: 306, boxesY: 316, middle: 216 },
  },
};

export interface TextAt extends Point {
  text: string;
  anchor: 'start' | 'middle' | 'end';
  /** The function's name stands in the code font. */
  code?: boolean;
  soft?: boolean;
  bold?: boolean;
  size?: number;
}
/** A box with a sign or a word in it, or nothing. */
export interface Cell extends Box {
  key: string;
  /** The row, so that new cells can appear one row after the other. */
  row: number;
  tone: Tone;
  text: string;
}
/** An outline round something in focus that is no cell. */
export interface Ring extends Box {
  key: string;
}
export interface Drawing {
  view: { width: number; height: number };
  texts: TextAt[];
  squares: Cell[];
  lookups: Cell[];
  seen: Cell[];
  /** The triangle at the current name: its tip points at the name. */
  pointer: Point | null;
  rings: Ring[];
}

const rowY = (row: number) => ROW.y + row * ROW.step;

const titleOf = (beat: StoryBeat): Pick<TextAt, 'text' | 'code'> =>
  beat.runs
    ? { text: `${beat.runs}(names)`, code: true }
    : { text: beat.table.length ? 'after both runs' : 'before the first run' };

export function drawBeat(beat: StoryBeat, orientation: Orientation): Drawing {
  const { view, comparisons, lookups, shared } = LAYOUTS[orientation];
  // Signs and column names only with four names: 28 of them would be noise
  const few = beat.names.length === 4;
  const soft = { soft: true, anchor: 'start' } as const;

  const square = ({ row, with: earlier, same }: Comparison): Cell => ({
    // The pair is in the key, so that a square of another list is a new square
    key: `${beat.names[row]} ${beat.names[earlier]} ${row}`,
    row,
    x: SQUARE.x + earlier * SQUARE.step,
    y: rowY(row),
    w: SQUARE.w,
    h: ROW.h,
    tone: same ? 'match' : 'comparison',
    text: few ? (same ? '=' : '≠') : '',
  });
  const lookup = ({ row, found }: Lookup): Cell => ({
    key: `${beat.names[row]} ${row}`,
    row,
    x: LOOKUP.x,
    y: rowY(row),
    w: LOOKUP.w,
    h: ROW.h,
    tone: found ? 'match' : 'lookup',
    text: few ? (found ? 'yes' : 'no') : '',
  });

  const rows = tableRows(beat);
  const lineY = (i: number) => shared.y + i * TABLE_STEP;
  const cells = (y: number, [a, b, c]: readonly string[], style: Partial<TextAt>): TextAt[] => [
    { x: shared.left, y, text: a, anchor: 'start', ...style },
    { x: shared.middle, y, text: b, anchor: 'end', ...style },
    { x: shared.right, y, text: c, anchor: 'end', ...style },
  ];
  const inUse = seenText(beat);

  const texts: TextAt[] = [
    { ...TITLE, ...titleOf(beat), anchor: 'start', bold: true },
    { x: NAMES_X, y: HEADINGS_Y, text: 'name', ...soft },
    { x: SQUARE.x, y: HEADINGS_Y, text: 'compared with', ...soft },
    { x: LOOKUP.x, y: HEADINGS_Y, text: 'lookup', ...soft },
    ...(few
      ? beat.names.slice(0, -1).map((text, i): TextAt => ({
          x: SQUARE.x + i * SQUARE.step + SQUARE.w / 2,
          y: COLUMN_NAMES_Y,
          text,
          anchor: 'middle',
          soft: true,
        }))
      : []),
    ...beat.names.map((text, row): TextAt => ({
      x: NAMES_X,
      y: rowY(row) + BASELINE,
      text,
      anchor: 'start',
      bold: row === beat.current,
    })),
    { ...comparisons, text: 'comparisons', ...soft },
    { ...lookups, text: 'lookups', ...soft },
    ...(inUse ? [{ x: shared.left, y: shared.y, text: inUse, ...soft }] : []),
    ...(rows.length
      ? cells(lineY(0), ['names', 'comparisons', 'lookups'], { soft: true }).concat(
          rows.flatMap(({ cells: row }, i) => cells(lineY(i + 1), row, {}))
        )
      : []),
  ];

  const around = (key: string, first: number, last: number): Ring => ({
    key,
    x: shared.left - 6,
    y: lineY(first + 1) - 14,
    w: shared.right - shared.left + 11,
    h: (last - first) * TABLE_STEP + 20,
  });
  const nameRing = (key: string, first: number, last: number): Ring => ({
    key,
    x: NAMES_X - 4,
    y: rowY(first),
    w: 40,
    h: rowY(last) - rowY(first) + ROW.h,
  });
  const rings = beat.focus.flatMap((key): Ring[] => {
    const [kind, n] = key.split('-');
    if (key === 'names') return [nameRing(key, 0, beat.names.length - 1)];
    if (kind === 'name') return [nameRing(key, Number(n), Number(n))];
    if (key === 'comparisons' || key === 'lookups') {
      const at = { comparisons, lookups }[key];
      return [{ key, x: at.x - 5, y: at.y - 13, w: key === 'lookups' ? 60 : 82, h: 46 }];
    }
    const at = rows.findIndex((row) => row.key === key);
    if (at >= 0) return [around(key, at, at)];
    if (key === 'classes') return [around(key, rows.length - 2, rows.length - 1)];
    return []; // a square or a lookup: its own outline is the focus
  });

  return {
    view,
    texts,
    squares: (beat.comparisons ?? []).map(square),
    lookups: (beat.lookups ?? []).map(lookup),
    seen: (beat.seen ?? []).map((text, i) => ({
      key: `${text} ${i}`,
      row: 0,
      x: shared.left + (i % SEEN.perRow) * SEEN.stepX,
      y: shared.boxesY + Math.floor(i / SEEN.perRow) * SEEN.stepY,
      w: SEEN.w,
      h: SEEN.h,
      tone: 'seen',
      text,
    })),
    pointer: beat.current === null ? null : { x: 16, y: rowY(beat.current) + ROW.h / 2 },
    rings,
  };
}

/** Left edge and baseline of a counter's number. */
export const counterAt = (orientation: Orientation, counter: 'comparisons' | 'lookups'): Point => {
  const { x, y } = LAYOUTS[orientation][counter];
  return { x, y: y + 24 };
};
