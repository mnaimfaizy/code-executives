/**
 * Where "The fix that disappeared" puts things: the commits with their labels, and HEAD's reflog
 * beside them, or below them on a phone. Nothing depends on the beat but the labels. Pure: no
 * React.
 */
import {
  COMMITS,
  labelsOn,
  type CommitName,
  type Label,
  type ScenarioBeat,
} from '../../../utils/theFixThatDisappearedScenario';

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type Orientation = 'landscape' | 'portrait';

interface Layout {
  view: { width: number; height: number };
  commits: Box;
  reflog: Box;
  card: { w: number; h: number; gap: number };
  /** Height of one reflog line, and whether its text stands below its id. */
  line: { h: number; stacked: boolean };
}

const LAYOUTS: Record<Orientation, Layout> = {
  landscape: {
    view: { width: 660, height: 256 },
    commits: { x: 8, y: 8, w: 376, h: 240 },
    reflog: { x: 396, y: 8, w: 256, h: 240 },
    card: { w: 108, h: 40, gap: 16 },
    line: { h: 34, stacked: true },
  },
  portrait: {
    view: { width: 410, height: 396 },
    commits: { x: 7, y: 7, w: 396, h: 240 },
    reflog: { x: 7, y: 255, w: 396, h: 134 },
    card: { w: 112, h: 40, gap: 20 },
    line: { h: 17, stacked: false },
  },
};

/** Inside a region, left and right. */
export const PAD = 10;
export const LABEL_H = 18;
const LABEL_GAP = 6;
/** From the commit region's top to the file line and to each row of cards. */
const FILE_TOP = 27;
const CARD_TOP = [74, 168];
/** From the reflog's top to its first line. */
const LINES_TOP = 26;

export const viewOf = (o: Orientation) => LAYOUTS[o].view;
export const regionBox = (o: Orientation, region: 'commits' | 'reflog') => LAYOUTS[o][region];

/** The line about `invoice.js`, below the heading. */
export function fileBox(o: Orientation): Box {
  const { commits } = LAYOUTS[o];
  return { x: commits.x + PAD, y: commits.y + FILE_TOP, w: 246, h: LABEL_H };
}

export function cardBox(o: Orientation, name: CommitName): Box {
  const { commits, card } = LAYOUTS[o];
  const { col, row } = COMMITS[name].cell;
  return {
    x: commits.x + PAD + col * (card.w + card.gap),
    y: commits.y + CARD_TOP[row],
    w: card.w,
    h: card.h,
  };
}

/** Baseline of the words below a card that no branch or tag leads to. */
export const lostTextY = (card: Box) => card.y + card.h + 14;

const LABEL_W: Record<string, number> = {
  main: 42,
  'HEAD → main': 92,
  'fix-1.0': 58,
  'HEAD → fix-1.0': 108,
  'v1.0': 46,
  'v1.0.1': 56,
  HEAD: 46,
};

export interface PlacedLabel extends Label, Box {}

/**
 * The labels of a commit, on top of its card: side by side while they fit its width, then in a
 * second row above.
 */
export function placeLabels(o: Orientation, beat: ScenarioBeat, name: CommitName): PlacedLabel[] {
  const card = cardBox(o, name);
  let x = card.x;
  let y = card.y - LABEL_H - 2;
  return labelsOn(beat, name).map((label) => {
    const w = LABEL_W[label.text];
    if (x > card.x && x + w > card.x + card.w) {
      x = card.x;
      y -= LABEL_H + 2;
    }
    const placed = { ...label, x, y, w, h: LABEL_H };
    x += w + LABEL_GAP;
    return placed;
  });
}

/** The arrow from a commit to its parent: straight in a row, else left and then up to the card. */
export function parentPath(o: Orientation, child: CommitName, parent: CommitName): string {
  const a = cardBox(o, child);
  const b = cardBox(o, parent);
  const y = a.y + a.h / 2;
  if (a.y === b.y) return `M ${a.x - 1} ${y} H ${b.x + b.w + 2}`;
  return `M ${a.x - 1} ${y} H ${b.x + b.w / 2} V ${b.y + b.h + 2}`;
}

/** The box of the reflog line number `index`, newest first. */
export function reflogLineBox(o: Orientation, index: number): Box {
  const { reflog, line } = LAYOUTS[o];
  return {
    x: reflog.x + 4,
    y: reflog.y + LINES_TOP + index * line.h,
    w: reflog.w - 8,
    h: line.h,
  };
}

/** Where the text goes inside a reflog line's box. */
export const reflogText = (o: Orientation) =>
  LAYOUTS[o].line.stacked
    ? { id: { x: 6, y: 14 }, text: { x: 6, y: 28 } }
    : { id: { x: 6, y: 13 }, text: { x: 136, y: 13 } };
