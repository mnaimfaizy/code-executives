/**
 * World geometry and camera shots of the "Shipping a feature" scene, as pure functions.
 *
 * THREE-FREE: only types cross from `frameShot`, so this file can be unit-tested without WebGL.
 *
 * Each cast member owns a platform. A wide viewer shows them two by two, like the 2D view. Labels
 * are DOM cards of a fixed pixel size, so in a portrait viewer (a phone) two platforms side by side
 * leave no room for them. There the platforms stand in one column instead, and what crosses between
 * them runs along the column: tracking links down its right edge, commits between the grid columns.
 */
import type { Box3, V3 } from '../../../../../shared/components/viz/viewerCamera';
import { commitPos } from '../../../../../shared/viz3d/commitgraph/layout';
import type { Shot, ShotPad } from '../../../../../shared/viz3d/frameShot';
import type { CastId, Cell, GraphRegionId, ShotId } from '../../../utils/shipAFeatureScenario';

export const REGIONS = ['you', 'sam', 'origin', 'ci'] as const satisfies readonly CastId[];

export const PW = 10.8; // platform width
export const HALF = PW / 2;
export const PLAT_H = 0.3;
export const CARD_D = 0.4;

/** Measures of a platform's inside are local: `x` across (centre 0), `z` from its back edge. */
export interface ShipLayout {
  /** The platforms stand in one column, for a portrait viewer. */
  stacked: boolean;
  /** Centre of each platform's back edge. */
  platform: Record<CastId, { x: number; z: number }>;
  depth: Record<CastId, number>;
  headerZ: number;
  colX: number[];
  rowZ: number[];
  block: V3;
  /** Ref rail: two rows of upright cards in front of the grid. */
  railRowZ: number[];
  railCol: { x: number; w: number }[];
  /** Rail slot to (col, row). Clones: 0 main, 1 own branch, 2-3 remote-tracking refs. */
  cloneRail: Cell[];
  /**
   * Origin: 0 main, 1 rate-limit, 2 feature/search. rate-limit is gone before PR #7 opens, so it
   * borrows the front of the column the PR card later fills.
   */
  originRail: Cell[];
  cardH: number;
  pr: { x: number; z: number; w: number; h: number };
  ciCards: { x: number; z: number; w: number }[];
}

/** World point from a platform's local coordinates. */
export const at = ({ platform }: ShipLayout, r: CastId, lx: number, y: number, lz: number): V3 => [
  platform[r].x + lx,
  y,
  platform[r].z + lz,
];

export const blockPos = (l: ShipLayout, r: GraphRegionId, cell: Cell): V3 =>
  commitPos({ colX: l.colX, rowZ: l.rowZ, origin: at(l, r, 0, 0, 0) }, cell);

export const railCell = (l: ShipLayout, region: GraphRegionId, slot: number) =>
  (region === 'origin' ? l.originRail : l.cloneRail)[slot];

/** Centre of a ref card's base. */
export const cardBase = (l: ShipLayout, region: GraphRegionId, slot: number): V3 => {
  const c = railCell(l, region, slot);
  return at(l, region, l.railCol[c.col].x, 0, l.railRowZ[c.row]);
};
export const cardWidth = (l: ShipLayout, region: GraphRegionId, slot: number) =>
  l.railCol[railCell(l, region, slot).col].w;

// ---- The two layouts ------------------------------------------------------------------------

const CLONE_RAIL: Cell[] = [
  { col: 0, row: 0 },
  { col: 0, row: 1 },
  { col: 1, row: 0 },
  { col: 1, row: 1 },
];

const GX = 2.2; // gutter between left and right platforms (tracking links cross it)
const GZ = 1.2; // gutter between back and front rows
const SIDE_X = (PW + GX) / 2;

const WIDE: ShipLayout = {
  stacked: false,
  platform: {
    you: { x: -SIDE_X, z: -GZ / 2 - 13.2 },
    origin: { x: SIDE_X, z: -GZ / 2 - 13.2 },
    sam: { x: -SIDE_X, z: GZ / 2 },
    ci: { x: SIDE_X, z: GZ / 2 },
  },
  depth: { you: 13.2, origin: 13.2, sam: 13.2, ci: 8.4 },
  headerZ: 1.05,
  colX: [-3.6, -1.2, 1.2, 3.6],
  rowZ: [3.1, 5.0, 6.9],
  block: [1.5, 0.45, 0.9],
  // Branches on the left column, remote-tracking refs on the right, as in 2D. Origin's branches
  // fill the left column; its PR card spans the right one.
  railRowZ: [9.2, 12],
  railCol: [
    { x: -3.45, w: 3.7 },
    { x: 2.95, w: 4.7 },
  ],
  cloneRail: CLONE_RAIL,
  originRail: [
    { col: 0, row: 0 },
    { col: 1, row: 1 },
    { col: 0, row: 1 },
  ],
  cardH: 1,
  pr: { x: 2.95, z: 10.6, w: 4.7, h: 1.6 },
  ciCards: [
    { x: 0, z: 3.8, w: PW - 1 },
    { x: 0, z: 6.8, w: PW - 1 },
  ],
};

const STACK_DEPTH = 10.8;
const STACK_STEP = STACK_DEPTH + 0.6;

const STACKED: ShipLayout = {
  stacked: true,
  platform: {
    you: { x: 0, z: -1.5 * STACK_STEP },
    origin: { x: 0, z: -0.5 * STACK_STEP },
    sam: { x: 0, z: 0.5 * STACK_STEP },
    ci: { x: 0, z: 1.5 * STACK_STEP },
  },
  depth: { you: STACK_DEPTH, origin: STACK_DEPTH, sam: STACK_DEPTH, ci: 4 },
  headerZ: 0.8,
  colX: [-4, -1.45, 1.45, 4],
  rowZ: [2.7, 4.2, 5.7],
  block: [1.9, 0.45, 0.9],
  railRowZ: [7.9, 10.35],
  railCol: [
    { x: -3.05, w: 4.3 },
    { x: 2.9, w: 4.7 },
  ],
  cloneRail: CLONE_RAIL,
  // Origin's branches stand on the right, where the links come in, and the PR card on the left.
  // feature/search stands behind main, so the link to it runs inside the one to main.
  originRail: [
    { col: 1, row: 1 },
    { col: 0, row: 1 },
    { col: 1, row: 0 },
  ],
  cardH: 1.4,
  pr: { x: -2.8, z: 10.05, w: 5, h: 2.8 },
  ciCards: [
    { x: -2.8, z: 3.5, w: 5 },
    { x: 2.8, z: 3.5, w: 5 },
  ],
};

/** A portrait viewer stacks the platforms; any other keeps them two by two. */
export const layoutFor = (width: number, height: number): ShipLayout =>
  height > width ? STACKED : WIDE;

// ---- Camera shots ---------------------------------------------------------------------------

export const platformBox = ({ platform, depth, cardH }: ShipLayout, r: CastId): Box3 => {
  const { x, z } = platform[r];
  return [
    [x - HALF, -PLAT_H, z],
    [x + HALF, cardH, z + depth[r]],
  ];
};

/** The isometric direction of the column: nearly straight on, so its foot stays under its head. */
const STACK_DIR: V3 = [0.3, 10, 11];

function shotsOf(l: ShipLayout): Record<ShotId, Shot> {
  const { stacked, colX, rowZ, block, railRowZ, depth, cardH } = l;
  // The column is as wide as the viewer in every shot, so a shot only moves along it. Room below
  // a shot's platforms lifts them toward the top, where the reader starts.
  const pad = (below: number): ShotPad =>
    stacked
      ? { left: 8, right: 22, top: 12, bottom: 24 + below }
      : { left: 14, right: 14, top: 16, bottom: 24 };
  const shot = (boxes: Box3[], below = 0): Shot => ({
    boxes,
    pad: pad(below),
    isoDir: stacked ? STACK_DIR : undefined,
  });
  const inOrigin = (x0: number, x1: number, z0: number, z1: number): Box3 => [
    at(l, 'origin', x0, 0, z0),
    at(l, 'origin', x1, cardH, z1),
  ];
  return {
    overview: shot(REGIONS.map((r) => platformBox(l, r))),
    you: shot([platformBox(l, 'you')], 260),
    origin: shot([platformBox(l, 'origin')]),
    bridge: shot([platformBox(l, 'you'), platformBox(l, 'origin')], 160),
    ship: shot([
      // Origin's grid columns 2-3, its whole rail (branches and PR #7), and the CI runner.
      inOrigin(colX[2] - block[0], HALF, rowZ[0] - 1, rowZ[2] + 1),
      inOrigin(-HALF, HALF, railRowZ[0] - 1, depth.origin),
      platformBox(l, 'ci'),
    ]),
  };
}

const SHOTS = new Map([WIDE, STACKED].map((l) => [l, shotsOf(l)] as const));
export const shotFor = (l: ShipLayout, id: ShotId): Shot => SHOTS.get(l)![id];

// ---- What crosses between stacked platforms ---------------------------------------------------

/**
 * Points of a tracking link in the column, from a clone's remote-tracking card to origin's branch
 * card. Links leave and land on the cards' right edges and run beside the platforms: the link to
 * main outside, the one to feature/search inside it, so they never cross. Origin's rate-limit
 * stands on the left, so Sam's link to it climbs between Sam's rail columns and past the grid.
 */
export function stackedLink(
  l: ShipLayout,
  local: { region: GraphRegionId; slot: number },
  remoteSlot: number
): V3[] {
  const [sx, , sz] = cardBase(l, local.region, local.slot);
  const [ex, , ez] = cardBase(l, 'origin', remoteSlot);
  const sw = cardWidth(l, local.region, local.slot) / 2;
  const end = (y: number): V3 => [ex + cardWidth(l, 'origin', remoteSlot) / 2 + 0.04, y, ez];
  const y = l.cardH * 0.5;
  if (railCell(l, 'origin', remoteSlot).col === 0) {
    const { z } = l.platform[local.region];
    return [
      [sx - sw - 0.02, y, sz],
      [-0.2, y, z + l.railRowZ[0]],
      [1.6, y, z + l.rowZ[0]],
      [1.6, y, z],
      end(y),
    ];
  }
  const lane = HALF + (railCell(l, 'origin', remoteSlot).row === 1 ? 0.55 : 0.15);
  const toward = Math.sign(ez - sz);
  return [
    [sx + sw + 0.02, y, sz],
    [lane, y, sz + toward * 1.2],
    [lane, y, ez - toward * 1.2],
    // Links from the two clones land above and below each other.
    end(l.cardH * (toward > 0 ? 0.8 : 0.3)),
  ];
}

/**
 * Points of a commit's way along the column: out of the side of its block that faces the middle,
 * down (or up) the gap between the grid's middle columns and the rail's two, into the same side.
 */
export function stackedCrossing(
  l: ShipLayout,
  from: GraphRegionId,
  to: GraphRegionId,
  cell: Cell
): V3[] {
  const [x, , sz] = blockPos(l, from, cell);
  const [, , ez] = blockPos(l, to, cell);
  const inward = x < 0 ? 1 : -1;
  const lane = x < 0 ? -0.35 : 0.05;
  const face = x + (inward * l.block[0]) / 2;
  const toward = Math.sign(ez - sz);
  const y = l.block[1] * 0.5;
  return [
    [face, y, sz],
    [lane, 0.08, sz + toward * 1.2],
    [lane, 0.08, ez - toward * 1.2],
    [face + inward * 0.05, y, ez],
  ];
}
