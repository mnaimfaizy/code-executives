/**
 * Where the How Many Pages Does It Read? drawing puts things, and its colours. Pure data: no
 * React.
 *
 * The index stands above the table: its top page, two middle pages and six bottom pages, then
 * the 12 table pages in two rows of six. The phone's drawing is the same picture, narrower.
 */
import { vizPalette } from '../../../../../shared/viz/palette';
import {
  counterText,
  pageNumber,
  pathLinks,
  type BottomPage,
  type PageId,
  type PageLink,
  type StoryBeat,
  type UpperPage,
} from '../../../utils/howManyPagesDoesItReadStory';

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
/** A character of the code font, in Menlo and DejaVu Sans Mono. */
export const MONO_CHAR = 0.6021 * FONT;

/** The strip at the top of an index page, and the heading of a table page. Filled once read. */
const STRIP_H = 6;
export const HEADING_H = 16;
const UPPER_H = 26;
const BOTTOM_H = 104;
/** From one entry of a bottom page to the next. */
const ENTRY = 16;
const TOP_Y = 6;
const MIDDLE_Y = 59;
const BOTTOM_Y = 112;
/** The free band between index and table is 44 high. */
const TABLE_Y = BOTTOM_Y + BOTTOM_H + 44;
const GAP = 6;
const COLUMNS = 6;

interface Distances {
  view: { width: number; height: number };
  margin: number;
  topW: number;
  middleW: number;
  /** Bottom pages and table pages. */
  pageW: number;
  tableH: number;
  /** The numbers of a table page: side by side, or below each other. */
  stacked: boolean;
  /** Between an entry's number and its page: `125 page 1`, `125 p1`. */
  pageWord: string;
}

export const LAYOUTS: Record<Orientation, Distances> = {
  landscape: {
    view: { width: 590, height: 352 },
    margin: 6,
    topW: 80,
    middleW: 104,
    pageW: 91,
    tableH: 40,
    stacked: false,
    pageWord: ' page ',
  },
  portrait: {
    view: { width: 410, height: 416 },
    margin: 4,
    topW: 66,
    middleW: 92,
    pageW: 62,
    tableH: 72,
    stacked: true,
    pageWord: ' p',
  },
};

/** A line of text in the code font. */
export interface TextLine extends Point {
  text: string;
  anchor: 'start' | 'middle' | 'end';
}

/** A number on a page, with the frame that marks it. */
export interface PageNumber extends TextLine {
  /** `bottom.5.125`, as in a beat's focus. */
  id: string;
  key: number;
  frame: Box;
}

export interface PageDrawing extends Box {
  id: PageId;
  kind: 'index' | 'table';
  headingH: number;
  /** `page 1`, on a table page. */
  heading?: TextLine;
  numbers: PageNumber[];
}

export interface Arrow {
  link: PageLink;
  /** Corners of the line, start to end. The head is at the last one. */
  points: Point[];
}

export interface Bar extends Box {
  id: string;
  label: TextLine;
}

export interface Drawing {
  view: { width: number; height: number };
  pages: PageDrawing[];
  arrows: Arrow[];
  /** Names of the two parts, and the counter. */
  names: TextLine[];
  counter: TextLine[];
  /** The place of the index while there is none. */
  noIndex?: Box & { label: TextLine };
  growth: { heading: TextLine; bars: [Bar, Bar] }[];
}

const line = (text: string, x: number, y: number, anchor: TextLine['anchor'] = 'start') => ({
  text,
  x,
  y,
  anchor,
});

function upperPage(page: UpperPage, x: number, y: number, w: number): PageDrawing {
  const share = w / page.branches.length;
  return {
    id: page.id,
    kind: 'index',
    x,
    y,
    w,
    h: UPPER_H,
    headingH: STRIP_H,
    numbers: page.branches.map(({ firstKey }, i) => {
      const middle = x + (i + 0.5) * share;
      return {
        ...line(String(firstKey), middle, y + 20, 'middle'),
        id: `${page.id}.${firstKey}`,
        key: firstKey,
        frame: { x: middle - 13, y: y + 8.5, w: 26, h: 15 },
      };
    }),
  };
}

function bottomPage(page: BottomPage, x: number, y: number, at: Distances): PageDrawing {
  return {
    id: page.id,
    kind: 'index',
    x,
    y,
    w: at.pageW,
    h: BOTTOM_H,
    headingH: STRIP_H,
    numbers: page.entries.map(({ key, tablePage }, i) => {
      const baseline = y + 18.5 + i * ENTRY;
      return {
        ...line(`${key}${at.pageWord}${pageNumber(tablePage)}`, x + 5.5, baseline),
        id: `${page.id}.${key}`,
        key,
        frame: { x: x + 3, y: baseline - 11.5, w: at.pageW - 6, h: 15 },
      };
    }),
  };
}

function tablePage(
  page: StoryBeat['table'][number],
  x: number,
  y: number,
  at: Distances
): PageDrawing {
  return {
    id: page.id,
    kind: 'table',
    x,
    y,
    w: at.pageW,
    h: at.tableH,
    headingH: HEADING_H,
    heading: line(`page ${pageNumber(page.id)}`, x + at.pageW / 2, y + 12.5, 'middle'),
    numbers: page.rows.map((key, i) => {
      const middle = at.stacked ? x + at.pageW / 2 : x + 16.5 + i * 29;
      const baseline = at.stacked ? y + 31 + i * 17 : y + 32.5;
      return {
        ...line(String(key), middle, baseline, 'middle'),
        id: `${page.id}.${key}`,
        key,
        frame: { x: middle - 13, y: baseline - 11.5, w: 26, h: 15 },
      };
    }),
  };
}

/** The last beat: a group for each size of the table, with its two bars to one scale. */
function growthBars(beat: StoryBeat, at: Distances): Drawing['growth'] {
  const growth = beat.growth ?? [];
  const most = Math.max(...growth.map((g) => g.scan));
  const full = at.view.width - 2 * at.margin;
  const group = at.view.height / 3;
  return growth.map(({ rows, scan, lookup }, i) => {
    const top = i * group + (group - 98) / 2;
    const bar = (name: string, pages: number, y: number): Bar => ({
      id: `growth.${rows}.${name}`,
      x: at.margin,
      y: y + 5,
      w: (full * pages) / most,
      h: 14,
      label: line(`${name}: ${pages}`, at.margin, y),
    });
    return {
      heading: line(`${rows} rows`, at.margin, top + 11),
      bars: [bar('full scan', scan, top + 32), bar('lookup', lookup, top + 72)],
    };
  });
}

export function drawBeat(beat: StoryBeat, orientation: Orientation): Drawing {
  const at = LAYOUTS[orientation];
  const { width } = at.view;
  if (beat.growth)
    return {
      view: at.view,
      pages: [],
      arrows: [],
      names: [],
      counter: [],
      growth: growthBars(beat, at),
    };

  const columnX = (column: number) => at.margin + column * (at.pageW + GAP);
  const right = columnX(COLUMNS - 1) + at.pageW;
  const pages: PageDrawing[] = [];
  if (beat.index) {
    const { top, middle, bottom } = beat.index;
    pages.push(
      upperPage(top, (width - at.topW) / 2, TOP_Y, at.topW),
      // Above the second and the fifth column
      ...middle.map((page, i) =>
        upperPage(page, columnX(1 + 3 * i) + (at.pageW - at.middleW) / 2, MIDDLE_Y, at.middleW)
      ),
      ...bottom.map((page, i) => bottomPage(page, columnX(i), BOTTOM_Y, at))
    );
  }
  pages.push(
    ...beat.table.map((page, i) =>
      tablePage(
        page,
        columnX(i % COLUMNS),
        TABLE_Y + Math.floor(i / COLUMNS) * (at.tableH + GAP),
        at
      )
    )
  );

  const pageAt = new Map(pages.map((page) => [page.id, page]));
  const arrows = pathLinks(beat).map((link): Arrow => {
    const from = pageAt.get(link.from)!;
    const to = pageAt.get(link.to)!;
    if (link.kind === 'next') {
      // Under the two pages: the gap between them is too narrow for an arrow
      const y = from.y + from.h;
      const [a, b] = [from.x + from.w - 14, to.x + 14];
      return {
        link,
        points: [
          { x: a, y },
          { x: a, y: y + 13 },
          { x: b, y: y + 13 },
          { x: b, y },
        ],
      };
    }
    const number = from.numbers.find((n) => n.key === link.key)!;
    const x = link.kind === 'branch' ? number.x : from.x + from.w / 2;
    return {
      link,
      points: [
        { x, y: from.y + from.h },
        { x: to.x + to.w / 2, y: to.y },
      ],
    };
  });

  const indexCount = pages.filter((page) => page.kind === 'index').length;
  const area = {
    x: at.margin,
    y: MIDDLE_Y,
    w: right - at.margin,
    h: BOTTOM_Y + BOTTOM_H - MIDDLE_Y,
  };
  return {
    view: at.view,
    pages,
    arrows,
    names: [
      ...(indexCount ? [line(`index: ${indexCount} pages`, at.margin, 16)] : []),
      line(`table: ${beat.table.length} pages`, right, TABLE_Y - 8, 'end'),
    ],
    counter: counterText(beat).map((text, i) => line(text, right, 16 + i * 16, 'end')),
    ...(indexCount
      ? {}
      : {
          noIndex: {
            ...area,
            label: line('no index yet', width / 2, area.y + area.h / 2 + 4, 'middle'),
          },
        }),
    growth: [],
  };
}

const P = vizPalette.light;

/** Every text holds 4.5:1 on what it is written on. */
export const COLORS = {
  surface: P.surface,
  ink: P.text.primary,
  inkSoft: P.text.secondary,
  arrow: P.reference.stroke,
  focus: P.focus,
  onFocus: P.text.onFocus,
  framed: '#fef3c7',
  /** `read` is the outline and the heading of a page that has been read. */
  index: { fill: '#ffffff', heading: P.object.fill, stroke: P.object.stroke, read: '#047857' },
  table: {
    fill: '#ffffff',
    heading: P.array.fill,
    stroke: P.array.stroke,
    read: '#0369a1',
  },
  onRead: '#ffffff',
  empty: '#94a3b8',
} as const;
