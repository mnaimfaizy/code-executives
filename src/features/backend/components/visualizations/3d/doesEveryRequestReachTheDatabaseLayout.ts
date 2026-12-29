/**
 * Where the Does Every Request Reach the Database? 3D scene puts things, and what its labels
 * say. Pure data: no React, no three.js, so the tests can check that no label covers another.
 *
 * Depth is the number of steps that a request has gone: the rows stand one behind another, and
 * the cache and the database share the last one. World units: x to the right, y up, z to the
 * viewer.
 */
import type { Box3, V3, ViewPreset } from '../../../../../shared/components/viz/viewerCamera';
import {
  LINKS,
  TIERS,
  hopText,
  isFocused,
  isOld,
  linksOf,
  tierText,
  type LinkId,
  type ShotId,
  type StoryBeat,
  type TierId,
} from '../../../utils/doesEveryRequestReachTheDatabaseStory';

/** Centre of each block's base, and its size. */
export const BLOCKS: Record<TierId, { x: number; z: number; size: V3 }> = {
  client: { x: 0, z: 4.8, size: [2.6, 0.5, 0.8] },
  balancer: { x: 0, z: 1.6, size: [6, 0.3, 0.8] },
  serverA: { x: -1.6, z: -1.6, size: [2.8, 0.5, 0.8] },
  serverB: { x: 1.6, z: -1.6, size: [2.8, 0.5, 0.8] },
  cache: { x: -1.6, z: -4.8, size: [2.8, 0.8, 0.8] },
  database: { x: 1.6, z: -4.8, size: [2.8, 0.8, 0.8] },
};

/** Where a link leaves the front block, and where it reaches the one behind it. */
const LINK_X: Record<string, [number, number]> = {
  'client-balancer': [0, 0],
  'balancer-serverA': [-1.6, -1.6],
  'balancer-serverB': [1.6, 1.6],
  'serverA-cache': [-1.9, -1.9],
  'serverA-database': [-0.55, 0.55],
  'serverB-cache': [0.55, -0.55],
  'serverB-database': [2.1, 2.1],
};
/**
 * How far a label stands in front of the middle of its block, so that it covers no arrowhead: an
 * answer arrives behind it, and a request in front of it.
 */
const LABEL_FORWARD: Partial<Record<TierId, number>> = {
  client: 0.5,
  serverA: 0.15,
  serverB: 0.12,
};
const LINK_Y = 0.15;
/** The head of an arrow on a link. */
export const HEAD = { radius: 0.1, length: 0.24 };
/** Between a request and its answer on the same link. */
const TWO_WAYS = 0.28;

/** A shot that leaves out a tier also leaves out its label. */
const TIERS_IN: Record<ShotId, readonly TierId[]> = {
  overview: TIERS,
  entry: ['client', 'balancer', 'serverA', 'serverB'],
  stores: ['serverA', 'serverB', 'cache', 'database'],
};

// ---- Labels ---------------------------------------------------------------------------

export interface LabelLine {
  text: string;
  tone: 'name' | 'state' | 'old' | 'request' | 'answer';
  /** What the beat is about: on amber. */
  strong: boolean;
}

export interface SceneLabel {
  id: string;
  position: V3;
  lines: LabelLine[];
  /** Lines that have not appeared yet, so that the card keeps its size. */
  pending: number;
  /** How much of the card is to the left of its point: 0.5 is the middle. */
  left: number;
  focused: boolean;
  old: boolean;
}

/** On the top face of each block. The counter stands over the scene and not in a label. */
export const tierLabelsOf = (beat: StoryBeat, state = beat): SceneLabel[] =>
  TIERS_IN[beat.shot].map((tier) => {
    const { x, z, size } = BLOCKS[tier];
    const old = tier === 'cache' && isOld(state);
    return {
      id: tier,
      position: [x, size[1], z + (LABEL_FORWARD[tier] ?? 0)],
      // A server's label also moves sideways, off the answer that comes from the database
      left: tier === 'serverA' || tier === 'serverB' ? 0.6 : 0.5,
      pending: 0,
      focused: isFocused(beat, tier),
      old,
      lines: tierText(state, tier)
        .filter(({ field }) => field !== 'database.reads')
        .map(({ text, field }, i) => ({
          text,
          tone: i === 0 ? 'name' : old ? 'old' : 'state',
          strong: field !== undefined && isFocused(beat, field),
        })),
    };
  });

/** Up is deeper on this screen, because the client stands in front. */
const ARROW = { request: '↑', answer: '↓' } as const;

/**
 * A label stands on the middle of its link. Beside the frame's edge or a neighbour it moves
 * sideways, and still covers the link.
 */
const LEFT: Partial<Record<LinkId, number>> = {
  'balancer-serverA': 0.4,
  'balancer-serverB': 0.6,
  'serverA-cache': 0.4,
  'serverB-cache': 0.85,
  'serverB-database': 0.5,
};

/** One label for each link that this beat uses, with a line for each hop so far. */
export const linkLabelsOf = (beat: StoryBeat, shown = beat.hops.length): SceneLabel[] =>
  linksOf(beat).flatMap(({ id, hops }): SceneLabel[] => {
    const here = hops.filter(({ n }) => n <= shown);
    if (here.length === 0) return [];
    const { start, end } = endsOf(id);
    return [
      {
        id,
        position: middle(start, end),
        left: LEFT[id] ?? 0.5,
        pending: hops.length - here.length,
        focused: false,
        old: false,
        lines: here.map((hop) => ({
          text: hopText(hop, ARROW[hop.kind]),
          tone: hop.kind,
          strong: false,
        })),
      },
    ];
  });

const middle = (a: V3, b: V3): V3 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];

// ---- Links ----------------------------------------------------------------------------

/** From the back of the front block to the front of the one behind it. */
function endsOf(id: LinkId): { start: V3; end: V3 } {
  const { upper, lower } = LINKS.find((link) => link.id === id)!;
  const [a, b] = [BLOCKS[upper], BLOCKS[lower]];
  const [x1, x2] = LINK_X[id];
  return {
    // At the top edge: lower down, the block in front would hide the head of an answer
    start: [x1, a.size[1], a.z - a.size[2] / 2],
    end: [x2, LINK_Y, b.z + b.size[2] / 2],
  };
}

export interface SceneLink {
  id: LinkId;
  start: V3;
  end: V3;
  state: 'idle' | 'waiting' | 'used';
  arrows: { kind: 'request' | 'answer'; start: V3; end: V3 }[];
}

/** All seven links. A used one has an arrow for each way that a hop went. */
export const sceneLinksOf = (
  beat: StoryBeat,
  state = beat,
  shown = beat.hops.length
): SceneLink[] => {
  const used = linksOf(beat);
  return LINKS.map(({ id, upper, lower }) => {
    const { start, end } = endsOf(id);
    const hops = used.find((link) => link.id === id)?.hops ?? [];
    const kinds = (['request', 'answer'] as const).filter((kind) =>
      hops.some((hop) => hop.kind === kind)
    );
    // The place of an arrow does not change when the other one comes
    const beside = ([x, y, z]: V3, kind: string): V3 => [
      kinds.length < 2 ? x : x + (kind === 'request' ? -TWO_WAYS / 2 : TWO_WAYS / 2),
      y,
      z,
    ];
    const arrows = kinds
      .filter((kind) => hops.some((hop) => hop.kind === kind && hop.n <= shown))
      .map((kind) => ({
        kind,
        start: beside(kind === 'request' ? start : end, kind),
        end: beside(kind === 'request' ? end : start, kind),
      }));
    const waits = state.waiting.includes(upper) && state.waiting.includes(lower);
    return { id, start, end, arrows, state: arrows.length ? 'used' : waits ? 'waiting' : 'idle' };
  });
};

/** The line over the scene: the counter, which a beat can be about, and the time. */
export const counterParts = ({ reads, time }: StoryBeat): [string, string] => [
  `database reads: ${reads}`,
  ` · time: ${time} s`,
];
export const counterText = (beat: StoryBeat): string => counterParts(beat).join('');

// ---- Shots ----------------------------------------------------------------------------

/** More from the front than the kit's own direction, so that the labels of a row stay apart. */
export const DIRECTIONS: Partial<Record<ViewPreset, V3>> = { iso: [1.2, 10, 10] };

const boxOf = (tier: TierId): Box3 => {
  const { x, z, size } = BLOCKS[tier];
  const [w, h, d] = size;
  return [
    [x - w / 2, 0, z - d / 2],
    [x + w / 2, h, z + d / 2],
  ];
};

const PAD = { left: 18, right: 18, top: 52, bottom: 44 };
const shotOf = (tiers: readonly TierId[]) => ({ boxes: tiers.map(boxOf), pad: PAD });

/** What each shot frames, and the room (px) around it. `StoryCamera` adds the toolbar's. */
export const SHOTS: Record<ShotId, ReturnType<typeof shotOf>> = {
  overview: shotOf(TIERS_IN.overview),
  entry: shotOf(TIERS_IN.entry),
  stores: shotOf(TIERS_IN.stores),
};

/** Everything that can be drawn: panning stays inside it. */
export const SCENE_BOXES: Box3[] = SHOTS.overview.boxes;
