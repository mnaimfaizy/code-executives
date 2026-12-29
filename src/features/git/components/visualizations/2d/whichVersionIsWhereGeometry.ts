/**
 * Where the "Which Version Is Where?" view puts things: three columns, one for each place, and
 * below them a lane for the copy arrow. The same on a desktop and on a phone, so "to the left"
 * means the same on both; only the widths differ. Pure: no React.
 */
import type { PlaceId } from '../../../utils/whichVersionIsWhereStory';

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type Orientation = 'landscape' | 'portrait';

interface Columns {
  width: number;
  margin: number;
  column: number;
  gap: number;
}

const COLUMNS: Record<Orientation, Columns> = {
  landscape: { width: 640, margin: 12, column: 160, gap: 68 },
  portrait: { width: 444, margin: 8, column: 132, gap: 16 },
};

const COL: Record<PlaceId, number> = { file: 0, staged: 1, commit: 2 };

const TOP = 10;
/** A place, from its top: name 44, card 84, note 40, padding 8. */
const NAME_H = 44;
const CARD_H = 84;
const PLACE_H = 176;
const LANE_H = 60;
const CARD_INSET = 8;

export const viewOf = (o: Orientation) => ({
  width: COLUMNS[o].width,
  height: TOP + PLACE_H + LANE_H + TOP,
});

export function placeBox(o: Orientation, place: PlaceId): Box {
  const { margin, column, gap } = COLUMNS[o];
  return { x: margin + COL[place] * (column + gap), y: TOP, w: column, h: PLACE_H };
}

export function cardBox(o: Orientation, place: PlaceId): Box {
  const p = placeBox(o, place);
  return { x: p.x + CARD_INSET, y: p.y + NAME_H, w: p.w - 2 * CARD_INSET, h: CARD_H };
}

/** Baselines of a note's two lines. */
export const NOTE_Y = [TOP + NAME_H + CARD_H + 18, TOP + NAME_H + CARD_H + 33] as const;

const centre = (b: Box) => b.x + b.w / 2;

/** The copy arrow: down into the lane, across, and up to the target place. */
export function copyPath(o: Orientation, from: PlaceId, to: PlaceId): string {
  const x1 = centre(placeBox(o, from));
  const x2 = centre(placeBox(o, to));
  const bottom = TOP + PLACE_H;
  const y = bottom + 24;
  const r = 10;
  const dir = x2 > x1 ? 1 : -1;
  return [
    `M ${x1} ${bottom + 3}`,
    `V ${y - r}`,
    `Q ${x1} ${y} ${x1 + dir * r} ${y}`,
    `H ${x2 - dir * r}`,
    `Q ${x2} ${y} ${x2} ${y - r}`,
    `V ${bottom + 4}`,
  ].join(' ');
}

/** Middle and baseline of the arrow's label, below the arrow. */
export const copyLabel = (o: Orientation, from: PlaceId, to: PlaceId) => ({
  x: (centre(placeBox(o, from)) + centre(placeBox(o, to))) / 2,
  y: TOP + PLACE_H + 24 + 18,
});

const longest = (lines: string[]) => Math.max(...lines.map((l) => l.length));

/** A leaving note on two lines, split where the longer line is shortest, the later one on a tie. */
export function noteLines(text: string): [string, string] {
  const words = text.split(' ');
  let best: [string, string] = [text, ''];
  for (let i = 1; i < words.length; i++) {
    const pair: [string, string] = [words.slice(0, i).join(' '), words.slice(i).join(' ')];
    if (longest(pair) <= longest(best)) best = pair;
  }
  return best;
}
