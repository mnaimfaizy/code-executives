/**
 * Where the Ship a Feature 2D view puts things: the shared layout contract, the arrow geometry
 * both orientations use, and the portrait (phone) layout. Pure: no React.
 *
 * Portrait stacks the regions: your clone, origin, Sam's clone, the CI runner. In each clone and
 * in origin the commit grid is on the left and the ref rail on the right. Tracking links run in
 * lanes to the right of the rails; push and fetch crossings run in the gap between two grid
 * columns.
 */
import {
  GRAPH_REGIONS,
  type CastId,
  type Cell,
  type GraphRegionId,
  type ScenarioBeat,
  type TrackingLink,
} from '../../../utils/shipAFeatureScenario';

export interface Point {
  x: number;
  y: number;
}

export interface Box extends Point {
  w: number;
  h: number;
}

export interface LinkPath {
  d: string;
  /** Centre of the cross that ends a link whose origin branch is gone. */
  end: Point;
}

/** Everything that differs between the two orientations. */
export interface ShipAFeatureLayout {
  view: { width: number; height: number };
  /** In drawing order. */
  regionOrder: readonly CastId[];
  region: Record<CastId, Box>;
  /** Size of a commit block. */
  node: { w: number; h: number };
  /** Centre of a commit: region + cell, identical for every beat. */
  nodeCenter: (region: GraphRegionId, cell: Cell) => Point;
  /** Baseline of a commit's state tag, from the commit's centre. */
  stateTag: Point;
  refBox: (region: GraphRegionId, slot: number) => Box;
  pr: Box;
  job: Box;
  checkout: Box;
  /** The track of a commit copied from one region to another. */
  crossingPath: (from: GraphRegionId, to: GraphRegionId, cell: Cell) => string;
  linkPath: (beat: ScenarioBeat, link: TrackingLink) => LinkPath | null;
}

/** Where a segment from `c` towards `to` leaves the commit block's rim. */
export function blockEdge(c: Point, to: Point, node: { w: number; h: number }, pad = 0): Point {
  const dx = to.x - c.x;
  const dy = to.y - c.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const hw = node.w / 2 + pad;
  const hh = node.h / 2 + pad;
  const t = Math.min(ux ? hw / Math.abs(ux) : Infinity, uy ? hh / Math.abs(uy) : Infinity);
  return { x: c.x + ux * t, y: c.y + uy * t };
}

export interface ParentArrow {
  id: string;
  d: string;
  faded: boolean;
}

/** Child to parent, inside each region. */
export function parentArrows(
  beat: ScenarioBeat,
  { node, nodeCenter }: Pick<ShipAFeatureLayout, 'node' | 'nodeCenter'>
): ParentArrow[] {
  const arrows: ParentArrow[] = [];
  for (const r of GRAPH_REGIONS) {
    const commits = beat.regions[r].commits;
    for (const child of commits) {
      for (const sha of child.parents) {
        const parent = commits.find((c) => c.sha === sha);
        if (!parent) continue;
        const a = nodeCenter(r, child.cell);
        const b = nodeCenter(r, parent.cell);
        const s = blockEdge(a, b, node);
        const e = blockEdge(b, a, node, 3);
        arrows.push({
          id: `${child.id}>${sha}`,
          d: `M ${s.x} ${s.y} L ${e.x} ${e.y}`,
          faded: child.state !== 'live',
        });
      }
    }
  }
  return arrows;
}

/** Origin's rail slot for each branch a tracking link can name. */
const ORIGIN_SLOT: Record<string, number> = { main: 0, 'rate-limit': 1, 'feature/search': 2 };

/** The clone card a link leaves and the origin card it records. */
export function linkEnds(
  beat: ScenarioBeat,
  link: TrackingLink,
  refBox: ShipAFeatureLayout['refBox']
): { region: GraphRegionId; from: Box; to: Box } | null {
  const region = link.local.split('.')[0] as GraphRegionId;
  const local = beat.regions[region].refs.find((r) => r.id === link.local);
  if (!local) return null;
  return {
    region,
    from: refBox(region, local.slot),
    to: refBox('origin', ORIGIN_SLOT[link.remote.slice('origin.'.length)]),
  };
}

// ---------------------------------------------------------------------------
// Portrait

const REGION: Record<CastId, Box> = {
  you: { x: 4, y: 4, w: 402, h: 196 },
  origin: { x: 4, y: 208, w: 402, h: 236 },
  sam: { x: 4, y: 452, w: 402, h: 122 },
  ci: { x: 4, y: 582, w: 402, h: 110 },
};

const NODE = { w: 38, h: 22 };
const NODE_DX = 56;

/** Sam's clone holds two rows of commits and never changes, so its grid is tighter. */
const nodeCenter = (region: GraphRegionId, cell: Cell): Point => ({
  x: REGION[region].x + 32 + cell.col * NODE_DX,
  y: REGION[region].y + (region === 'sam' ? 58 + cell.row * 40 : 62 + cell.row * 44),
});

const RAIL_X = 232;
const RAIL_W = 142;
const RAIL_TOP = 40;
const CARD_H = 34;

/** Rail slot to row. The orders keep the links to origin's cards nested, not tangled. */
const RAIL_ROW: Record<'you' | 'origin', number[]> = { you: [0, 1, 3, 2], origin: [0, 2, 1] };
/** Sam's rail has two columns: branches beside the commits, remote-tracking refs on the right. */
const SAM_RAIL: Cell[] = [
  { col: 0, row: 0 },
  { col: 0, row: 1 },
  { col: 1, row: 1 },
  { col: 1, row: 0 },
];

const refBox = (region: GraphRegionId, slot: number): Box => {
  const r = REGION[region];
  if (region === 'sam') {
    const { col, row } = SAM_RAIL[slot];
    return {
      x: r.x + (col === 0 ? 116 : RAIL_X),
      y: r.y + RAIL_TOP + row * 39,
      w: col === 0 ? 110 : RAIL_W,
      h: CARD_H,
    };
  }
  return {
    x: r.x + RAIL_X,
    y: r.y + RAIL_TOP + RAIL_ROW[region][slot] * 38,
    w: RAIL_W,
    h: CARD_H,
  };
};

/**
 * Each link's lane, right of the rails. The first and the last share one: your link to
 * origin/main ends above where Sam's link to rate-limit starts.
 */
const LINK_LANE: Record<string, number> = {
  'link.you.origin/main': 384,
  'link.you.origin/feature/search': 391,
  'link.sam.origin/main': 398,
  'link.sam.origin/rate-limit': 384,
};

export interface LinkRoute {
  start: Point;
  lane: number;
  /** Tip of the arrow, beside origin's card. */
  end: Point;
}

export function portraitLinkRoute(beat: ScenarioBeat, link: TrackingLink): LinkRoute | null {
  const ends = linkEnds(beat, link, refBox);
  if (!ends) return null;
  const { region, from, to } = ends;
  return {
    start: { x: from.x + from.w, y: from.y + from.h / 2 },
    lane: LINK_LANE[link.id],
    // Your links land above the card's middle and Sam's below, so two on one card stay apart.
    end: { x: to.x + to.w + 3, y: to.y + to.h / 2 + (region === 'you' ? -5 : 6) },
  };
}

const linkPath = (beat: ScenarioBeat, link: TrackingLink): LinkPath | null => {
  const route = portraitLinkRoute(beat, link);
  if (!route) return null;
  const { start, lane, end } = route;
  const r = 5;
  // The nearest lane is under 5 from the tip: a full corner would overshoot it and turn the arrow.
  // Its corner then ends at the tip, with no last run: Safari aims an arrowhead by that run even
  // when its length is zero, and gets it backwards.
  const tip = Math.min(r, lane - end.x);
  const dir = end.y > start.y ? 1 : -1;
  return {
    d: [
      `M ${start.x} ${start.y}`,
      `H ${lane - r}`,
      `Q ${lane} ${start.y} ${lane} ${start.y + dir * r}`,
      `V ${end.y - dir * tip}`,
      `Q ${lane} ${end.y} ${lane - tip} ${end.y}`,
      ...(lane - tip > end.x ? [`H ${end.x}`] : []),
    ].join(' '),
    end: { x: end.x + 2, y: end.y },
  };
};

export interface CrossingRoute {
  start: Point;
  /** Middle of the gap to the right of the commit's column. */
  lane: number;
  end: Point;
}

export function portraitCrossingRoute(
  from: GraphRegionId,
  to: GraphRegionId,
  cell: Cell
): CrossingRoute {
  const a = nodeCenter(from, cell);
  const b = nodeCenter(to, cell);
  return {
    start: { x: a.x + NODE.w / 2, y: a.y },
    lane: a.x + NODE_DX / 2,
    end: { x: b.x + NODE.w / 2 + 3, y: b.y },
  };
}

const crossingPath: ShipAFeatureLayout['crossingPath'] = (from, to, cell) => {
  const { start, lane, end } = portraitCrossingRoute(from, to, cell);
  const dir = end.y > start.y ? 1 : -1;
  return [
    `M ${start.x} ${start.y}`,
    `Q ${lane} ${start.y} ${lane} ${start.y + dir * 8}`,
    `V ${end.y - dir * 8}`,
    `Q ${lane} ${end.y} ${end.x} ${end.y}`,
  ].join(' ');
};

export const PORTRAIT: ShipAFeatureLayout = {
  view: { width: 410, height: 696 },
  regionOrder: ['you', 'origin', 'sam', 'ci'],
  region: REGION,
  node: NODE,
  nodeCenter,
  stateTag: { x: -5, y: 25 },
  refBox,
  pr: { x: 12, y: REGION.origin.y + 180, w: 366, h: 50 },
  job: { x: 12, y: REGION.ci.y + 40, w: 190, h: 62 },
  checkout: { x: 208, y: REGION.ci.y + 40, w: 190, h: 62 },
  crossingPath,
  linkPath,
};
