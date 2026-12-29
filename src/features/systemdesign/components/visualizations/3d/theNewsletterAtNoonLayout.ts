/**
 * Where everything stands in the 3D view of "The newsletter at noon", in world units: x to the
 * right, y up, z to the viewer.
 *
 * Depth is the number of steps a request has gone. Width is machines side by side. Height is the
 * cores of a machine. THREE-FREE: only types cross from the kit, so a test needs no WebGL.
 */
import type { Box3, V3 } from '../../../../../shared/components/viz/viewerCamera';
import type { Arc } from '../../../../../shared/viz3d/commitgraph/layout';
import type { Shot } from '../../../../../shared/viz3d/frameShot';
import {
  linksOf,
  placeText,
  stateOf,
  type PlaceId,
  type TrafficSnapshot,
} from '../../../utils/theNewsletterAtNoonScenario';

export type TierId = Exclude<PlaceId, 'waiting' | 'numbers'>;

export const TIERS: TierId[] = ['visitors', 'balancer', 'serverA', 'serverB', 'cache', 'database'];

/** Height of one core's layer, and the gap that keeps two layers apart. */
export const CORE_H = 0.4;
export const LAYER_GAP = 0.07;

/** Centre of each tier's base, and its width and depth. */
const FOOTPRINT: Record<TierId, { x: number; z: number; w: number; d: number }> = {
  visitors: { x: 0, z: 4.8, w: 2.6, d: 0.8 },
  balancer: { x: 0, z: 1.6, w: 6, d: 0.8 },
  serverA: { x: -1.6, z: -1.6, w: 2.8, d: 0.8 },
  serverB: { x: 1.6, z: -1.6, w: 2.8, d: 0.8 },
  cache: { x: -1.6, z: -4.8, w: 2.8, d: 0.8 },
  database: { x: 1.6, z: -4.8, w: 2.8, d: 0.8 },
};

/** Only the app servers and the database show cores: how far each one worked, 0 to 100. */
export function coresOf(beat: TrafficSnapshot, tier: TierId): number[] | undefined {
  if (tier === 'database') return beat.database.cores;
  // An app server works 5 ms for a request.
  if (tier === 'serverA') return [beat.servers.A.requests / 2];
  if (tier === 'serverB') return [beat.servers.B.requests / 2];
  return undefined;
}

const PLAIN_H: Partial<Record<TierId, number>> = { visitors: 0.5, balancer: 0.3, cache: 0.8 };

export interface Tier {
  /** Centre of its base. */
  base: V3;
  size: V3;
}

export function tierOf(beat: TrafficSnapshot, tier: TierId): Tier {
  const { x, z, w, d } = FOOTPRINT[tier];
  const h = PLAIN_H[tier] ?? CORE_H * (coresOf(beat, tier)?.length ?? 1);
  return { base: [x, 0, z], size: [w, h, d] };
}

/** The row stands in front of the database, as wide as the machine. */
export const WAITING_BLOCK: V3 = [0.11, 0.22, 0.12];
export const waitingBlock = (i: number): V3 => [0.27 + i * 0.14, 0, -3.9];
export const WAITING_PAD = { x: 1.6, z: -3.9, w: 2.9, d: 0.34 };

// ---------------------------------------------------------------------------
// Links

const LINK_Y = 0.15;
const back = (tier: TierId) => FOOTPRINT[tier].z - FOOTPRINT[tier].d / 2;
const front = (tier: TierId) => FOOTPRINT[tier].z + FOOTPRINT[tier].d / 2;
/** While requests wait, links to the database end at the row in front of it. */
const ROW_FRONT = -3.7;

type Ends = [x1: number, z1: number, x2: number, z2: number];
const LINKS: Record<string, Ends> = {
  'visitors>balancer': [0, back('visitors'), 0, front('balancer')],
  'balancer>serverA': [-1.6, back('balancer'), -1.6, front('serverA')],
  'balancer>serverB': [1.6, back('balancer'), 1.6, front('serverB')],
  'serverA>cache': [-1.9, back('serverA'), -1.9, front('cache')],
  'serverB>waiting': [2.1, back('serverB'), 2.1, ROW_FRONT],
  'serverA>waiting': [-0.55, back('serverA'), 0.55, ROW_FRONT],
  'serverB>cache': [0.55, back('serverB'), -0.55, front('cache')],
};
/** Without a load balancer, one link goes straight to server A. */
const DIRECT: Ends = [0, back('visitors'), -1.6, front('serverA')];

export interface Link3D {
  id: string;
  arc: Arc;
  used: boolean;
  label?: { text: string; position: V3 };
}

export function links3D(beat: TrafficSnapshot): Link3D[] {
  const used = linksOf(beat);
  const ends = { ...LINKS };
  if (beat.waiting === 0) {
    // Nobody waits: requests go on to the machine, so that no arrow ends on the empty floor.
    for (const id of ['serverA>waiting', 'serverB>waiting']) {
      const [x1, z1, x2] = LINKS[id];
      ends[id] = [x1, z1, x2, front('database')];
    }
  }
  if (used.some((l) => l.from === 'visitors' && l.to === 'serverA')) {
    delete ends['visitors>balancer'];
    delete ends['balancer>serverA'];
    ends['visitors>serverA'] = DIRECT;
  }
  return Object.entries(ends).map(([id, [x1, z1, x2, z2]]): Link3D => {
    const link = used.find((l) => `${l.from}>${l.to}` === id);
    const at = (t: number): V3 => [x1 + (x2 - x1) * t, LINK_Y, z1 + (z2 - z1) * t];
    const arc: Arc = { start: at(0), mid: at(0.5), end: at(1) };
    if (link?.perSecond === undefined) return { id, arc, used: !!link };
    // The middle of the free floor behind the machine that sends.
    const position = at(1.2 / (z1 - z2));
    return { id, arc, used: true, label: { text: `${link.perSecond} per second`, position } };
  });
}

// ---------------------------------------------------------------------------
// Camera

/** The isometric preset turned toward the front, as in the story for #281. */
export const DIRECTIONS: { iso: V3 } = { iso: [1.2, 10, 10] };

const boxOf = ({ base: [x, y, z], size: [w, h, d] }: Tier): Box3 => [
  [x - w / 2, y, z - d / 2],
  [x + w / 2, y + h, z + d / 2],
];

/**
 * Every beat shows the whole shop. A closer shot of the last two rows would cut the load balancer
 * or the visitors, and links would come from outside the picture. The beat's focus is marked by
 * its pads. Only the database's height changes the framing.
 *
 * Room at the top for this second's numbers and the labels above the last row, at the bottom for
 * the hint.
 */
export const shotOf = (beat: TrafficSnapshot): Shot => ({
  boxes: TIERS.map((t) => boxOf(tierOf(beat, t))),
  pad: { left: 18, right: 18, top: 112, bottom: 44 },
});

// ---------------------------------------------------------------------------
// Labels

/**
 * Where a card hangs on its world point: the part of its own width and height by which it moves
 * left and up, and then pixels to the right and down.
 */
interface Hang {
  left: number;
  up: number;
  dx: number;
  dy: number;
}

export interface TierLabel {
  tier: TierId;
  lines: string[];
  position: V3;
  hang: Hang;
}

/**
 * Labels are 11px in every viewer, so on a phone a card is about as large as a small machine.
 * Each one stands on the free floor next to its machine, clear of the used links:
 * the visitors' to the right, all others behind. Only the wide load balancer carries its own.
 */
const LABEL_PLACE: Record<TierId, { at: (tier: Tier) => V3; hang: Hang }> = {
  visitors: {
    at: ({ base: [x, , z], size: [w, h] }) => [x + w / 2, h / 2, z],
    hang: { left: 0, up: 0.5, dx: 5, dy: 0 },
  },
  balancer: {
    at: ({ base: [x, , z], size: [, h] }) => [x, h, z],
    hang: { left: 0.5, up: 0.5, dx: 0, dy: 0 },
  },
  // Left of A's link to the cache, and right of B's link to the database.
  serverA: {
    at: ({ size: [, h] }) => [LINKS['serverA>cache'][0], h, back('serverA')],
    hang: { left: 1, up: 1, dx: -4, dy: -2 },
  },
  serverB: {
    at: ({ size: [, h] }) => [LINKS['serverB>waiting'][0], h, back('serverB')],
    hang: { left: 0, up: 1, dx: 8, dy: 2 },
  },
  cache: {
    at: ({ base: [x], size: [, h] }) => [x, h, back('cache')],
    hang: { left: 0.5, up: 1, dx: 0, dy: -4 },
  },
  database: {
    at: ({ base: [x], size: [, h] }) => [x, h, back('database')],
    hang: { left: 0.5, up: 1, dx: 0, dy: -4 },
  },
};

export const hangStyle = ({ left, up, dx, dy }: Hang): string =>
  `translate(${-left * 100}%, ${-up * 100}%) translate(${dx}px, ${dy}px)`;

/** One label for each tier. */
export const tierLabels = (beat: TrafficSnapshot): TierLabel[] =>
  TIERS.map((tier) => {
    const machine = tierOf(beat, tier);
    const [name, says] = placeText(beat, tier);
    const lines =
      tier === 'database'
        ? [name, ...says.split(', '), `${beat.waiting} waiting`]
        : tier === 'cache' && stateOf(beat, 'cache') === 'running'
          ? ['cache', `${beat.cache.found} of ${beat.cache.asked}`, 'found']
          : tier === 'cache'
            ? ['cache', says]
            : tier === 'balancer'
              ? [`${name}: ${says}`]
              : [name, says];
    const { at, hang } = LABEL_PLACE[tier];
    const [x, y, z] = at(machine);
    // An empty place is flat, so its label starts from the floor.
    return { tier, lines, position: [x, stateOf(beat, tier) === 'absent' ? 0 : y, z], hang };
  });
