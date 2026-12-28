/**
 * Where the Does Every Request Reach the Database? drawing puts things, and its colours. Pure
 * data: no React.
 *
 * Four rows in both layouts, one for each step that a request goes: the client, the load
 * balancer, the two servers, and the cache beside the database. Nothing ever moves.
 */
import {
  LINKS,
  TIERS,
  hopText,
  linksOf,
  tierText,
  type LinkId,
  type NumberedHop,
  type StoryBeat,
  type TierId,
  type TierLine,
} from '../../../utils/doesEveryRequestReachTheDatabaseStory';

export type Orientation = 'landscape' | 'portrait';

export interface Point {
  x: number;
  y: number;
}
export interface Box extends Point {
  w: number;
  h: number;
}

/** No text in the drawing is smaller, so `labelPx` for 12 units covers all of it. */
export const FONT = 12;
/** A character of the code font, in Menlo and DejaVu Sans Mono. */
export const MONO_CHAR = 0.6021 * FONT;
/** Text starts this far from a box's left edge. */
export const PAD = 10;
/** From one line in a box to the next. */
export const LINE = 16;
/** The label on a link: height of a line, and the room around the text. */
export const LABEL = { line: 15, padX: 4, padY: 3 } as const;

const ROWS: Record<TierId, { y: number; h: number }> = {
  client: { y: 6, h: 40 },
  balancer: { y: 102, h: 26 },
  serverA: { y: 184, h: 40 },
  serverB: { y: 184, h: 40 },
  cache: { y: 300, h: 56 },
  database: { y: 300, h: 56 },
};

interface Columns {
  view: { width: number; height: number };
  /** Left and right edge of each box. */
  tiers: Record<TierId, [number, number]>;
  /** Where a link leaves the upper box, and where it reaches the lower one. */
  links: Record<string, [number, number]>;
  /** The time, at the top left. */
  time: Point;
  /** How far the cache's label moves to the left if the database has one too. */
  besideDatabase: number;
}

export const LAYOUTS: Record<Orientation, Columns> = {
  landscape: {
    view: { width: 590, height: 362 },
    tiers: {
      client: [195, 395],
      balancer: [6, 584],
      serverA: [6, 289],
      serverB: [301, 584],
      cache: [6, 289],
      database: [301, 584],
    },
    links: {
      'client-balancer': [295, 295],
      'balancer-serverA': [147, 147],
      'balancer-serverB': [443, 443],
      'serverA-cache': [110, 110],
      'serverA-database': [235, 355],
      'serverB-cache': [355, 235],
      'serverB-database': [480, 480],
    },
    time: { x: 6, y: 18 },
    besideDatabase: 0,
  },
  portrait: {
    view: { width: 410, height: 362 },
    tiers: {
      client: [110, 300],
      balancer: [4, 406],
      serverA: [4, 199],
      serverB: [211, 406],
      cache: [4, 199],
      database: [211, 406],
    },
    links: {
      'client-balancer': [205, 205],
      'balancer-serverA': [100, 100],
      'balancer-serverB': [310, 310],
      'serverA-cache': [80, 80],
      'serverA-database': [165, 245],
      'serverB-cache': [245, 165],
      'serverB-database': [330, 330],
    },
    time: { x: 4, y: 18 },
    besideDatabase: 23,
  },
};

/** One role each, the same in 3D. The module is slate (`src/utils/theme.ts`). */
export const COLORS = {
  ink: '#1e293b',
  inkSoft: '#475569',
  box: '#f8fafc',
  border: '#cbd5e1',
  plate: '#ffffff',
  /** Going deeper. */
  request: '#4338ca',
  /** Coming back. */
  answer: '#047857',
  /** A link that carried both, or that still waits for its answer. */
  both: '#475569',
  waiting: '#94a3b8',
  focus: '#f59e0b',
  focusPad: '#fef3c7',
  old: '#be123c',
} as const;

export interface TierBox extends Box {
  tier: TierId;
  lines: (TierLine & Point)[];
}
export interface LinkLabel extends Box {
  lines: { hop: NumberedHop; text: string; y: number; x: number }[];
}
export interface LinkDrawing {
  id: LinkId;
  from: Point;
  to: Point;
  /** `used` has a hop on this beat; `waiting` is open since an earlier beat. */
  state: 'idle' | 'waiting' | 'used';
  /** Which of its ends a hop has reached so far. */
  arrived: { lower: boolean; upper: boolean };
  label?: LinkLabel;
}
export interface Drawing {
  view: { width: number; height: number };
  time: Point & { text: string };
  tiers: TierBox[];
  links: LinkDrawing[];
}

/** Down is deeper in this drawing. */
const ARROW = { request: '↓', answer: '↑' } as const;

/** The first line's baseline, so that the lines stand in the middle of the box. */
const firstBaseline = ({ y, h }: { y: number; h: number }, lines: number) =>
  y + h / 2 - ((lines - 1) * LINE) / 2 + 4.5;

/**
 * The drawing of a beat. `state` holds what the boxes say, and `shown` how many of the beat's
 * hops have appeared. A label has its full size from its first hop on.
 */
export function drawBeat(
  beat: StoryBeat,
  orientation: Orientation,
  state = beat,
  shown = beat.hops.length
): Drawing {
  const { view, tiers, links, time, besideDatabase } = LAYOUTS[orientation];
  const used = new Map(linksOf(beat).map((link) => [link.id, link]));
  const twoStores =
    [...used.values()].filter(({ lower }) => lower === 'cache' || lower === 'database').length > 1;

  return {
    view,
    time: { ...time, text: `time: ${beat.time} s` },
    tiers: TIERS.map((tier) => {
      const [left, right] = tiers[tier];
      const row = ROWS[tier];
      const text = tierText(state, tier);
      // Three lines need the box; two in the same box leave the same room above and below
      const first = firstBaseline(row, text.length);
      return {
        tier,
        ...row,
        x: left,
        w: right - left,
        lines: text.map((line, i) => ({ ...line, x: left + PAD, y: first + i * LINE })),
      };
    }),
    links: LINKS.map(({ id, upper, lower }): LinkDrawing => {
      const [x1, x2] = links[id];
      const from = { x: x1, y: ROWS[upper].y + ROWS[upper].h };
      const to = { x: x2, y: ROWS[lower].y };
      const hops = used.get(id)?.hops ?? [];
      const here = hops.filter(({ n }) => n <= shown);
      const waits = state.waiting.includes(upper) && state.waiting.includes(lower);
      const link: LinkDrawing = {
        id,
        from,
        to,
        state: here.length ? 'used' : waits ? 'waiting' : 'idle',
        arrived: {
          lower: here.some(({ kind }) => kind === 'request'),
          upper: here.some(({ kind }) => kind === 'answer'),
        },
      };
      if (here.length === 0) return link;
      const texts = hops.map((hop) => hopText(hop, ARROW[hop.kind]));
      const w = Math.max(...texts.map((text) => text.length)) * MONO_CHAR + 2 * LABEL.padX;
      const h = hops.length * LABEL.line + 2 * LABEL.padY;
      const shift = lower === 'cache' && twoStores ? besideDatabase : 0;
      const x = (from.x + to.x) / 2 - shift - w / 2;
      const y = (from.y + to.y) / 2 - h / 2;
      return {
        ...link,
        label: {
          ...{ x, y, w, h },
          lines: hops.flatMap((hop, i) =>
            hop.n <= shown
              ? [
                  {
                    hop,
                    text: texts[i],
                    x: x + LABEL.padX,
                    y: y + LABEL.padY + i * LABEL.line + 11.5,
                  },
                ]
              : []
          ),
        },
      };
    }),
  };
}
