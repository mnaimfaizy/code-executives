import {
  getReferences,
  slotKey,
  type Cell,
  type HeapObject,
  type HeapSpace,
  type Placed,
  type Reference,
} from '../../../snapshot';
import { FRAME_GAP, FRAME_HEADER, boxHeight, slotY, stackHeight, type Box } from './stackGeometry';
import { OBJ_W, lanes, type StackHeapDrawing } from './heapGeometry';
import type { PlacedSnapshot } from './types';

/*
 * Geometry of the portrait stack-and-heap drawing, for phones: the call stack above the heap,
 * and the heap two columns wide. Pure data, so it is tested without a DOM.
 *
 * Everything that must not move from beat to beat (the drawing's size, the height of each line of
 * the heap, the lane each arrow runs in) is decided once, from all of a story's beats, by
 * `portraitPlan`. `portraitDrawing` then places one beat on that plan.
 *
 *     2    36        216    252       432 442
 *     | L  | column 0 |  G  | column 1 | |      L = left margin, G = gutter
 *
 * Frames stand in column 0, so an arrow between the stack and the heap runs down the left margin
 * for column 0 and down the gutter for column 1. Titles start at column 0's left edge: no title
 * reaches into either channel.
 */

/** Narrow enough for 12-unit labels at 10px in the 372px a 390px page gives the drawing. */
export const PORTRAIT_W = 444;
const EDGE = 2;
const COL0 = 36;
const COL1 = 252;
const COL0_RIGHT = COL0 + OBJ_W;

const PANEL_TOP = 4;
/** A region's title baseline, below the region's top edge. */
const TITLE_BASELINE = 20;
const STACK_HEAD = 32;
const STACK_FOOT = 12;
const REGION_GAP = 8;
/** From the heap's top edge to its first line: the title, and room for a return arc under it. */
const HEAP_HEAD = 54;
const HEAP_FOOT = 14;
/** Between two lines of the heap: room for a vertical arrow and its head. */
const LINE_GAP = 40;
/** The least a line takes, so a heap with nothing in it is still a heap. */
const MIN_LINE = boxHeight([]);

/* A heap split into spaces: one band per space, its label and tags above its lines. */
const SPACES_HEAD = 30;
const BAND_INSET = 3;
const BAND_HEAD = 30;
const BAND_LABEL_BASELINE = 18;
const BAND_LINE_GAP = 24;
const BAND_FOOT = 10;
const BAND_GAP = 6;

/**
 * Lanes, best first. They are `LANE_GAP` apart, and each leaves its arrow a last run of at least
 * 15 units, so the head is drawn on a straight line and not on the corner. In the gutter, arrows
 * to the right keep to the left half and arrows to the left to the right half: two that leave
 * facing slots at the same height then never run over each other.
 */
const LANE_GAP = 6;
const LANES = {
  margin: [21, 15, 9],
  right: [231, 225, 237],
  left: [243, 237, 231],
} as const;
const CORNER = 4;
/** Where an arrow meets its target, below the target's top edge. Facing heads never line up. */
const LANDING = { margin: FRAME_HEADER / 2, right: 20, left: 10 } as const;
type Lane = keyof typeof LANES;

/** A mutual pair one above the other: each arrow stands this far from the middle. */
const MUTUAL_OFFSET = 28;
/** A mutual pair side by side: the way back arcs over the gutter, as in the landscape drawing. */
const RETURN_INSET = 40;
const RETURN_RISE = 36;

/** What is the same on every beat of a story drawn in portrait. */
export interface PortraitPlan {
  width: number;
  height: number;
  stack: Box;
  heap: Box;
  /** Where an authored cell stands in the two-column heap. */
  place: (cell: Cell) => Cell;
  /** Top edge of each line of the heap. */
  lineY: number[];
  /** One band per heap row of a heap split into spaces. */
  bands: Map<number, Box>;
  /** The lane of each arrow that needs one, by `arrowKey`. */
  lanes: Map<string, number>;
}

const arrowKey = (ref: Reference) => `${ref.from}>${ref.to}`;

const max = (values: number[], least: number) => values.reduce((a, b) => Math.max(a, b), least);

/** Lays out a story's beats once: the same plan serves every one of them. */
export function portraitPlan(beats: readonly PlacedSnapshot[]): PortraitPlan {
  const objects = beats.flatMap((beat) => beat.objects);
  const spaces = beats.find((beat) => beat.spaces?.length)?.spaces ?? [];
  const cols = max(
    objects.map((o) => o.cell.col + 1),
    1
  );
  const rows = max(
    [...objects.map((o) => o.cell.row + 1), ...spaces.map((space) => space.row + 1)],
    1
  );
  const { place, lineCount } = heapPlacement(objects, spaces, cols, rows);

  const lineH = Array.from({ length: lineCount }, () => MIN_LINE);
  for (const o of objects) {
    const line = place(o.cell).row;
    lineH[line] = Math.max(lineH[line], boxHeight(o.slots));
  }

  const width = PORTRAIT_W - 2 * EDGE;
  const frames =
    max(
      beats.map((beat) => stackHeight(beat.frames)),
      FRAME_GAP
    ) - FRAME_GAP;
  const stack = { x: EDGE, y: PANEL_TOP, w: width, h: STACK_HEAD + frames + STACK_FOOT };
  const heapY = stack.y + stack.h + REGION_GAP;

  const lineY: number[] = [];
  const bands = new Map<number, Box>();
  let y = heapY + (spaces.length > 0 ? SPACES_HEAD : HEAP_HEAD);
  if (spaces.length > 0) {
    for (let row = 0; row < rows; row++) {
      const top = y;
      const first = place({ col: 0, row }).row;
      const next = row + 1 < rows ? place({ col: 0, row: row + 1 }).row : lineCount;
      y += BAND_HEAD;
      for (let line = first; line < next; line++) {
        if (line > first) y += BAND_LINE_GAP;
        lineY.push(y);
        y += lineH[line];
      }
      y += BAND_FOOT;
      bands.set(row, { x: EDGE + BAND_INSET, y: top, w: width - 2 * BAND_INSET, h: y - top });
      y += BAND_GAP;
    }
  } else {
    for (const h of lineH) {
      lineY.push(y);
      y += h + LINE_GAP;
    }
    y += HEAP_FOOT - LINE_GAP;
  }

  const plan: PortraitPlan = {
    width: PORTRAIT_W,
    height: y + PANEL_TOP,
    stack,
    heap: { x: EDGE, y: heapY, w: width, h: y - heapY },
    place,
    lineY,
    bands,
    lanes: new Map(),
  };
  return { ...plan, lanes: assignLanes(beats, plan) };
}

/**
 * Two columns out of the authored ones. A heap of up to two columns keeps its cells, and a wide,
 * low one is turned on its side, so its rows become the columns. Otherwise a row wraps: its third
 * column starts another line. A space always wraps, so it stays one band.
 */
function heapPlacement(
  objects: readonly Placed<HeapObject>[],
  spaces: readonly HeapSpace[],
  cols: number,
  rows: number
): { place: (cell: Cell) => Cell; lineCount: number } {
  if (spaces.length === 0) {
    if (cols <= 2) return { place: (cell) => cell, lineCount: rows };
    if (rows <= 2) return { place: ({ col, row }) => ({ col: row, row: col }), lineCount: cols };
  }
  const firstLine: number[] = [];
  let lineCount = 0;
  for (let row = 0; row < rows; row++) {
    firstLine.push(lineCount);
    lineCount += max(
      objects.filter((o) => o.cell.row === row).map((o) => Math.floor(o.cell.col / 2) + 1),
      1
    );
  }
  return {
    place: ({ col, row }) => ({ col: col % 2, row: firstLine[row] + Math.floor(col / 2) }),
    lineCount,
  };
}

/** Where one beat's frames and objects stand. */
function boxesOf(snapshot: PlacedSnapshot, plan: PortraitPlan) {
  const frames = new Map<string, Box>();
  let bottom = plan.stack.y + plan.stack.h - STACK_FOOT;
  for (const f of snapshot.frames) {
    const h = boxHeight(f.slots);
    frames.set(f.id, { x: COL0, y: bottom - h, w: OBJ_W, h });
    bottom -= h + FRAME_GAP;
  }
  const objects = new Map<string, Box>();
  for (const o of snapshot.objects) {
    const { col, row } = plan.place(o.cell);
    objects.set(o.id, {
      x: col === 0 ? COL0 : COL1,
      y: plan.lineY[row],
      w: OBJ_W,
      h: boxHeight(o.slots),
    });
  }
  return { frames, objects };
}

type Boxes = ReturnType<typeof boxesOf>;

/** An arrow drawn directly (`path`), or one that runs along a lane between two heights. */
type Route =
  { path: string } | { path?: undefined; lane: Lane; from: [number, number]; to: [number, number] };

function routeOf(
  ref: Reference,
  snapshot: PlacedSnapshot,
  plan: PortraitPlan,
  { frames, objects }: Boxes
): Route | null {
  const source = frames.get(ref.fromOwner) ?? objects.get(ref.fromOwner);
  const target = objects.get(ref.to) ?? frames.get(ref.to);
  const owner = [...snapshot.frames, ...snapshot.objects].find((e) => e.id === ref.fromOwner);
  const slot = owner?.slots.findIndex((s) => slotKey(owner.id, s.name) === ref.from) ?? -1;
  if (!source || !target || slot < 0) return null;

  const fromObj = snapshot.objects.find((o) => o.id === ref.fromOwner);
  const toObj = snapshot.objects.find((o) => o.id === ref.to);
  if (fromObj && toObj) {
    const a = plan.place(fromObj.cell);
    const b = plan.place(toObj.cell);
    // Decided by the slots and not by the objects' state, so an arrow keeps its path.
    const mutual = toObj.slots.some((s) => s.refId === fromObj.id);
    const sameBand = plan.bands.size === 0 || fromObj.cell.row === toObj.cell.row;
    if (a.col === b.col && Math.abs(a.row - b.row) === 1 && sameBand) {
      const down = b.row > a.row;
      const x = source.x + source.w / 2 + (mutual ? (down ? -MUTUAL_OFFSET : MUTUAL_OFFSET) : 0);
      return {
        path: down
          ? `M ${x} ${source.y + source.h} L ${x} ${target.y}`
          : `M ${x} ${source.y} L ${x} ${target.y + target.h}`,
      };
    }
    if (a.row === b.row && a.col > b.col && mutual) {
      const x0 = source.x + RETURN_INSET;
      const x1 = target.x + target.w - RETURN_INSET;
      const top = source.y - RETURN_RISE;
      return { path: `M ${x0} ${source.y} C ${x0} ${top}, ${x1} ${top}, ${x1} ${target.y}` };
    }
  }

  const sy = slotY(source, slot);
  const lane: Lane =
    source.x === COL0 && target.x === COL0 ? 'margin' : target.x === COL1 ? 'right' : 'left';
  const edge = (box: Box) => (lane === 'margin' || box.x === COL1 ? box.x : COL0_RIGHT);
  return { lane, from: [edge(source), sy], to: [edge(target), target.y + LANDING[lane]] };
}

/** Gives every arrow of a story a lane that no arrow drawn beside it on any beat has taken. */
function assignLanes(beats: readonly PlacedSnapshot[], plan: PortraitPlan): Map<string, number> {
  interface Span {
    beat: number;
    top: number;
    bottom: number;
  }
  const arrows = new Map<string, { lane: Lane; spans: Span[] }>();
  beats.forEach((snapshot, beat) => {
    const boxes = boxesOf(snapshot, plan);
    for (const ref of getReferences(snapshot)) {
      const route = routeOf(ref, snapshot, plan, boxes);
      if (!route || route.path !== undefined) continue;
      const key = arrowKey(ref);
      const arrow = arrows.get(key) ?? { lane: route.lane, spans: [] };
      const [y0, y1] = [route.from[1], route.to[1]];
      arrow.spans.push({ beat, top: Math.min(y0, y1), bottom: Math.max(y0, y1) });
      arrows.set(key, arrow);
    }
  });

  const beside = (a: Span[], b: Span[]) =>
    a.some((s) =>
      b.some((t) => s.beat === t.beat && s.top < t.bottom + LANE_GAP && t.top < s.bottom + LANE_GAP)
    );
  const length = (spans: Span[]) =>
    max(
      spans.map((s) => s.bottom - s.top),
      0
    );
  // The shortest first: it gets the lane nearest its ends, and a longer one goes around it.
  const order = [...arrows].sort(([, a], [, b]) => length(a.spans) - length(b.spans));
  const taken = new Map<string, number>();
  for (const [key, arrow] of order) {
    const neighbours = [...taken].flatMap(([other, x]) => {
      const { lane, spans } = arrows.get(other)!;
      const sameChannel = (lane === 'margin') === (arrow.lane === 'margin');
      return sameChannel && beside(arrow.spans, spans) ? [{ lane, x }] : [];
    });
    const clashes = (x: number) =>
      neighbours.filter(
        (n) =>
          Math.abs(n.x - x) < LANE_GAP ||
          (arrow.lane === 'right' && n.lane === 'left' && x > n.x) ||
          (arrow.lane === 'left' && n.lane === 'right' && x < n.x)
      ).length;
    // With more arrows than lanes, the least crowded lane is shared.
    const best = [...LANES[arrow.lane]].sort((a, b) => clashes(a) - clashes(b))[0];
    taken.set(key, best);
  }
  return taken;
}

/** One beat, placed on its story's plan. */
export function portraitDrawing(snapshot: PlacedSnapshot, plan: PortraitPlan): StackHeapDrawing {
  const boxes = boxesOf(snapshot, plan);
  const spaces: StackHeapDrawing['spaces'] = new Map();
  for (const space of snapshot.spaces ?? []) {
    const band = plan.bands.get(space.row);
    if (!band) continue;
    spaces.set(space.id, {
      ...band,
      labelX: COL0,
      labelY: band.y + BAND_LABEL_BASELINE,
      tagX: COL1 + OBJ_W,
    });
  }
  return {
    width: plan.width,
    height: plan.height,
    stack: { ...plan.stack, labelX: COL0, labelY: plan.stack.y + TITLE_BASELINE },
    heap: { ...plan.heap, labelX: COL0, labelY: plan.heap.y + TITLE_BASELINE },
    ...boxes,
    spaces,
    refPath: (ref) => {
      const route = routeOf(ref, snapshot, plan, boxes);
      if (!route) return null;
      if (route.path !== undefined) return route.path;
      const x = plan.lanes.get(arrowKey(ref)) ?? LANES[route.lane][0];
      return lanes([route.from, [x, route.from[1]], [x, route.to[1]], route.to], CORNER);
    },
    trailPath: (from, to) => {
      // Down the middle of the gutter, from heading to heading.
      const x = (COL0_RIGHT + COL1) / 2;
      const end = (box: Box): [number, number] => [
        box.x === COL1 ? COL1 : COL0_RIGHT,
        box.y + FRAME_HEADER / 2,
      ];
      const [a, b] = [end(from), end(to)];
      return lanes([a, [x, a[1]], [x, b[1]], b], CORNER);
    },
  };
}
