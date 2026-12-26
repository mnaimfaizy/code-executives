/**
 * Where the Branch Pointers 2D view puts things on a phone: HEAD on top, the feature and main
 * cards below it, then the commit graph, then HEAD's reflog across the full width. Also the few
 * pieces of geometry both orientations share. Pure: no React.
 *
 * Every position is fixed by the model's cells and ids, so nothing moves between beats.
 */
import {
  getCommit,
  type BranchId,
  type Commit,
  type Ref,
  type Reference,
  type StoryBeat,
} from '../../../utils/branchPointersStory';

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

// ---------------------------------------------------------------------------
// Shared by both orientations

/** Radius of a commit node. */
export const NODE_R = 18;

/** Parent arrow: straight, from the child's rim to the parent's rim (child to parent). */
export function parentPath(child: Point, parent: Point): string {
  const dx = parent.x - child.x;
  const dy = parent.y - child.y;
  const len = Math.hypot(dx, dy);
  const ux = dx / len;
  const uy = dy / len;
  const s = { x: child.x + ux * NODE_R, y: child.y + uy * NODE_R };
  const e = { x: parent.x - ux * (NODE_R + 3), y: parent.y - uy * (NODE_R + 3) };
  return `M ${s.x} ${s.y} L ${e.x} ${e.y}`;
}

/** True when a commit that still exists sits above `target` in its column of the graph. */
export const isBlockedAbove = (beat: StoryBeat, target: Commit): boolean =>
  beat.commits.some(
    (c) => c.state !== 'collected' && c.cell.col === target.cell.col && c.cell.row < target.cell.row
  );

/**
 * Keeps reflog actions inside the card: `checkout: moving from a to b` reads `checkout: a → b`,
 * and an action longer than `max` characters keeps only what is before its colon.
 */
export function shortAction(action: string, max: number): string {
  const moved = action.match(/^checkout: moving from (\S+) to (\S+)$/);
  if (moved) return `checkout: ${moved[1]} → ${moved[2]}`;
  if (action.length <= max) return action;
  return action.split(':')[0];
}

// ---------------------------------------------------------------------------
// Portrait

export const PORTRAIT_VIEW = { width: 408, height: 662 } as const;

export const PORTRAIT_REFS: Box = { x: 6, y: 6, w: 396, h: 224 };
export const PORTRAIT_GRAPH: Box = { x: 6, y: 238, w: 396, h: 228 };

const HEAD_CARD: Box = { x: 84, y: 32, w: 240, h: 78 };
const BRANCH_CARD: Record<BranchId, Box> = {
  feature: { x: 14, y: 142, w: 172, h: 78 },
  main: { x: 222, y: 142, w: 172, h: 78 },
};
const REFLOG_CARD: Box = { x: 6, y: 474, w: 396, h: 182 };

/** Where the rows of the reflog card go, measured from the card's top left corner. */
export const PORTRAIT_REFLOG = {
  /** Top of the first row, and the height of each. */
  top: 30,
  line: 14.5,
  /** The columns: `HEAD@{n}`, the commit id, the action. */
  indexX: 10,
  commitX: 76,
  actionX: 114,
  /** Longest action written out in full, in characters. */
  maxAction: 36,
} as const;

const NODE_X0 = 40;
const NODE_DX = 98;
const NODE_Y0 = PORTRAIT_GRAPH.y + 58;
const NODE_DY = 66;

/** x where HEAD's arrow drops: straight into the branch card it names. */
const HEAD_DROP_X: Record<BranchId, number> = { feature: 140, main: 268 };
/** The gap between the two branch cards, which a detached HEAD's arrow runs down. */
const GAP_X = 204;
/** x where feature's arrow leaves its card. */
const FEATURE_X = 160;

export const portraitNode = (c: Commit): Point => ({
  x: NODE_X0 + c.cell.col * NODE_DX,
  y: NODE_Y0 + c.cell.row * NODE_DY,
});

export function portraitRefBox(r: Ref): Box {
  if (r.kind === 'head') return HEAD_CARD;
  return r.kind === 'reflog' ? REFLOG_CARD : BRANCH_CARD[r.id];
}

/** Detached HEAD: down the gap between the branch cards, then into the commit from above. */
function headToCommitPath(target: Point): string {
  const turnY = target.y - NODE_R - 20;
  const dir = target.x < GAP_X ? -1 : 1;
  const r = 10;
  return [
    `M ${GAP_X} ${HEAD_CARD.y + HEAD_CARD.h}`,
    `V ${turnY - r}`,
    `Q ${GAP_X} ${turnY} ${GAP_X + dir * r} ${turnY}`,
    `H ${target.x - dir * r}`,
    `Q ${target.x} ${turnY} ${target.x} ${turnY + r}`,
    `V ${target.y - NODE_R - 3}`,
  ].join(' ');
}

/**
 * feature's arrow lands left of the commit's top, so main's can land beside it. When a commit
 * sits above the target it drops down the gap to its left and enters from the side instead.
 */
function featurePath(target: Point, blockedAbove: boolean): string {
  const sy = BRANCH_CARD.feature.y + BRANCH_CARD.feature.h;
  if (blockedAbove) {
    const dropX = target.x - NODE_DX / 2;
    return [
      `M ${FEATURE_X} ${sy}`,
      `C ${FEATURE_X} ${sy + 40}, ${dropX} ${sy + 30}, ${dropX} ${sy + 70}`,
      `V ${target.y - 14}`,
      `Q ${dropX} ${target.y} ${dropX + 14} ${target.y}`,
      `H ${target.x - NODE_R - 3}`,
    ].join(' ');
  }
  const endY = target.y - NODE_R;
  return `M ${FEATURE_X} ${sy} C ${FEATURE_X} ${sy + 50}, ${target.x + 10} ${endY - 50}, ${target.x - 4} ${endY - 2}`;
}

/** main's arrow leaves its card as near above the commit as the card reaches. */
function mainPath(target: Point): string {
  const sy = BRANCH_CARD.main.y + BRANCH_CARD.main.h;
  const endX = target.x < 200 ? target.x + 8 : target.x;
  const endY = target.y - NODE_R;
  const sx = target.x > 300 ? target.x : target.x > 200 ? 262 : 240;
  if (sx === endX) return `M ${sx} ${sy} V ${endY - 3}`;
  const bend = endX < sx ? 16 : -16;
  return `M ${sx} ${sy} C ${sx} ${sy + 45}, ${endX + bend} ${endY - 50}, ${endX} ${endY - 3}`;
}

/** The path of one arrow, or `null` when an end of it is not in the beat. */
export function portraitArrowPath(beat: StoryBeat, ref: Reference): string | null {
  if (ref.toKind === 'ref') {
    const x = HEAD_DROP_X[ref.to as BranchId];
    return `M ${x} ${HEAD_CARD.y + HEAD_CARD.h} V ${BRANCH_CARD[ref.to as BranchId].y - 3}`;
  }
  const commit = getCommit(beat, ref.to);
  if (!commit) return null;
  const target = portraitNode(commit);
  if (ref.kind === 'parent') {
    const child = getCommit(beat, ref.fromOwner);
    return child ? parentPath(portraitNode(child), target) : null;
  }
  if (ref.fromOwner === 'HEAD') return headToCommitPath(target);
  if (ref.fromOwner === 'feature') return featurePath(target, isBlockedAbove(beat, commit));
  return mainPath(target);
}
