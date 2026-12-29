/**
 * Where the Which Row Is Which? drawing puts things, and its colours. Pure data: no React.
 *
 * Three columns in both layouts: the new elements, the fibers and the page. A row of the drawing
 * is 66 units high, and the page column has five of them, so that a row which React moves to the
 * end has a place to go and the others stay where they are.
 */
import { vizPalette } from '../../../../../shared/viz/palette';
import {
  fiberNote,
  isTouched,
  matches,
  operationText,
  type PageRow,
  type RowElement,
  type RowFiber,
  type StoryBeat,
} from '../../../utils/whichRowIsWhichStory';
import { rowsAt } from '../whichRowIsWhichMotion';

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

export const PLACES = 5;
const ROW = 66;
const TOP = 32;
const HEADING_Y = 15;
const HEIGHTS = { element: 42, fiber: 58, li: 34 } as const;
/** Baselines of the lines in a box, from its top. */
export const LINES = { element: [17, 34], fiber: [16, 33, 50], li: 21.5 } as const;
/** Text starts this far from a box's left edge. */
export const PAD = 8;
/** The like button in an `<li>`, from its right and top edge. */
export const BUTTON = { w: 26, h: 22, right: 6, top: 6 } as const;
/** The `<li>` stands this far inside the page column. */
const LI_INSET = 5;
/** The list of changes, under the first two columns. */
const CHANGES = { title: 268, first: 289, line: 18 } as const;

interface Columns {
  view: { width: number; height: number };
  element: { x: number; w: number };
  fiber: { x: number; w: number };
  page: { x: number; w: number };
}

export const LAYOUTS: Record<Orientation, Columns> = {
  landscape: {
    view: { width: 590, height: 374 },
    element: { x: 6, w: 140 },
    fiber: { x: 222, w: 140 },
    page: { x: 438, w: 146 },
  },
  portrait: {
    view: { width: 410, height: 374 },
    element: { x: 4, w: 98 },
    fiber: { x: 150, w: 106 },
    page: { x: 302, w: 104 },
  },
};

const P = vizPalette.light;

export const COLORS = {
  ink: P.text.primary,
  inkSoft: P.text.secondary,
  element: { fill: P.array.fill, stroke: P.array.stroke },
  fiber: { fill: P.object.fill, stroke: P.object.stroke },
  li: { fill: '#ffffff', stroke: P.reference.stroke, button: '#f1f5f9' },
  column: { fill: '#f8fafc', stroke: '#94a3b8' },
  /** Element to fiber, and fiber to `<li>`. */
  match: P.reference.stroke,
  owns: P.object.stroke,
  focus: P.focus,
  onFocus: P.text.onFocus,
  marked: '#fef3c7',
} as const;

export interface TextLine extends Point {
  text: string;
}
export interface ElementBox extends Box {
  element: RowElement;
}
export interface FiberBox extends Box {
  fiber: RowFiber;
  note?: string;
}
export interface PageBox extends Box {
  row: PageRow;
  /** 1 when the name can be read; less while React writes a new one. */
  nameOpacity: number;
  /** On its way to another place. */
  moving: boolean;
}
export interface Link {
  id: string;
  from: Point;
  to: Point;
  /** Both ends belong to what the beat is about. */
  lit: boolean;
}

export interface Drawing {
  view: { width: number; height: number };
  headings: TextLine[];
  elements: ElementBox[];
  fibers: FiberBox[];
  column: Box;
  /** The places on the page with no row in them. */
  empty: Box[];
  /** In drawing order: a row on its way comes last, on top of the others. */
  page: PageBox[];
  matches: Link[];
  owns: Link[];
  changes: TextLine[];
}

const centerOf = (row: number) => TOP + ROW * (row + 0.5);
const middle = ({ y, h }: Box) => y + h / 2;

/** The drawing of a beat. `passed` is how many of its changes to the page have happened. */
export function drawBeat(
  beat: StoryBeat,
  orientation: Orientation,
  passed = beat.operations.length
): Drawing {
  const { view, element, fiber, page } = LAYOUTS[orientation];

  const elements = beat.elements.map((e) => ({
    element: e,
    ...{ x: element.x, w: element.w, h: HEIGHTS.element },
    y: centerOf(e.row) - HEIGHTS.element / 2,
  }));
  const fibers = beat.fibers.map((f) => ({
    fiber: f,
    note: fiberNote(beat, f),
    ...{ x: fiber.x, w: fiber.w, h: HEIGHTS.fiber },
    y: centerOf(f.row) - HEIGHTS.fiber / 2,
  }));
  const liBox = { x: page.x + LI_INSET, w: page.w - 2 * LI_INSET, h: HEIGHTS.li };
  const rows = rowsAt(beat, passed)
    .map(({ row, place, way, nameOpacity }) => ({
      ...liBox,
      y: centerOf(place) - HEIGHTS.li / 2,
      row,
      nameOpacity,
      moving: way > 0 && way < 1,
    }))
    .sort((a, b) => Number(a.moving) - Number(b.moving));

  const taken = rows.filter(({ moving }) => !moving).map(({ row }) => row.place);
  const empty = Array.from({ length: PLACES }, (_, place) => place)
    .filter((place) => !taken.includes(place))
    .map((place) => ({ ...liBox, y: centerOf(place) - HEIGHTS.li / 2 }));

  return {
    view,
    headings: [
      { text: 'new elements', x: element.x, y: HEADING_Y },
      { text: 'fibers', x: fiber.x, y: HEADING_Y },
      { text: 'page: <ul>', x: page.x, y: HEADING_Y },
    ],
    elements,
    fibers,
    column: { x: page.x, y: TOP - 6, w: page.w, h: PLACES * ROW + 12 },
    empty,
    page: rows,
    matches: matches(beat).map(({ element: e, fiber: f }) => ({
      id: `${e.id}>${f.id}`,
      from: { x: element.x + element.w, y: centerOf(e.row) },
      to: { x: fiber.x, y: centerOf(f.row) },
      lit: isTouched(beat, e.id) && isTouched(beat, f.id),
    })),
    owns: beat.fibers.map((f) => ({
      id: `${f.id}>${f.li}`,
      from: { x: fiber.x + fiber.w, y: centerOf(f.row) },
      to: { x: liBox.x, y: middle(rows.find(({ row }) => row.id === f.li)!) },
      lit: isTouched(beat, f.id) && isTouched(beat, f.li),
    })),
    changes: [
      { text: 'changes to the page', x: element.x, y: CHANGES.title },
      ...(beat.operations.length
        ? beat.operations.map((operation, i) => `${i + 1}. ${operationText(beat, operation)}`)
        : ['none yet']
      ).map((text, i) => ({ text, x: element.x, y: CHANGES.first + i * CHANGES.line })),
    ],
  };
}
