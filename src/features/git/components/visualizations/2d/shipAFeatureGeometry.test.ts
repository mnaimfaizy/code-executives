import { describe, expect, it } from 'vitest';
import {
  PORTRAIT,
  blockEdge,
  parentArrows,
  portraitCrossingRoute,
  portraitLinkRoute,
  type Box,
  type Point,
} from './shipAFeatureGeometry';
import {
  GRAPH_REGIONS,
  SCENARIO_PATHS,
  getTrackingLinks,
  type CastId,
  type ScenarioBeat,
} from '../../../utils/shipAFeatureScenario';

const BEATS = SCENARIO_PATHS.flatMap((path) =>
  path.beats.map((beat) => [`${path.id}: ${beat.id}`, beat] as const)
);

const inside = (inner: Box, outer: Box) =>
  inner.x >= outer.x &&
  inner.y >= outer.y &&
  inner.x + inner.w <= outer.x + outer.w &&
  inner.y + inner.h <= outer.y + outer.h;

const overlap = (a: Box, b: Box) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** The box a line covers: a horizontal or vertical run between two points. */
const run = (a: Point, b: Point): Box => ({
  x: Math.min(a.x, b.x),
  y: Math.min(a.y, b.y),
  w: Math.abs(a.x - b.x),
  h: Math.abs(a.y - b.y),
});

interface Item {
  id: string;
  region: CastId;
  box: Box;
}

const commitItems = (beat: ScenarioBeat): Item[] =>
  GRAPH_REGIONS.flatMap((region) =>
    beat.regions[region].commits.map((c) => {
      const p = PORTRAIT.nodeCenter(region, c.cell);
      const { w, h } = PORTRAIT.node;
      return { id: c.id, region, box: { x: p.x - w / 2, y: p.y - h / 2, w, h } };
    })
  );

const cardItems = (beat: ScenarioBeat): Item[] => [
  ...GRAPH_REGIONS.flatMap((region) =>
    beat.regions[region].refs.map((r) => ({
      id: r.id,
      region,
      box: PORTRAIT.refBox(region, r.slot),
    }))
  ),
  ...(beat.regions.origin.pr
    ? [{ id: 'origin.pr-7', region: 'origin' as const, box: PORTRAIT.pr }]
    : []),
  { id: 'ci.job', region: 'ci', box: PORTRAIT.job },
  { id: 'ci.checkout', region: 'ci', box: PORTRAIT.checkout },
];

const VIEW: Box = { x: 0, y: 0, w: PORTRAIT.view.width, h: PORTRAIT.view.height };

describe('Ship a Feature portrait geometry', () => {
  it('covers every path of the scenario', () => {
    expect(SCENARIO_PATHS).toHaveLength(3);
    expect(BEATS).toHaveLength(18);
  });

  it('stacks the regions inside the view box without overlap', () => {
    const boxes = PORTRAIT.regionOrder.map((id) => PORTRAIT.region[id]);
    expect(boxes).toHaveLength(4);
    boxes.forEach((box, i) => {
      expect(inside(box, VIEW)).toBe(true);
      if (i > 0) expect(box.y).toBeGreaterThan(boxes[i - 1].y + boxes[i - 1].h);
    });
  });

  describe.each(BEATS)('%s', (_, beat) => {
    const commits = commitItems(beat);
    const cards = cardItems(beat);
    const links = getTrackingLinks(beat).map((link) => ({
      link,
      route: portraitLinkRoute(beat, link)!,
    }));

    it('keeps every commit and card inside its region, below the name tag', () => {
      for (const { id, region, box } of [...commits, ...cards]) {
        const r = PORTRAIT.region[region];
        const body = { ...r, y: r.y + 36, h: r.h - 36 };
        expect(inside(box, body), id).toBe(true);
      }
    });

    it('overlaps no two commits or cards', () => {
      const items = [...commits, ...cards];
      const clashes = items.flatMap((a, i) =>
        items.slice(i + 1).flatMap((b) => (overlap(a.box, b.box) ? [`${a.id} / ${b.id}`] : []))
      );
      expect(clashes).toEqual([]);
    });

    it('starts and ends every link at its cards, in a lane between the rails and the edge', () => {
      for (const { link, route } of links) {
        const { start, lane, end } = route;
        const clone = PORTRAIT.region[link.local.startsWith('you.') ? 'you' : 'sam'];
        expect(inside({ ...start, w: 0, h: 0 }, clone), link.id).toBe(true);
        expect(inside({ ...end, w: 0, h: 0 }, PORTRAIT.region.origin), link.id).toBe(true);
        expect(lane, link.id).toBeLessThan(clone.x + clone.w);
        for (const { id, box } of cards) {
          if (id.startsWith('ci.')) continue;
          const vertical = run({ x: lane, y: start.y }, { x: lane, y: end.y });
          expect(overlap(vertical, box), `${link.id} / ${id}`).toBe(false);
          expect(lane, `${link.id} / ${id}`).toBeGreaterThan(box.x + box.w);
        }
      }
    });

    it('arrives at origin’s card from the right, so the arrowhead points at it', () => {
      for (const { link, route } of links) {
        const { d } = PORTRAIT.linkPath(beat, link)!;
        const [, cornerX, run] = d.match(/Q \S+ \S+ (\S+) \S+(?: H (\S+))?$/)!;
        expect(Number(run ?? cornerX), link.id).toBe(route.end.x);
        // A last run always goes left; it is left out rather than zero-length.
        if (run) expect(Number(cornerX), link.id).toBeGreaterThan(Number(run));
      }
    });

    it('keeps links from different refs off the same stretch of a lane', () => {
      links.forEach((a, i) =>
        links.slice(i + 1).forEach((b) => {
          const span = ({ route }: typeof a) => [
            Math.min(route.start.y, route.end.y),
            Math.max(route.start.y, route.end.y),
          ];
          const [aTop, aBottom] = span(a);
          const [bTop, bBottom] = span(b);
          const apart = aBottom < bTop || bBottom < aTop;
          const names = `${a.link.id} / ${b.link.id}`;
          if (!apart) expect(Math.abs(a.route.lane - b.route.lane), names).toBeGreaterThan(5);
          // Two links into one card land on different heights.
          expect(Math.abs(a.route.end.y - b.route.end.y), names).toBeGreaterThan(5);
        })
      );
    });

    it('runs crossings through the gaps between commits, clear of the cards', () => {
      const lanes = beat.crossings.map((c) => {
        const { cell } = beat.regions[c.to].commits.find((x) => x.sha === c.sha)!;
        const { start, lane, end } = portraitCrossingRoute(c.from, c.to, cell);
        const track = run({ x: lane, y: start.y }, { x: lane, y: end.y });
        // 2 units either side: the line's own width and some air.
        const wide = { ...track, x: track.x - 2, w: 4 };
        for (const { id, box } of [...commits, ...cards]) {
          expect(overlap(wide, box), `${c.id} / ${id}`).toBe(false);
        }
        expect(start.x).toBeLessThan(lane);
        expect(end.x).toBeLessThan(lane);
        return lane;
      });
      expect(new Set(lanes).size).toBe(lanes.length);
    });

    it('draws a parent arrow for every parent in the region', () => {
      const parents = GRAPH_REGIONS.flatMap((r) =>
        beat.regions[r].commits.flatMap((c) => c.parents)
      );
      expect(parentArrows(beat, PORTRAIT)).toHaveLength(parents.length);
    });
  });
});

describe('blockEdge', () => {
  it('leaves a block through the side that faces the target', () => {
    const node = { w: 40, h: 20 };
    expect(blockEdge({ x: 0, y: 0 }, { x: 100, y: 0 }, node)).toEqual({ x: 20, y: 0 });
    expect(blockEdge({ x: 0, y: 0 }, { x: 0, y: -100 }, node, 3)).toEqual({ x: 0, y: -13 });
  });
});
