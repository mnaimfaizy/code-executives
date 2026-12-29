/**
 * Where everything stands in the 2D view of "The newsletter at noon". Pure, so a test can hold
 * every beat to it. Both layouts are the same picture with other widths, and no place ever moves.
 */
import {
  blocks,
  linksOf,
  numberCells,
  placeText,
  stateOf,
  type PlaceId,
  type ShotId,
  type TrafficSnapshot,
} from '../../../utils/theNewsletterAtNoonScenario';

export type Orientation = 'landscape' | 'portrait';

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

/** 12-unit labels in the code font: what one character takes, and the height of a line. */
const CHAR_W = 7.23;
export const LINE_H = 16;
const PAD = 8;

export const textWidth = (text: string) => text.length * CHAR_W;

const HEIGHT = 418;

interface Layout {
  width: number;
  margin: number;
  /** Left and right edge. */
  visitors: [number, number];
  left: [number, number];
  right: [number, number];
  row: [number, number];
  /** The x of each end of a link. */
  fromVisitors: number;
  toServers: [number, number];
  aToCache: number;
  bToRow: number;
  /** A to the row starts at the first and ends at the second. B to the cache runs back. */
  crossing: [number, number];
  block: { w: number; step: number };
}

const LAYOUT: Record<Orientation, Layout> = {
  landscape: {
    width: 590,
    margin: 6,
    visitors: [195, 395],
    left: [6, 289],
    right: [301, 584],
    row: [307, 584],
    fromVisitors: 295,
    toServers: [147, 443],
    aToCache: 110,
    bToRow: 480,
    crossing: [235, 355],
    block: { w: 11.6, step: 13.6 },
  },
  portrait: {
    width: 410,
    margin: 4,
    visitors: [110, 300],
    left: [4, 199],
    right: [211, 406],
    row: [215, 406],
    fromVisitors: 205,
    toServers: [100, 310],
    aToCache: 80,
    bToRow: 330,
    crossing: [165, 245],
    block: { w: 7.8, step: 9.3 },
  },
};

export const viewOf = (o: Orientation) => ({ width: LAYOUT[o].width, height: HEIGHT });

/** Top and bottom of each place. */
const ROWS: Record<PlaceId, [number, number]> = {
  visitors: [6, 46],
  balancer: [102, 128],
  serverA: [184, 224],
  serverB: [184, 224],
  waiting: [254, 294],
  cache: [300, 360],
  database: [300, 360],
  numbers: [372, 412],
};

export function boxOf(o: Orientation, place: PlaceId): Box {
  const { width, margin, visitors, left, right, row } = LAYOUT[o];
  const across: Record<PlaceId, [number, number]> = {
    visitors,
    balancer: [margin, width - margin],
    serverA: left,
    serverB: right,
    waiting: row,
    cache: left,
    database: right,
    numbers: [margin, width - margin],
  };
  const [x, end] = across[place];
  const [y, bottom] = ROWS[place];
  return { x, y, w: end - x, h: bottom - y };
}

/** The places that the learner should look at. All of them always show. */
export const IN_SHOT: Record<ShotId, PlaceId[]> = {
  overview: [
    'visitors',
    'balancer',
    'serverA',
    'serverB',
    'waiting',
    'cache',
    'database',
    'numbers',
  ],
  entry: ['visitors', 'balancer', 'serverA', 'serverB'],
  stores: ['serverA', 'serverB', 'cache', 'database', 'waiting'],
};

export type Tone = 'name' | 'quiet' | 'empty' | 'good' | 'bad';

export interface Line {
  place: PlaceId;
  text: string;
  /** Left end of its baseline. */
  x: number;
  y: number;
  tone: Tone;
}

/** Five cells of the same width: the name of the row, then the four numbers. */
export function cellBoxes(o: Orientation): Box[] {
  const all = boxOf(o, 'numbers');
  const w = all.w / 5;
  return Array.from({ length: 5 }, (_, i) => ({ ...all, x: all.x + i * w, w }));
}

/** Every text of a beat, except the numbers on the links. */
export function linesOf(o: Orientation, beat: TrafficSnapshot): Line[] {
  const lines: Line[] = [];
  const put = (place: PlaceId, text: string, x: number, y: number, tone: Tone) =>
    lines.push({ place, text, x, y, tone });

  for (const place of ['visitors', 'serverA', 'serverB', 'cache', 'database'] as const) {
    const { x, y } = boxOf(o, place);
    const state = stateOf(beat, place);
    const [name, says] = placeText(beat, place);
    const empty = state === 'absent';
    put(place, name, x + PAD, y + LINE_H, empty ? 'empty' : 'name');
    const tone = empty ? 'empty' : state === 'away' ? 'bad' : 'quiet';
    put(place, says, x + PAD, y + 2 * LINE_H, tone);
  }

  // One line. An empty place has it at the right end, out of the way of the link that crosses it.
  const balancer = boxOf(o, 'balancer');
  const said = placeText(beat, 'balancer').join(': ');
  const none = stateOf(beat, 'balancer') === 'absent';
  const start = none ? balancer.x + balancer.w - PAD - textWidth(said) : balancer.x + PAD;
  put('balancer', said, start, balancer.y + 17, none ? 'empty' : 'name');

  const row = boxOf(o, 'waiting');
  put('waiting', `${beat.waiting} waiting`, row.x + PAD, row.y + 13, 'name');

  const [head, ...cells] = cellBoxes(o);
  const middle = (box: Box, text: string) => box.x + (box.w - textWidth(text)) / 2;
  // On a phone, one line would touch both edges of its cell.
  const title = o === 'portrait' ? ['this', 'second'] : ['this second'];
  title.forEach((text, i) =>
    put(
      'numbers',
      text,
      middle(head, text),
      head.y + (o === 'portrait' ? (i + 1) * LINE_H : 24),
      'name'
    )
  );
  numberCells(beat).forEach(({ label, value, tone }, i) => {
    put('numbers', label, middle(cells[i], label), cells[i].y + LINE_H, 'quiet');
    put('numbers', value, middle(cells[i], value), cells[i].y + 2 * LINE_H, tone ?? 'name');
  });
  return lines;
}

/** The most blocks that a beat has: 200 waiting requests. */
export const MAX_BLOCKS = 20;

/** The places of all blocks, from left to right in the lane. A beat fills the first ones. */
export function blockBoxes(o: Orientation): Box[] {
  const lane = boxOf(o, 'waiting');
  const { w, step } = LAYOUT[o].block;
  const left = lane.x + (lane.w - (MAX_BLOCKS - 1) * step - w) / 2;
  return Array.from({ length: MAX_BLOCKS }, (_, i) => ({
    x: left + i * step,
    y: lane.y + lane.h - 17,
    w,
    h: 14,
  }));
}

export const filledBlocks = (beat: TrafficSnapshot) => Math.min(blocks(beat), MAX_BLOCKS);

/** One small box for each core, at the bottom of the database. */
export function coreBoxes(o: Orientation, beat: TrafficSnapshot): (Box & { work: number })[] {
  const { x, y, h } = boxOf(o, 'database');
  return beat.database.cores.map((work, i) => ({
    x: x + PAD + i * 18,
    y: y + h - 18,
    w: 14,
    h: 12,
    work,
  }));
}

export interface LinkPath {
  id: string;
  from: Point;
  to: Point;
  /** Requests ran along it in this second. */
  used: boolean;
  /** `100 per second`, on the middle of the free part of the link. */
  label?: { text: string; box: Box };
}

/**
 * The links of a beat, the unused ones first, so that they lie under the others.
 *
 * A link to the database ends at the row while requests wait. When nobody waits, it runs through
 * the empty lane to the database, so that no arrow ends where nothing is.
 */
export function linkPaths(o: Orientation, beat: TrafficSnapshot): LinkPath[] {
  const { fromVisitors, toServers, aToCache, bToRow, crossing } = LAYOUT[o];
  const bottom = (place: PlaceId) => ROWS[place][1];
  const top = (place: PlaceId) => ROWS[place][0];
  const down = (x: number, from: PlaceId, to: PlaceId, x2 = x): [Point, Point] => [
    { x, y: bottom(from) },
    { x: x2, y: top(to) },
  ];
  const queue: PlaceId = beat.waiting > 0 ? 'waiting' : 'database';
  const ends: Record<string, [Point, Point]> = {
    'visitors>balancer': down(fromVisitors, 'visitors', 'balancer'),
    'balancer>serverA': down(toServers[0], 'balancer', 'serverA'),
    'balancer>serverB': down(toServers[1], 'balancer', 'serverB'),
    'serverA>cache': down(aToCache, 'serverA', 'cache'),
    'serverB>waiting': down(bToRow, 'serverB', queue),
    'serverA>waiting': down(crossing[0], 'serverA', queue, crossing[1]),
    'serverB>cache': down(crossing[1], 'serverB', 'cache', crossing[0]),
  };
  const used = linksOf(beat);
  // Without a load balancer, one link goes straight to server A, in place of the two around it.
  if (used.some((l) => l.from === 'visitors' && l.to === 'serverA')) {
    delete ends['visitors>balancer'];
    delete ends['balancer>serverA'];
    ends['visitors>serverA'] = down(fromVisitors, 'visitors', 'serverA', toServers[0]);
  }
  return Object.entries(ends)
    .map(([id, [from, to]]): LinkPath => {
      const link = used.find((l) => `${l.from}>${l.to}` === id);
      if (link?.perSecond === undefined) return { id, from, to, used: !!link };
      const text = `${link.perSecond} per second`;
      // The middle of the gap below the machine that sends.
      const y = from.y + 28;
      const x = from.x + ((to.x - from.x) * (y - from.y)) / (to.y - from.y);
      const w = textWidth(text) + 8;
      const box = { x: x - w / 2, y: y - LINE_H / 2, w, h: LINE_H };
      return { id, from, to, used: true, label: { text, box } };
    })
    .sort((a, b) => Number(a.used) - Number(b.used));
}
