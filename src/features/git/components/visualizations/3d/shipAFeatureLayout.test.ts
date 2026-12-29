import { describe, expect, it } from 'vitest';
import { frameShot } from '../../../../../shared/viz3d/frameShot';
import type { ShotId } from '../../../utils/shipAFeatureScenario';
import {
  HALF,
  REGIONS,
  blockPos,
  cardBase,
  layoutFor,
  platformBox,
  shotFor,
  stackedCrossing,
  stackedLink,
} from './shipAFeatureLayout';

const wide = layoutFor(880, 661);
const stacked = layoutFor(374, 660);
const TOOLBAR = 44;
const MAIN = 0;
const RATE_LIMIT = 1;
const SEARCH = 2;

describe('ship a feature layout', () => {
  it('stacks the platforms only in a portrait viewer', () => {
    expect(wide.stacked).toBe(false);
    expect(layoutFor(620, 466)).toBe(wide);
    expect(stacked.stacked).toBe(true);
    expect(layoutFor(344, 660)).toBe(stacked);
  });

  it('keeps platforms apart, and in one column when stacked', () => {
    for (const layout of [wide, stacked]) {
      const boxes = REGIONS.map((r) => platformBox(layout, r));
      boxes.forEach(([amin, amax], i) =>
        boxes.slice(i + 1).forEach(([bmin, bmax]) => {
          const besides = amax[0] < bmin[0] || bmax[0] < amin[0];
          const behind = amax[2] < bmin[2] || bmax[2] < amin[2];
          expect(besides || behind).toBe(true);
        })
      );
    }
    const z = (r: (typeof REGIONS)[number]) => stacked.platform[r].z;
    expect([z('you'), z('origin'), z('sam'), z('ci')]).toEqual(
      [z('you'), z('origin'), z('sam'), z('ci')].sort((a, b) => a - b)
    );
  });

  it.each([374, 344])('leaves labels their room in every shot of a %ipx viewer', (width) => {
    for (const id of ['overview', 'you', 'origin', 'bridge', 'ship'] as ShotId[]) {
      const shot = shotFor(stacked, id);
      const pad = { ...shot.pad, right: shot.pad.right + TOOLBAR };
      const dir = shot.isoDir!;
      const { zoom } = frameShot({ ...shot, pad }, dir, width, 660);
      const down = (zoom * dir[1]) / Math.hypot(...dir);
      // A ref card's label is two lines, 36px with its focus border; a commit's is one, 20px.
      expect((stacked.railRowZ[1] - stacked.railRowZ[0]) * down).toBeGreaterThan(36);
      expect((stacked.rowZ[1] - stacked.rowZ[0]) * down).toBeGreaterThan(20);
      // "→ d4e2 HEAD" (112px) beside "origin/feature/search" (126px).
      expect((stacked.railCol[1].x - stacked.railCol[0].x) * zoom).toBeGreaterThan(119);
      // The job's label (124px) beside the checkout's (126px).
      if (id === 'ship')
        expect((stacked.ciCards[1].x - stacked.ciCards[0].x) * zoom).toBeGreaterThan(125);
    }
  });

  it('runs the link to main outside the one to feature/search, both beside the platforms', () => {
    const main = stackedLink(stacked, { region: 'you', slot: 2 }, MAIN);
    const search = stackedLink(stacked, { region: 'you', slot: 3 }, SEARCH);
    const [mainLane, searchLane] = [main[1][0], search[1][0]];
    expect(searchLane).toBeGreaterThan(HALF);
    expect(mainLane).toBeGreaterThan(searchLane);
    expect(main[0][2]).toBeLessThan(search[0][2]);
    expect(main.at(-1)![2]).toBeGreaterThan(search.at(-1)![2]);
  });

  it('ends every link at the card it names', () => {
    for (const [region, slot, remote] of [
      ['you', 2, MAIN],
      ['you', 3, SEARCH],
      ['sam', 2, MAIN],
      ['sam', 3, RATE_LIMIT],
    ] as const) {
      const points = stackedLink(stacked, { region, slot }, remote);
      expect(points[0][2]).toBe(cardBase(stacked, region, slot)[2]);
      expect(points.at(-1)![2]).toBe(cardBase(stacked, 'origin', remote)[2]);
    }
  });

  it('carries a commit from the side of its block to the same side of its copy', () => {
    for (const cell of [
      { col: 1, row: 1 },
      { col: 2, row: 0 },
    ]) {
      const points = stackedCrossing(stacked, 'origin', 'you', cell);
      const [from, to] = [blockPos(stacked, 'origin', cell), blockPos(stacked, 'you', cell)];
      expect([points[0][2], points.at(-1)![2]]).toEqual([from[2], to[2]]);
      // It stays in the gap between the two middle columns.
      const edge = stacked.colX[2] - stacked.block[0] / 2;
      for (const [x] of points) expect(Math.abs(x)).toBeLessThanOrEqual(edge + 1e-9);
    }
  });
});
