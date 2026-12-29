import type { Snapshot, WaitingItem } from '../../../snapshot';
import type { TitledBox } from '../stackheap/heapGeometry';
import {
  FRAME_GAP,
  FRAME_HEADER,
  ROW_H,
  STACK_PAD_BOTTOM,
  STACK_W,
  STACK_X,
  stackBoxes,
  type Box,
} from '../stackheap/stackGeometry';
import {
  QUEUE_REGIONS,
  entryRows,
  hasQueues,
  regionInfo,
  type DrawnRegion,
  type EventLoopExtent,
  type PlacedEntry,
} from './layout';

/*
 * Geometry of the 2D event loop drawing. Pure data, so it is tested without a DOM.
 *
 * An orientation decides one thing: the rectangle of each region (`landscapeRegions`,
 * `portraitRegions`). What stands where inside a region is the same in both.
 */

/** The drawing's margin above its regions, and below them. */
const MARGIN_TOP = 20;
const MARGIN_BOTTOM = 16;

/* Inside a region, from its top edge: the caption, the note, then the first card or frame. */
const CAPTION_BASELINE = 22;
const NOTE_BASELINE = 38;
/** Clears the caption, the note and a tag on the top edge of the first card or frame. */
const CONTENT_TOP = 58;

/* Cards. A cell is one card; row 0 is at the top. */
export const CARD_H = 46;
const CARD_PITCH = 54;
const CARD_PAD = 8;
/** Under the last row: the "+N more" line, then the region's edge. */
const MORE_H = 24;

/* The waiting area's cards hold three lines; the gap between two of them has room for a link. */
export const WAITING_CARD_H = 62;
const WAITING_PITCH = 78;
/** From a waiting card's top to where its callback would have the top of a card of its own. */
const CALLBACK_DY = 17;
/** The link from a request to its promise leaves this far from the cards' left edge. */
const LINK_DX = 30;

/** The stack stands this far above its region's bottom edge, the gap under a frame included. */
const STACK_FOOT = STACK_PAD_BOTTOM - MARGIN_BOTTOM;

/** Landscape: the stack is the stack-and-heap view's own, the queues are columns to its right. */
const COL_W = 172;
const COL_GAP = 8;
const QUEUE_X0 = STACK_X + STACK_W + 16;

/** Portrait: as wide as the stack-and-heap portrait drawing, for the same label size on a phone. */
const PORTRAIT_W = 444;
const PORTRAIT_X = 2;
const PORTRAIT_Y = 4;
const PORTRAIT_GAP = 8;
const PORTRAIT_COL_W = (PORTRAIT_W - 2 * PORTRAIT_X - PORTRAIT_GAP) / 2;

/** A region: its panel, its caption and the lines around its content. */
export interface RegionBox extends TitledBox {
  noteY: number;
  /** Baseline of the word "empty". */
  emptyY: number;
}

/** One snapshot laid out, as the 2D view draws it: the view knows no other position. */
export interface EventLoopDrawing {
  width: number;
  height: number;
  /** The regions drawn: the stack alone when the snapshot records no queues. */
  regions: Map<DrawnRegion, RegionBox>;
  frames: Map<string, Box>;
  cardW: number;
  /** Top-left corner of an entry's card. */
  cardAt: (placed: PlacedEntry) => { x: number; y: number };
  /** Top-left corner of a waiting item's card, which is `cardW` by `WAITING_CARD_H`. */
  waitingAt: (item: WaitingItem) => { x: number; y: number };
  /**
   * Where the callback of a waiting item stands, given as the corner of the card it will have in
   * a queue: its name is at the same place in both, so it moves in one piece.
   */
  callbackAt: (item: WaitingItem) => { x: number; y: number };
  /** The ends of a link between two waiting items, the first one above the second. */
  linkBetween: (
    from: WaitingItem,
    to: WaitingItem
  ) => { x1: number; y1: number; x2: number; y2: number };
  /** Baseline of a region's "+N more" line, under its `count` cards. */
  moreY: (region: DrawnRegion, count: number) => number;
}

interface Regions {
  width: number;
  height: number;
  boxes: [DrawnRegion, Box][];
}

/** What a stack region has to be to hold the extent's frames, however its slots are spread. */
const stackRegionH = ({ frames, slotRows }: EventLoopExtent) =>
  CONTENT_TOP + frames * (FRAME_HEADER + 8 + FRAME_GAP) + slotRows * ROW_H + STACK_FOOT;

const queueRegionH = (rows: number) => CONTENT_TOP + rows * CARD_PITCH + MORE_H;

/** 0 for a run without a waiting area, so it never decides a height there. */
const waitingRegionH = ({ waiting }: EventLoopExtent) =>
  waiting === undefined ? 0 : CONTENT_TOP + Math.max(1, waiting) * WAITING_PITCH;

/** The queue regions of a drawing: the waiting area takes the timers' place. */
const queueColumns = (waiting: boolean): DrawnRegion[] =>
  QUEUE_REGIONS.map((region) => (waiting && region === 'timers' ? 'waiting' : region));

/** Side by side, in the order the loop takes work, all of one height. */
function landscapeRegions(extent: EventLoopExtent, queues: boolean, waiting: boolean): Regions {
  const y = MARGIN_TOP;
  const h = Math.max(queueRegionH(entryRows(extent)), stackRegionH(extent), waitingRegionH(extent));
  const boxes: Regions['boxes'] = [['stack', { x: STACK_X, y, w: STACK_W, h }]];
  let right = STACK_X + STACK_W + STACK_X;
  if (queues) {
    for (const region of queueColumns(waiting)) {
      const x = QUEUE_X0 + (regionInfo(region).column - 1) * (COL_W + COL_GAP);
      boxes.push([region, { x, y, w: COL_W, h }]);
      right = x + COL_W + 16;
    }
  }
  return { width: right, height: y + h + MARGIN_BOTTOM, boxes };
}

/**
 * Two by two, for phones: the stack and the microtask queue above the task queue and the timers.
 * It reads in the order the loop takes work, and a timer that fires moves sideways into the task
 * queue. Each row is as high as what the run puts in it, so there is no large empty area.
 */
function portraitRegions(extent: EventLoopExtent, queues: boolean, waiting: boolean): Regions {
  const w = PORTRAIT_COL_W;
  const [x0, x1] = [PORTRAIT_X, PORTRAIT_X + w + PORTRAIT_GAP];
  const y0 = PORTRAIT_Y;
  if (!queues) {
    const h = stackRegionH(extent);
    const boxes: Regions['boxes'] = [['stack', { x: x0, y: y0, w, h }]];
    return { width: x0 + w + PORTRAIT_X, height: y0 + h + PORTRAIT_Y, boxes };
  }
  const h0 = Math.max(stackRegionH(extent), queueRegionH(Math.max(1, extent.microtasks)));
  const h1 = Math.max(
    queueRegionH(Math.max(1, extent.tasks, extent.timers)),
    waitingRegionH(extent)
  );
  const y1 = y0 + h0 + PORTRAIT_GAP;
  return {
    width: PORTRAIT_W,
    height: y1 + h1 + PORTRAIT_Y,
    boxes: [
      ['stack', { x: x0, y: y0, w, h: h0 }],
      ['microtasks', { x: x1, y: y0, w, h: h0 }],
      ['tasks', { x: x0, y: y1, w, h: h1 }],
      [waiting ? 'waiting' : 'timers', { x: x1, y: y1, w, h: h1 }],
    ],
  };
}

/** Lays out a snapshot for `extent`, which has to hold it (`extentOf`). */
export function eventLoopDrawing(
  snapshot: Snapshot,
  extent: EventLoopExtent,
  orientation: 'landscape' | 'portrait'
): EventLoopDrawing {
  const place = orientation === 'portrait' ? portraitRegions : landscapeRegions;
  const { width, height, boxes } = place(
    extent,
    hasQueues(snapshot),
    snapshot.waiting !== undefined
  );

  const regions = new Map<DrawnRegion, RegionBox>();
  for (const [region, box] of boxes) {
    regions.set(region, {
      ...box,
      labelX: box.x + 14,
      labelY: box.y + CAPTION_BASELINE,
      noteY: box.y + NOTE_BASELINE,
      // Where the first entry would stand: at the top of a queue, at the bottom of the stack
      emptyY: region === 'stack' ? box.y + box.h - STACK_FOOT - 14 : box.y + CONTENT_TOP + 18,
    });
  }

  const stack = regions.get('stack')!;
  const cardsY = (region: DrawnRegion) => regions.get(region)!.y + CONTENT_TOP;
  const waitingAt = ({ cell }: WaitingItem) => ({
    x: regions.get('waiting')!.x + CARD_PAD,
    y: cardsY('waiting') + cell.row * WAITING_PITCH,
  });
  return {
    width,
    height,
    regions,
    frames: stackBoxes(snapshot.frames, stack.y + stack.h + MARGIN_BOTTOM, stack.w, stack.x),
    cardW: (orientation === 'portrait' ? PORTRAIT_COL_W : COL_W) - 2 * CARD_PAD,
    cardAt: ({ region, cell }) => ({
      x: regions.get(region)!.x + CARD_PAD,
      y: cardsY(region) + cell.row * CARD_PITCH,
    }),
    waitingAt,
    callbackAt: (item) => {
      const { x, y } = waitingAt(item);
      return { x, y: y + CALLBACK_DY };
    },
    linkBetween: (from, to) => {
      const [a, b] = [waitingAt(from), waitingAt(to)];
      return { x1: a.x + LINK_DX, y1: a.y + WAITING_CARD_H, x2: b.x + LINK_DX, y2: b.y };
    },
    moreY: (region, count) => cardsY(region) + count * CARD_PITCH + 10,
  };
}

/** How cards fade in, move to another place and change colour; off under reduced motion. */
export const EVENT_LOOP_CSS = `
        .el-enter { animation: el-fade 450ms ease-out both; }
        .el-move { transition: transform 500ms ease-in-out; }
        .el-shape { transition: fill 400ms, stroke 400ms; }
        @keyframes el-fade { from { opacity: 0; } to { opacity: 1; } }
        @media (prefers-reduced-motion: reduce) {
          .el-enter { animation: none; }
          .el-move, .el-shape { transition: none; }
        }
      `;
