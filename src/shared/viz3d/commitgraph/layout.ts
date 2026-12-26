/**
 * World geometry of a commit graph, as pure functions: where a commit stands, the box a shot
 * frames for it, and the arrow from a child to its parent.
 *
 * THREE-FREE: only types cross from `viewerCamera`, so this file can be unit-tested without WebGL.
 *
 * A graph is a grid of cells on a floor (y = 0). Columns run left to right, oldest commit first;
 * rows run from the back toward the viewer, one per line of history.
 */
import type { Box3, V3 } from '../../components/viz/viewerCamera';

/** A commit's place on its graph's grid; the 2D and 3D views share it. */
export interface GraphCell {
  col: number;
  row: number;
}

export interface CommitGrid {
  /** Centre of each column (x). */
  colX: readonly number[];
  /** Centre of each row (z), back row first. */
  rowZ: readonly number[];
  /** Where the grid's own zero stands in the world, e.g. a clone's platform. */
  origin?: V3;
}

/** Centre of a commit's base. */
export function commitPos({ colX, rowZ, origin = [0, 0, 0] }: CommitGrid, cell: GraphCell): V3 {
  return [origin[0] + colX[cell.col], origin[1], origin[2] + rowZ[cell.row]];
}

/** The box a commit block of `size` fills: what a shot frames to keep that commit in view. */
export function commitBox(grid: CommitGrid, cell: GraphCell, size: V3): Box3 {
  const [x, y, z] = commitPos(grid, cell);
  return [
    [x - size[0] / 2, y, z - size[2] / 2],
    [x + size[0] / 2, y + size[1], z + size[2] / 2],
  ];
}

/** A quadratic curve: the shape of every arrow in a commit graph. */
export interface Arc {
  start: V3;
  mid: V3;
  end: V3;
}

/** How parent arrows run between blocks. The defaults suit a block about 2 units wide. */
export interface ParentArcStyle {
  /** Height the arrow leaves and lands at, as a fraction of the block's. */
  height?: number;
  /** How far an arrow between rows slides along the side faces, per unit between the rows. */
  lean?: number;
  /** Space between the arrow's tip and the parent. */
  gap?: number;
  /** Rise of the middle of an arrow within a row. */
  lift?: number;
  /** Rise of the middle of an arrow between two rows. */
  forkLift?: number;
}

/**
 * The arrow from a child commit to its parent, both given by the centre of their base. It runs
 * low, beneath the labels: from the child's left face to the parent's right face, or, for two
 * commits in one column, between the faces they turn to each other.
 */
export function parentArc(
  child: V3,
  parent: V3,
  size: V3,
  { height = 0.55, lean = 0.12, gap = 0.04, lift = 0.5, forkLift = 0.2 }: ParentArcStyle = {}
): Arc {
  const [cx, cy, cz] = child;
  const [px, py, pz] = parent;
  const rise = size[1] * height;
  if (cx === px) {
    const toward = Math.sign(cz - pz);
    return {
      start: [cx, cy + rise, cz - toward * (size[2] / 2 + 0.02)],
      mid: [cx - 0.5, (cy + py) / 2 + rise + 0.3, (cz + pz) / 2],
      end: [px, py + rise, pz + toward * (size[2] / 2 + gap)],
    };
  }
  const most = size[2] * 0.3;
  const slide = (dz: number) => Math.max(-most, Math.min(most, dz * lean));
  const start: V3 = [cx - size[0] / 2 - 0.02, cy + rise, cz + slide(pz - cz)];
  const end: V3 = [px + size[0] / 2 + gap, py + rise, pz + slide(cz - pz)];
  const mid: V3 = [
    (start[0] + end[0]) / 2,
    (start[1] + end[1]) / 2 + (cz === pz ? lift : forkLift),
    (start[2] + end[2]) / 2,
  ];
  return { start, mid, end };
}
