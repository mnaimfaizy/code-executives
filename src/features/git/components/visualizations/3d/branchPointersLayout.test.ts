import { describe, expect, it } from 'vitest';
import { commitPos } from '../../../../../shared/viz3d/commitgraph/layout';
import { VIEW_DIRECTIONS, frameShot } from '../../../../../shared/viz3d/frameShot';
import type { ShotId } from '../../../utils/branchPointersStory';
import { layoutFor } from './branchPointersLayout';

const TOOLBAR = 44;
/** Pixels between two world points in a shot, across and down the screen. */
function pixelsApart(
  [ax, ay, az]: number[],
  [bx, by, bz]: number[],
  id: ShotId,
  [width, height]: [number, number]
) {
  const shot = layoutFor(width).shots[id];
  const pad = { ...shot.pad, right: shot.pad.right + TOOLBAR };
  const [dx, dy, dz] = shot.isoDir ?? VIEW_DIRECTIONS.iso;
  const { zoom } = frameShot({ ...shot, pad }, [dx, dy, dz], width, height);
  const flat = Math.hypot(dx, dz);
  const all = Math.hypot(flat, dy);
  const [x, y, z] = [bx - ax, by - ay, bz - az];
  return {
    across: (zoom * (x * dz - z * dx)) / flat,
    down: zoom * (((x * dx + z * dz) * dy) / (flat * all) - (y * flat) / all),
  };
}

describe('branch pointers layout', () => {
  it('gives a phone its own layout and keeps the wide one from 640px', () => {
    expect(layoutFor(374).compact).toBe(true);
    expect(layoutFor(639)).toBe(layoutFor(320));
    expect(layoutFor(640).compact).toBe(false);
    expect(layoutFor(640)).toBe(layoutFor(1200));
  });

  it.each([
    [390, [374, 420]],
    [360, [344, 420]],
  ] as [number, [number, number]][])(
    'keeps labels apart on a %ipx phone in the shots that show everything',
    (_, viewer) => {
      const { grid, cards } = layoutFor(viewer[0]);
      const base = ({ x, z }: { x: number; z: number }) => [x, 0, z];
      for (const id of ['overview', 'bridge'] as const) {
        // HEAD's label (46px tall) ends above the branches' labels.
        const head = pixelsApart(base(cards.HEAD), base(cards.main), id, viewer);
        expect(head.down).toBeGreaterThan(50);
        // "main" and "feature" are 62px and 70px wide.
        const branches = pixelsApart(base(cards.main), base(cards.feature), id, viewer);
        expect(branches.across).toBeGreaterThan(70);
        // "b2c4 add login" (66px) next to "c3d8 hotfix" (48px).
        const b2c4 = commitPos(grid, { col: 1, row: 1 });
        const c3d8 = commitPos(grid, { col: 2, row: 1 });
        expect(pixelsApart(b2c4, c3d8, id, viewer).across).toBeGreaterThan(60);
        // A row holds a block and the two-line label (38px) in front of it.
        const f6b1 = commitPos(grid, { col: 2, row: 0 });
        expect(pixelsApart(f6b1, c3d8, id, viewer).down).toBeGreaterThan(55);
      }
    }
  );

  it.each([374, 800])('stands every card on the shelf and every commit on the floor: %ipx', (w) => {
    const { grid, cards, shelf, floor } = layoutFor(w);
    for (const card of Object.values(cards)) {
      expect(card.x - card.w / 2).toBeGreaterThan(shelf[0][0]);
      expect(card.x + card.w / 2).toBeLessThan(shelf[1][0]);
      expect(card.z).toBeGreaterThan(shelf[0][2]);
      expect(card.z).toBeLessThan(shelf[1][2]);
    }
    for (const z of grid.rowZ) expect(z).toBeGreaterThan(floor[0][2]);
    for (const z of grid.rowZ) expect(z).toBeLessThan(floor[1][2]);
    expect(shelf[1][2]).toBeLessThan(floor[0][2]);
  });
});
