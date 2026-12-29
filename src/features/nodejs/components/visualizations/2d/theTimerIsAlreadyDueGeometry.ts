/*
 * The positions of the "The Timer Is Already Due" drawing. Pure data, so it is tested without a DOM.
 *
 * Two rows: the stack, the microtask queue and the thread pool above the event loop, whose phases
 * are columns in the order of a round. On a phone the pool gets a flat row of its own in between.
 * No place ever holds two entries, so every place has room for one card.
 */
import type { Box } from '../../../../../shared/components/viz/stackheap/stackGeometry';
import type { TitledBox } from '../../../../../shared/components/viz/stackheap/heapGeometry';
import { CARD_H } from '../../../../../shared/components/viz/eventloop/eventLoopGeometry';
import type { LoopPhase } from '../../../utils/theTimerIsAlreadyDueStory';

export type Orientation = 'landscape' | 'portrait';
export type RegionId = 'stack' | 'microtasks' | 'pool' | 'loop';

export interface PhaseColumn {
  box: Box;
  nameY: number;
  noteY: number;
  /** Where the marker stands while the loop is in this phase. */
  marker: { x: number; y: number };
  card: Box;
}

export interface LoopDrawing {
  width: number;
  height: number;
  regions: Record<RegionId, TitledBox & { noteY: number }>;
  /** The bottom line that `stackBoxes` stacks its frames from. */
  stackFloor: number;
  /** The one card of the microtask queue, and of the pool. */
  cards: Record<'microtasks' | 'pool', Box>;
  columns: Record<LoopPhase, PhaseColumn>;
  /** Right end and baseline of the loop's state. */
  state: { x: number; y: number };
  /** The two phases without a column, as names between the columns. */
  smallNames: { text: string; x: number; y: number; anchor: 'start' | 'middle' }[];
  /** From each column to the next. */
  arrows: { x1: number; x2: number; y: number }[];
}

export const MARKER_W = 111;
export const MARKER_H = 17;

const PAD = 14;
const CARD_PAD = 8;
/** Clears a region's caption, its note and a tag on the card's top edge. */
const CARD_DY = 62;
/** From the lowest frame's bottom, its gap included, to what `stackBoxes` calls the height. */
const STACK_FLOOR_DY = 16;

const COLUMN_H = 124;
const COLUMN_CARD_DY = 70;
const COLUMN_PAD = 6;

const region = (x: number, y: number, w: number, h: number) => ({
  x,
  y,
  w,
  h,
  labelX: x + PAD,
  labelY: y + 22,
  noteY: y + 38,
});

/** A card across the width of a region, under its caption and note. */
const cardIn = ({ x, y, w }: Box): Box => ({
  x: x + CARD_PAD,
  y: y + CARD_DY,
  w: w - 2 * CARD_PAD,
  h: CARD_H,
});

function lay(
  width: number,
  regions: LoopDrawing['regions'],
  poolCard: Box,
  columnW: number,
  gap: number
): LoopDrawing {
  const { stack, microtasks, loop } = regions;
  const y = loop.y + loop.h - COLUMN_PAD - COLUMN_H - 2;
  const x = (i: number) => loop.x + COLUMN_PAD + i * (columnW + gap);
  const column = (i: number): PhaseColumn => ({
    box: { x: x(i), y, w: columnW, h: COLUMN_H },
    nameY: y + 18,
    noteY: y + 34,
    marker: { x: x(i) + (columnW - MARKER_W) / 2, y: y + 43 },
    card: {
      x: x(i) + COLUMN_PAD,
      y: y + COLUMN_CARD_DY,
      w: columnW - 2 * COLUMN_PAD,
      h: CARD_H,
    },
  });
  const nameY = y - 8;
  return {
    width,
    height: loop.y + loop.h + 4,
    regions,
    stackFloor: stack.y + stack.h + STACK_FLOOR_DY,
    cards: { microtasks: cardIn(microtasks), pool: poolCard },
    columns: { poll: column(0), check: column(1), timers: column(2) },
    state: { x: loop.x + loop.w - PAD, y: loop.labelY },
    smallNames: [
      { text: 'pending', x: x(0) + CARD_PAD, y: nameY, anchor: 'start' },
      { text: 'close', x: x(2) - gap / 2, y: nameY, anchor: 'middle' },
    ],
    arrows: [0, 1].map((i) => ({ x1: x(i) + columnW, x2: x(i + 1), y: y + COLUMN_H / 2 })),
  };
}

const landscapePool = region(398, 4, 188, 138);
const LANDSCAPE = lay(
  590,
  {
    stack: region(4, 4, 188, 138),
    microtasks: region(201, 4, 188, 138),
    pool: landscapePool,
    loop: region(4, 150, 582, 182),
  },
  cardIn(landscapePool),
  170,
  30
);

const PORTRAIT = lay(
  410,
  {
    stack: region(4, 4, 197, 138),
    microtasks: region(209, 4, 197, 138),
    pool: region(4, 150, 402, 66),
    loop: region(4, 224, 402, 182),
  },
  // Flat: the card stands beside the caption.
  { x: 217, y: 162, w: 181, h: CARD_H },
  123,
  10.5
);

export const loopDrawing = (orientation: Orientation): LoopDrawing =>
  orientation === 'portrait' ? PORTRAIT : LANDSCAPE;
