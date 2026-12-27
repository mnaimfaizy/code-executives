import { describe, expect, it } from 'vitest';
import type { V3 } from '../../components/viz/viewerCamera';
import { commitBox, commitPos, parentArc, type Arc, type CommitGrid } from './layout';

const GRID: CommitGrid = { colX: [-4, 0, 4], rowZ: [-3, 0, 5] };
const SIZE: V3 = [2, 0.6, 1.3];
const cell = (col: number, row: number) => ({ col, row });
const arc = (child: [number, number], parent: [number, number]): Arc =>
  parentArc(commitPos(GRID, cell(...child)), commitPos(GRID, cell(...parent)), SIZE);

describe('commitPos', () => {
  it('stands a commit on the floor at its cell', () => {
    expect(commitPos(GRID, cell(2, 0))).toEqual([4, 0, -3]);
  });

  it('moves the whole grid to its origin', () => {
    const platform: CommitGrid = { ...GRID, origin: [10, 1, -20] };
    expect(commitPos(platform, cell(0, 2))).toEqual([6, 1, -15]);
  });
});

describe('commitBox', () => {
  it('is the block that stands on the cell', () => {
    const [min, max] = commitBox({ ...GRID, origin: [10, 1, 0] }, cell(1, 1), SIZE);
    expect(min).toEqual([9, 1, -0.65]);
    expect(max).toEqual([11, 1.6, 0.65]);
  });
});

describe('parentArc', () => {
  it('runs from the left face of the child to the right face of the parent', () => {
    const { start, mid, end } = arc([1, 1], [0, 1]);
    expect(start[0]).toBeCloseTo(-1.02);
    expect(end[0]).toBeCloseTo(-2.96);
    expect([start[2], mid[2], end[2]]).toEqual([0, 0, 0]);
    expect(mid[1]).toBeGreaterThan(start[1]);
  });

  it('leaves and lands on the side faces, below the top of the blocks', () => {
    for (const { start, end } of [arc([1, 0], [0, 1]), arc([1, 2], [0, 1]), arc([1, 1], [0, 1])])
      for (const p of [start, end]) {
        expect(p[1]).toBeGreaterThan(0);
        expect(p[1]).toBeLessThan(SIZE[1]);
      }
  });

  it('leans toward the other row, and stays on the face however far that row is', () => {
    const near = arc([1, 0], [0, 1]);
    expect(near.start[2]).toBeGreaterThan(-3);
    expect(near.end[2]).toBeLessThan(0);
    const far = parentArc([4, 0, 100], [0, 0, 0], SIZE);
    expect(100 - far.start[2]).toBeCloseTo(SIZE[2] * 0.3);
    expect(far.end[2]).toBeCloseTo(SIZE[2] * 0.3);
  });

  it('joins the facing sides of two commits in one column, whichever is in front', () => {
    const back = arc([1, 2], [1, 1]);
    expect(back.start[2]).toBeCloseTo(5 - 0.67);
    expect(back.end[2]).toBeCloseTo(0.69);
    const front = arc([1, 0], [1, 1]);
    expect(front.start[2]).toBeCloseTo(-3 + 0.67);
    expect(front.end[2]).toBeCloseTo(-0.69);
  });

  it('follows a graph that does not stand at height 0', () => {
    const low = parentArc([4, 0, 0], [0, 0, 0], SIZE);
    const high = parentArc([4, 2, 0], [0, 2, 0], SIZE);
    for (const k of ['start', 'mid', 'end'] as const) expect(high[k][1]).toBeCloseTo(low[k][1] + 2);
  });

  it('takes the look of a smaller graph', () => {
    const { start, end } = parentArc([4, 0, 0], [0, 0, 0], SIZE, { height: 0.5, gap: 0.1 });
    expect(start[1]).toBeCloseTo(0.3);
    expect(end[0]).toBeCloseTo(1.1);
  });
});
