/**
 * Where the "What Does a Commit Write?" view puts things: a grid of objects, 3 columns by 4 rows,
 * the same on a desktop and on a phone, with your files to its left or above it. Pure: no React.
 */
import type {
  Cell,
  GitObject,
  ProjectFile,
  Reference,
} from '../../../utils/whatDoesACommitWriteStory';

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Point {
  x: number;
  y: number;
}

export type Orientation = 'landscape' | 'portrait';

/** A card has 12 units of padding, half above and half below, and 16 for each line. */
export const LINE_H = 16;
const PAD = 6;
/** Baseline of a card's line `i`, from the card's top. */
export const lineY = (i: number) => PAD + i * LINE_H + 12;

const COLUMN_W = 132;
/** commit, top tree, folder tree, blob: 3, 3, 2 and 3 lines. */
const ROW_H = [60, 60, 44, 60];

interface Layout {
  view: { width: number; height: number };
  /** Left edge of each object column. */
  columns: number[];
  gridTop: number;
  rowGap: number;
  fileBox: (cell: Cell) => Box;
  /** The two regions' frames, and the baselines of their titles. */
  filesRegion: Box;
  objectsRegion: Box;
  titleY: { files: number; objects: number };
}

const LAYOUTS: Record<Orientation, Layout> = {
  landscape: {
    view: { width: 640, height: 392 },
    columns: [162, 330, 498],
    gridTop: 46,
    rowGap: 32,
    fileBox: ({ col }) => ({ x: 10, y: 46 + col * 100, w: 112, h: 60 }),
    filesRegion: { x: 3, y: 3, w: 126, h: 386 },
    objectsRegion: { x: 153, y: 3, w: 484, h: 386 },
    titleY: { files: 24, objects: 24 },
  },
  portrait: {
    view: { width: 444, height: 490 },
    columns: [8, 156, 304],
    gridTop: 152,
    rowGap: 30,
    fileBox: ({ col }) => ({ x: 8 + col * 148, y: 28, w: COLUMN_W, h: 60 }),
    filesRegion: { x: 2, y: 2, w: 440, h: 104 },
    objectsRegion: { x: 2, y: 112, w: 440, h: 376 },
    titleY: { files: 20, objects: 130 },
  },
};

export const layoutOf = (o: Orientation) => LAYOUTS[o];

export function objectBox(o: Orientation, cell: Cell): Box {
  const { columns, gridTop, rowGap } = LAYOUTS[o];
  const above = ROW_H.slice(0, cell.row).reduce((sum, h) => sum + h + rowGap, 0);
  return { x: columns[cell.col], y: gridTop + above, w: COLUMN_W, h: ROW_H[cell.row] };
}

export const fileBox = (o: Orientation, file: ProjectFile): Box => LAYOUTS[o].fileBox(file.cell);

export interface Arrow {
  from: Point;
  to: Point;
}

/** From the middle of a card's bottom to the middle of a card's top; a parent, side to side. */
export function arrowOf(o: Orientation, ref: Reference, from: GitObject, to: GitObject): Arrow {
  const a = objectBox(o, from.cell);
  const b = objectBox(o, to.cell);
  if (ref.kind === 'parent') {
    const y = a.y + a.h / 2;
    return { from: { x: a.x, y }, to: { x: b.x + b.w + 3, y } };
  }
  return { from: { x: a.x + a.w / 2, y: a.y + a.h }, to: { x: b.x + b.w / 2, y: b.y - 3 } };
}

/** The words around a card, in the gaps between the rows: right or left end, above or below. */
export const aboveY = (b: Box) => b.y - 4;
export const belowY = (b: Box) => b.y + b.h + 12;
