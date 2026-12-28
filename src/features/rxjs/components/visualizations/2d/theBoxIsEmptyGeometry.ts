/**
 * Where "The box is empty" draws what: six lines from top to bottom, time from left to right. The
 * boxes stand on their time, so nothing ever moves to another place. Pure: no React.
 *
 * All text is 12 units, which is 10px or more at every page width (see the section's test).
 */
import {
  LINES,
  boxText,
  isFocused,
  sameMoment,
  stopReason,
  type LineId,
  type Moment,
  type StoryBeat,
} from '../../../utils/theBoxIsEmptyStory';

export type Orientation = 'desktop' | 'phone';

export const TEXT_SIZE = 12;
/** A character of the code font, in units: 0.61em. */
export const MONO_CHAR = 0.61 * TEXT_SIZE;
export const BOX_H = 24;
/** Half the width of the band under `now`. */
export const BAND_HALF = 13;

export interface Layout {
  width: number;
  height: number;
  /** x of 0 ms, and the units for 1 ms. */
  x0: number;
  perMs: number;
  y: Record<LineId, number>;
  /** Baselines of the two rows of the reason under a filtered text. */
  reasonY: readonly [number, number];
  /** Where the name of a line stands: x, and how far below the line's y its baseline is. */
  name: { x: number; dy: number };
  /** Right edge of the search box text and of `open`. */
  right: number;
}

const lineYs = (...ys: number[]) =>
  Object.fromEntries(LINES.map((line, i) => [line, ys[i]])) as Record<LineId, number>;

/** One layout per screen, the same on every beat, so no box moves. */
export const LAYOUTS: Record<Orientation, Layout> = {
  desktop: {
    width: 590,
    height: 348,
    x0: 116,
    perMs: 0.572,
    y: lineYs(72, 108, 144, 218, 268, 318),
    reasonY: [171, 185],
    name: { x: 6, dy: 4 },
    right: 584,
  },
  phone: {
    width: 410,
    height: 388,
    x0: 28,
    perMs: 0.445,
    y: lineYs(70, 114, 158, 236, 286, 336),
    reasonY: [185, 199],
    name: { x: 4, dy: -18 },
    right: 406,
  },
};

export const NOW_Y = 14;
export const AXIS_Y = 30;
/** `search box: …` and `open` stand above their line, like a line's name on a phone. */
const ABOVE = 18;
/** The due time stands closer to its line. */
const DUE_ABOVE = 17;

/** The shared palette has no roles for a value in time or a search. On white. */
export const COLORS = {
  value: { text: '#0f172a', fill: '#f1f5f9', line: '#475569' },
  rx: { text: '#1e3a8a', fill: '#dbeafe', line: '#1d4ed8' },
  rxjs: { text: '#581c87', fill: '#f3e8ff', line: '#7e22ce' },
  stopped: '#be123c',
  quiet: '#475569',
  now: '#92400e',
  band: '#fef3c7',
  focus: '#b45309',
} as const;

export const NAMES: Record<LineId, string> = {
  typed: 'typed',
  mapped: 'after map',
  filtered: 'after filter',
  'search-rx': 'search for rx',
  'search-rxjs': 'search for rxjs',
  output: 'output',
};

export const quoted = (text: string): string => `'${text}'`;
export const boxWidth = (text: string): number => quoted(text).length * MONO_CHAR + 10;
export const xAt = (layout: Layout, at: number): number => layout.x0 + at * layout.perMs;

/** How far each thing reaches above and below its line, for the thin lines between them. */
const HALF: Record<Moment['kind'], number> = {
  value: BOX_H / 2,
  answered: BOX_H / 2,
  'filtered-out': 9,
  started: 4,
  stopped: 8,
};

export interface DrawnText {
  key: string;
  x: number;
  y: number;
  anchor: 'start' | 'middle' | 'end';
  /** In the page's font. */
  text: string;
  /** Behind `text`, in the code font. */
  code?: string;
  color: string;
  bold?: boolean;
}

export interface DrawnBox {
  id: string;
  x: number;
  y: number;
  width: number;
  text: string;
  colors: { text: string; fill: string; line: string };
  focused: boolean;
}

export interface DrawnSearch {
  id: 'search-rx' | 'search-rxjs';
  y: number;
  from: number;
  /** Where the solid stroke ends: at `now`, or at the end of the search. */
  to: number;
  /** Where the dashes end, while it runs. */
  due?: number;
  stoppedAt?: number;
  color: string;
}

export interface DrawnFrame {
  key: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Everything one beat draws, in units of the layout's `viewBox`. */
export interface Drawing {
  layout: Layout;
  now: number;
  texts: DrawnText[];
  boxes: DrawnBox[];
  crosses: { id: string; x: number; y: number; focused: boolean }[];
  searches: DrawnSearch[];
  /** The thin lines between things that stand at the same time. */
  links: { key: string; x: number; from: number; to: number }[];
  /** The thick outlines around a focused search or line. */
  frames: DrawnFrame[];
}

const TICKS = [0, 100, 200, 300, 400, 500, 600, 700];

export function drawingOf(beat: StoryBeat, orientation: Orientation): Drawing {
  const layout = LAYOUTS[orientation];
  const { y, right } = layout;
  const x = (at: number) => xAt(layout, at);

  const texts: DrawnText[] = [
    ...TICKS.map((at): DrawnText => ({
      key: `tick-${at}`,
      x: x(at),
      y: AXIS_Y,
      anchor: 'middle',
      text: String(at),
      color: COLORS.quiet,
    })),
    { key: 'ms', x: x(700) + 16, y: AXIS_Y, anchor: 'start', text: 'ms', color: COLORS.quiet },
    ...LINES.map((line): DrawnText => ({
      key: `name-${line}`,
      x: layout.name.x,
      y: y[line] + layout.name.dy,
      anchor: 'start',
      text: NAMES[line],
      color: COLORS.quiet,
    })),
    {
      key: 'search-box',
      x: right,
      y: y.typed - ABOVE,
      anchor: 'end',
      text: 'search box: ',
      code: quoted(boxText(beat)),
      color: COLORS.value.text,
    },
    {
      key: 'open',
      x: right,
      y: y.output - ABOVE,
      anchor: 'end',
      text: 'open',
      color: COLORS.quiet,
    },
  ];

  const boxes: DrawnBox[] = beat.values.map((v) => ({
    id: v.id,
    x: x(v.at),
    y: y[v.line],
    width: boxWidth(v.text),
    text: quoted(v.text),
    colors: v.line === 'output' ? COLORS.rxjs : COLORS.value,
    focused: isFocused(beat, v.id),
  }));

  const crosses = beat.filteredOut.map((s) => {
    const [count, word] = stopReason(s.text).split(/(?<=,) /);
    texts.push(
      ...[count, word].map((text, row): DrawnText => ({
        key: `reason-${s.at}-${row}`,
        x: x(s.at),
        y: layout.reasonY[row],
        anchor: 'middle',
        text,
        color: COLORS.stopped,
        bold: row === 1,
      }))
    );
    return { id: s.id, x: x(s.at), y: y.filtered, focused: isFocused(beat, s.id) };
  });

  const frames: DrawnFrame[] = [];
  const searches = beat.searches.map((s): DrawnSearch => {
    const colors = s.id === 'search-rx' ? COLORS.rx : COLORS.rxjs;
    const lineY = y[s.id];
    let end = x(s.dueAt) + 8;
    if (!s.end) {
      texts.push({
        key: `due-${s.id}`,
        x: x(s.dueAt),
        y: lineY - DUE_ABOVE,
        anchor: 'middle',
        text: `due at ${s.dueAt} ms`,
        color: COLORS.quiet,
      });
    } else if (s.end.reason === 'stopped') {
      end = x(s.end.at) + 7;
      texts.push({
        key: `stopped-${s.id}`,
        x: x(s.end.at) + 13,
        y: lineY + 4,
        anchor: 'start',
        text: 'stopped',
        color: COLORS.stopped,
        bold: true,
      });
    } else {
      const text = `answer for ${s.term}`;
      end = x(s.end.at) + boxWidth(text) / 2;
      boxes.push({
        id: `${s.id}-answer`,
        x: x(s.end.at),
        y: lineY,
        width: boxWidth(text),
        text: quoted(text),
        colors,
        focused: isFocused(beat, s.id),
      });
    }
    if (isFocused(beat, s.id)) {
      const left = x(s.startedAt) - 9;
      frames.push({
        key: s.id,
        x: left,
        y: lineY - BOX_H / 2,
        width: end - left,
        height: BOX_H,
      });
    }
    return {
      id: s.id,
      y: lineY,
      from: x(s.startedAt),
      to: x(s.end?.at ?? beat.now),
      due: s.end ? undefined : x(s.dueAt),
      stoppedAt: s.end?.reason === 'stopped' ? x(s.end.at) : undefined,
      color: colors.line,
    };
  });
  if (isFocused(beat, 'output')) {
    const left = layout.x0 - 9;
    frames.push({
      key: 'output',
      x: left,
      y: y.output - BOX_H / 2 - 1,
      width: right + 2 - left,
      height: BOX_H + 2,
    });
  }

  const links = TICKS.flatMap((at) => {
    const moments = sameMoment(beat, at);
    return moments.slice(1).map((lower, i) => {
      const upper = moments[i];
      return {
        key: `${at}-${upper.line}-${lower.line}`,
        x: x(at),
        from: y[upper.line] + HALF[upper.kind],
        to: y[lower.line] - HALF[lower.kind],
      };
    });
  });

  return { layout, now: x(beat.now), texts, boxes, crosses, searches, links, frames };
}
