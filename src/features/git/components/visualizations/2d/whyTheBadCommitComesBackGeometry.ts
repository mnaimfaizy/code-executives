/**
 * Where the "Why the Bad Commit Comes Back" view puts things: three rows (you, the server, Ben)
 * and a column for each commit, so time runs to the right. On a phone the cards are narrower and
 * higher. Pure: no React.
 */
import {
  COMMITS,
  type CommitCard,
  type CommitName,
  type Region,
  type RegionId,
} from '../../../utils/whyTheBadCommitComesBackStory';

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type Orientation = 'landscape' | 'portrait';

interface Layout {
  view: { width: number; height: number };
  margin: number;
  card: { w: number; h: number; gap: number };
  rows: Record<RegionId, { y: number; h: number }>;
  /** From a row's top to its cards: the heading and the labels. */
  cardTop: Record<RegionId, number>;
}

const HEADING_H = 20;
export const LABEL_H = 18;
/** Half the width of the cross. */
export const CROSS = 5;
/** The transfer arrow. Its head is `ARROW.head` times the line's width. */
export const ARROW = { width: 2.5, head: 5 };
/** Between two rows, for the transfer line. */
const ROW_GAP = 24;

const LAYOUTS: Record<Orientation, Layout> = {
  landscape: {
    view: { width: 640, height: 340 },
    margin: 10,
    card: { w: 140, h: 40, gap: 20 },
    rows: { you: { y: 8, h: 102 }, server: { y: 134, h: 86 }, ben: { y: 244, h: 86 } },
    cardTop: { you: HEADING_H + 20, server: HEADING_H + 20, ben: HEADING_H + 20 },
  },
  portrait: {
    view: { width: 410, height: 420 },
    margin: 7,
    card: { w: 90, h: 54, gap: 12 },
    rows: { you: { y: 10, h: 134 }, server: { y: 168, h: 100 }, ben: { y: 292, h: 118 } },
    // Two labels stand one above the other in the clones; the server has one.
    cardTop: { you: HEADING_H + 38, server: HEADING_H + 20, ben: HEADING_H + 38 },
  },
};

export const viewOf = (o: Orientation) => LAYOUTS[o].view;

export function rowBox(o: Orientation, id: RegionId): Box {
  const { view, rows } = LAYOUTS[o];
  return { x: 3, y: rows[id].y, w: view.width - 6, h: rows[id].h };
}

const REGION_BY_ROW: RegionId[] = ['you', 'server', 'ben'];

export function cardBox(o: Orientation, cell: CommitCard['cell']): Box {
  const { margin, card, rows, cardTop } = LAYOUTS[o];
  const id = REGION_BY_ROW[cell.row];
  return {
    x: margin + cell.col * (card.w + card.gap),
    y: rows[id].y + cardTop[id],
    w: card.w,
    h: card.h,
  };
}

export type RefName = 'main' | 'originMain';
export const REF_TEXT: Record<RefName, string> = { main: 'main', originMain: 'origin/main' };
const REF_W: Record<RefName, number> = { main: 40, originMain: 80 };

/**
 * A label stands on the card it points to. When both point to one card they stand side by side,
 * or, on a phone, one above the other with `main` next to the card.
 */
export function labelBox(o: Orientation, region: Region, ref: RefName): Box | null {
  const name = region.refs[ref];
  const card = region.commits.find((c) => c.commit === name);
  if (!card) return null;
  const b = cardBox(o, card.cell);
  const second = ref === 'originMain' && region.refs.main === name;
  const x = b.x + (second && o === 'landscape' ? REF_W.main + 6 : 0);
  const y = b.y - LABEL_H - 1 - (second && o === 'portrait' ? LABEL_H + 1 : 0);
  return { x, y, w: REF_W[ref], h: LABEL_H };
}

/** The arrow to the parent, which is always the card on the left. */
export function parentArrow(o: Orientation, child: CommitCard['cell'], parent: CommitCard['cell']) {
  const a = cardBox(o, child);
  const b = cardBox(o, parent);
  const y = a.y + a.h / 2;
  return { x1: a.x - 1, x2: b.x + b.w + 2, y };
}

/** A commit's message, on up to two lines on a phone. */
export function messageLines(o: Orientation, name: CommitName): string[] {
  const { message } = COMMITS[name];
  const quoted = message.match(/^(\S+) (".*")$/);
  return o === 'portrait' && quoted ? [quoted[1], quoted[2]] : [message];
}

/**
 * The gap between a clone's row and the server's, and where its arrow and text go. The cross of a
 * rejected push stands beside the arrow: on it, it would hide which way the push goes.
 */
export function transferLine(o: Orientation, clone: 'you' | 'ben') {
  const { rows, view } = LAYOUTS[o];
  const above = clone === 'you' ? rows.you : rows.server;
  const top = above.y + above.h;
  /** Wide enough for the longest text, about 246 units, and the arrow. */
  const x = (view.width - 262) / 2;
  return { top, bottom: top + ROW_GAP, crossX: x - 16, arrowX: x, textX: x + 16, textY: top + 16 };
}
