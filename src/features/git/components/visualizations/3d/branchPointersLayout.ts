/**
 * World geometry and camera shots of the Branch Pointers scene, as pure data.
 *
 * THREE-FREE: only types cross from `frameShot`, so this file can be unit-tested without WebGL.
 *
 * Labels are DOM cards of a fixed pixel size, while the scene is framed at whatever zoom fits the
 * viewer. A phone is too narrow for the wide layout's labels, so it gets a layout of its own: HEAD
 * stands behind the branches instead of beside them, the commit rows spread toward the viewer, and
 * the camera turns less, which leaves more of the width to the columns.
 */
import type { Box3, V3 } from '../../../../../shared/components/viz/viewerCamera';
import { commitBox, type CommitGrid } from '../../../../../shared/viz3d/commitgraph/layout';
import type { Shot, ShotPad } from '../../../../../shared/viz3d/frameShot';
import type { ShotId } from '../../../utils/branchPointersStory';

export type CardId = 'HEAD' | 'main' | 'feature';

export interface BranchPointersLayout {
  compact: boolean;
  /** Commit graph: 4 x 3 cells on the floor. Row 0 is the back row (nearest the refs shelf). */
  grid: CommitGrid;
  floor: Box3;
  /** The refs shelf, a raised strip behind the graph, and the cards that stand on it. */
  shelf: Box3;
  cards: Record<CardId, { x: number; z: number; w: number }>;
  cardH: number;
  /** HEAD's reflog stands on a lower step (the wing) in front of HEAD, as in the 2D view. */
  wing: Box3;
  reflog: { base: V3; size: V3 };
  /** Where the REFS caption starts. */
  refsCaption: V3;
  shots: Record<ShotId, Shot>;
}

export const COMMIT: V3 = [2, 0.6, 1.3];
export const SHELF_Y = 1.4;
export const WING_Y = 0.5;
export const CARD_D = 0.2;
/** Shelf depth behind and in front of a card. */
const SHELF_EDGE = 1.1;

/** Viewer width (px) under which the scene takes its compact layout and labels. */
const COMPACT_BELOW = 640;

interface Measures {
  compact: boolean;
  colX: number[];
  rowZ: number[];
  cards: BranchPointersLayout['cards'];
  cardH: number;
  reflog: BranchPointersLayout['reflog'];
  refsCaption: V3;
  pads: Record<ShotId, ShotPad>;
  isoDir?: V3;
}

function build(m: Measures): BranchPointersLayout {
  const { colX, rowZ, cards, cardH, reflog, pads, isoDir } = m;
  const grid: CommitGrid = { colX, rowZ };
  const { HEAD, main, feature } = cards;
  const [rx, , rz] = reflog.base;
  const [rw, rh] = reflog.size;

  const cell = (col: number, row: number) => commitBox(grid, { col, row }, COMMIT);
  const card = ({ x, z, w }: BranchPointersLayout['cards'][CardId]): Box3 => [
    [x - w / 2, SHELF_Y, z - CARD_D],
    [x + w / 2, SHELF_Y + cardH + 0.6, z + CARD_D],
  ];
  const reflogBox: Box3 = [
    [rx - rw / 2, WING_Y, rz],
    [rx + rw / 2, WING_Y + rh, rz],
  ];
  const graph = [cell(0, 1), cell(1, 1), cell(3, 1), cell(2, 0), cell(2, 2)];
  const refs = [card(HEAD), card(main), card(feature), reflogBox];
  const shot = (id: ShotId, boxes: Box3[]): Shot => ({ boxes, pad: pads[id], isoDir });

  const shelf: Box3 = [
    [HEAD.x - HEAD.w / 2 - 0.6, 0, HEAD.z - SHELF_EDGE],
    [feature.x + feature.w / 2 + 0.6, SHELF_Y, main.z + SHELF_EDGE],
  ];
  return {
    compact: m.compact,
    grid,
    floor: [
      [colX[0] - 1.6, 0, rowZ[0] - 1.3],
      [colX[3] + 1.6, 0, rowZ[2] + 1.9],
    ],
    shelf,
    cards,
    cardH,
    wing: [
      [rx - rw / 2 - 0.4, 0, shelf[1][2]],
      [rx + rw / 2 + 0.4, WING_Y, rz + 0.7],
    ],
    reflog,
    refsCaption: m.refsCaption,
    shots: {
      overview: shot('overview', [...graph, ...refs]),
      graph: shot('graph', graph),
      refs: shot('refs', [...refs, cell(1, 1), cell(2, 1)]),
      bridge: shot('bridge', [...refs, ...graph.slice(1)]),
      orphan: shot('orphan', [card(HEAD), reflogBox, cell(1, 1), cell(2, 0)]),
    },
  };
}

const WIDE = build({
  compact: false,
  colX: [-5.7, -1.9, 1.9, 5.7],
  rowZ: [-4.4, 0, 5.2],
  cards: {
    HEAD: { x: -6.8, z: -10, w: 5.2 },
    main: { x: 0.8, z: -10, w: 4.4 },
    feature: { x: 7.3, z: -10, w: 4.4 },
  },
  cardH: 2.2,
  reflog: { base: [-7.8, WING_Y, -3.9], size: [4.8, 3.4, CARD_D] },
  refsCaption: [3, SHELF_Y * 0.6, -8.9],
  // The reflog's label is wider than its card, so shots that hold it keep extra room on the left.
  pads: {
    overview: { left: 80, right: 70, top: 30, bottom: 56 },
    graph: { left: 40, right: 90, top: 50, bottom: 70 },
    refs: { left: 80, right: 50, top: 30, bottom: 30 },
    bridge: { left: 80, right: 70, top: 30, bottom: 56 },
    orphan: { left: 80, right: 60, top: 40, bottom: 60 },
  },
});

// Compact cards are at least as wide as their labels, so the shots need little room at the sides.
const COMPACT_PAD: ShotPad = { left: 10, right: 6, top: 12, bottom: 48 };
const COMPACT = build({
  compact: true,
  colX: [-6.6, -2.2, 2.2, 6.6],
  rowZ: [0, 5.8, 11.6],
  cards: {
    HEAD: { x: -3.7, z: -11, w: 11.4 },
    main: { x: 1.6, z: -5, w: 4.2 },
    feature: { x: 7, z: -5, w: 4.6 },
  },
  cardH: 2.8,
  reflog: { base: [-5.6, WING_Y, 1.8], size: [6.6, 8, CARD_D] },
  refsCaption: [-9.2, SHELF_Y, -9.9],
  pads: {
    overview: COMPACT_PAD,
    // Room above for the refs shelf: cut off, its labels would stick out under the toolbar.
    graph: { left: 26, right: 52, top: 170, bottom: 48 },
    // The refs shot has height to spare: it goes to the commits below the arrows.
    refs: { ...COMPACT_PAD, bottom: 104 },
    bridge: COMPACT_PAD,
    // f6b1's label is wider than its block and must clear the toolbar.
    orphan: { ...COMPACT_PAD, right: 44 },
  },
  isoDir: [1, 10, 11],
});

export const layoutFor = (viewerWidth: number): BranchPointersLayout =>
  viewerWidth < COMPACT_BELOW ? COMPACT : WIDE;
