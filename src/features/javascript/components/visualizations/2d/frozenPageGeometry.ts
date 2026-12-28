/*
 * Geometry of the small drawing of a browser tab in the "Why Cancel comes too late" scenario.
 * Pure data, so its size and label rules are tested without a DOM. It is as wide as the Event Loop
 * drawing that stands under it, in both orientations, so both are drawn at one scale.
 */
import type { Box } from '../../../../../shared/components/viz/stackheap/stackGeometry';

export type Orientation = 'landscape' | 'portrait';

/** Between the page and the Event Loop drawing, in the units of both. */
export const PICTURE_GAP = 12;

/** Rows a search shows. They are drawn as thin bars, in columns that are filled one by one. */
export const RESULT_ROWS = 20;
const BAR_COLS = 4;
const BAR_H = 4;

export interface PageGeometry {
  width: number;
  height: number;
  /** The browser tab. */
  panel: Box;
  /** The name tag: whose browser it is. */
  tag: Box;
  /** Right end and baseline of the number of products. */
  products: { x: number; y: number };
  field: Box;
  search: Box;
  cancel: Box;
  /** Baseline of the status text on the screen. */
  message: { x: number; y: number };
  /** The dashed line under it: a text that is set and not drawn. */
  unpainted: Box;
  /** The part of the page that holds the results. */
  results: Box;
  /** Left end and baseline of `20 results`. */
  count: { x: number; y: number };
  bars: Box[];
}

/** 20 bars in 4 columns, from (`x`, `y`) to the right edge `right`, `pitch` apart. */
function resultBars(x: number, y: number, right: number, pitch: number): Box[] {
  const perCol = RESULT_ROWS / BAR_COLS;
  const colW = (right - x) / BAR_COLS;
  return Array.from({ length: RESULT_ROWS }, (_, i) => ({
    x: x + Math.floor(i / perCol) * colW,
    y: y + (i % perCol) * pitch,
    // Results are not all of one length.
    w: (colW - 12) * (1 - ((i * 7) % 5) / 12),
    h: BAR_H,
  }));
}

const LANDSCAPE: PageGeometry = {
  width: 818,
  height: 150,
  // The outer edges of the regions below it.
  panel: { x: 24, y: 2, w: 778, h: 146 },
  tag: { x: 34, y: 8, w: 118, h: 20 },
  products: { x: 790, y: 22 },
  field: { x: 38, y: 36, w: 330, h: 24 },
  search: { x: 376, y: 36, w: 70, h: 24 },
  cancel: { x: 454, y: 36, w: 70, h: 24 },
  message: { x: 38, y: 78 },
  unpainted: { x: 34, y: 84, w: 312, h: 20 },
  results: { x: 34, y: 108, w: 758, h: 36 },
  count: { x: 42, y: 130 },
  bars: resultBars(130, 112, 790, 6),
};

const PORTRAIT: PageGeometry = {
  width: 444,
  height: 190,
  panel: { x: 2, y: 2, w: 440, h: 186 },
  tag: { x: 12, y: 9, w: 118, h: 20 },
  products: { x: 430, y: 23 },
  field: { x: 14, y: 38, w: 258, h: 26 },
  search: { x: 280, y: 38, w: 70, h: 26 },
  cancel: { x: 358, y: 38, w: 70, h: 26 },
  message: { x: 14, y: 84 },
  unpainted: { x: 10, y: 91, w: 312, h: 20 },
  results: { x: 10, y: 118, w: 424, h: 64 },
  count: { x: 18, y: 136 },
  bars: resultBars(18, 145, 430, 7),
};

export const pageGeometry = (orientation: Orientation): PageGeometry =>
  orientation === 'portrait' ? PORTRAIT : LANDSCAPE;
