import type { Snapshot } from '../../../snapshot';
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
  REGION_INFO,
  entryRows,
  hasQueues,
  type EventLoopExtent,
  type EventLoopRegion,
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
  regions: Map<EventLoopRegion, RegionBox>;
  frames: Map<string, Box>;
  cardW: number;
  /** Top-left corner of an entry's card. */
  cardAt: (placed: PlacedEntry) => { x: number; y: number };
  /** Baseline of a region's "+N more" line, under its `count` cards. */
  moreY: (region: EventLoopRegion, count: number) => number;
}

interface Regions {
  width: number;
  height: number;
  boxes: [EventLoopRegion, Box][];
}

/** What a stack region has to be to hold the extent's frames, however its slots are spread. */
const stackRegionH = ({ frames, slotRows }: EventLoopExtent) =>
  CONTENT_TOP + frames * (FRAME_HEADER + 8 + FRAME_GAP) + slotRows * ROW_H + STACK_FOOT;

const queueRegionH = (rows: number) => CONTENT_TOP + rows * CARD_PITCH + MORE_H;

/** Side by side, in the order the loop takes work, all of one height. */
function landscapeRegions(extent: EventLoopExtent, queues: boolean): Regions {
  const y = MARGIN_TOP;
  const h = Math.max(queueRegionH(entryRows(extent)), stackRegionH(extent));
  const boxes: Regions['boxes'] = [['stack', { x: STACK_X, y, w: STACK_W, h }]];
  let right = STACK_X + STACK_W + STACK_X;
  if (queues) {
    for (const region of QUEUE_REGIONS) {
      const x = QUEUE_X0 + (REGION_INFO[region].column - 1) * (COL_W + COL_GAP);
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
function portraitRegions(extent: EventLoopExtent, queues: boolean): Regions {
  const w = PORTRAIT_COL_W;
  const [x0, x1] = [PORTRAIT_X, PORTRAIT_X + w + PORTRAIT_GAP];
  const y0 = PORTRAIT_Y;
  if (!queues) {
    const h = stackRegionH(extent);
    const boxes: Regions['boxes'] = [['stack', { x: x0, y: y0, w, h }]];
    return { width: x0 + w + PORTRAIT_X, height: y0 + h + PORTRAIT_Y, boxes };
  }
  const h0 = Math.max(stackRegionH(extent), queueRegionH(Math.max(1, extent.microtasks)));
  const h1 = queueRegionH(Math.max(1, extent.tasks, extent.timers));
  const y1 = y0 + h0 + PORTRAIT_GAP;
  return {
    width: PORTRAIT_W,
    height: y1 + h1 + PORTRAIT_Y,
    boxes: [
      ['stack', { x: x0, y: y0, w, h: h0 }],
      ['microtasks', { x: x1, y: y0, w, h: h0 }],
      ['tasks', { x: x0, y: y1, w, h: h1 }],
      ['timers', { x: x1, y: y1, w, h: h1 }],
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
  const { width, height, boxes } = place(extent, hasQueues(snapshot));

  const regions = new Map<EventLoopRegion, RegionBox>();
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
  const cardsY = (region: EventLoopRegion) => regions.get(region)!.y + CONTENT_TOP;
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
    moreY: (region, count) => cardsY(region) + count * CARD_PITCH + 10,
  };
}
