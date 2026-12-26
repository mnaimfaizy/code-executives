import { describe, expect, it } from 'vitest';
import {
  STORY_BEATS,
  getRef,
  getReferences,
  type StoryBeat,
} from '../../../utils/branchPointersStory';
import {
  NODE_R,
  PORTRAIT_GRAPH,
  PORTRAIT_REFLOG,
  PORTRAIT_REFS,
  PORTRAIT_VIEW,
  portraitArrowPath,
  portraitNode,
  portraitRefBox,
  shortAction,
  type Box,
  type Point,
} from './branchPointersGeometry';

/** Advance of an 11-unit monospace character, a little over Menlo's. */
const CHAR = 6.7;

/** Points along a path made of absolute M, L, H, V, Q and C commands. */
function sample(d: string): Point[] {
  const points: Point[] = [];
  let at: Point = { x: 0, y: 0 };
  for (const [, command, args] of d.matchAll(/([A-Z])([^A-Z]*)/g)) {
    const n = (args.match(/-?[\d.]+/g) ?? []).map(Number);
    const curve: Point[] = [at];
    if (command === 'H') curve.push({ x: n[0], y: at.y });
    else if (command === 'V') curve.push({ x: at.x, y: n[0] });
    else if ('MLQC'.includes(command))
      for (let i = 0; i < n.length; i += 2) curve.push({ x: n[i], y: n[i + 1] });
    else throw new Error(`Unexpected command ${command}`);
    const end = curve[curve.length - 1];
    if (command === 'M') points.push(end);
    else
      for (let step = 1; step <= 100; step++) {
        // De Casteljau: works for a line, a quadratic and a cubic alike.
        const t = step / 100;
        let level = curve;
        while (level.length > 1)
          level = level.slice(1).map((p, i) => ({
            x: level[i].x + (p.x - level[i].x) * t,
            y: level[i].y + (p.y - level[i].y) * t,
          }));
        points.push(level[0]);
      }
    at = end;
  }
  return points;
}

interface Shape {
  id: string;
  box: Box;
  /** Whether a point is on the shape, with a little air around it. */
  hit: (p: Point) => boolean;
}

const AIR = 2;

/** Ref cards and commit nodes. A collected commit is invisible, but keeps its place. */
function shapes(beat: StoryBeat): Shape[] {
  return [
    ...beat.refs.map((r) => {
      const b = portraitRefBox(r);
      return {
        id: r.id,
        box: b,
        hit: (p: Point) =>
          p.x > b.x - AIR && p.x < b.x + b.w + AIR && p.y > b.y - AIR && p.y < b.y + b.h + AIR,
      };
    }),
    ...beat.commits.map((c) => {
      const n = portraitNode(c);
      return {
        id: c.id,
        box: { x: n.x - NODE_R, y: n.y - NODE_R, w: 2 * NODE_R, h: 2 * NODE_R },
        hit: (p: Point) => Math.hypot(p.x - n.x, p.y - n.y) < NODE_R + AIR,
      };
    }),
  ];
}

const inside = (inner: Box, outer: Box) =>
  inner.x >= outer.x &&
  inner.y >= outer.y &&
  inner.x + inner.w <= outer.x + outer.w &&
  inner.y + inner.h <= outer.y + outer.h;

const overlap = (a: Box, b: Box) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

const VIEW: Box = { x: 0, y: 0, w: PORTRAIT_VIEW.width, h: PORTRAIT_VIEW.height };

describe.each(STORY_BEATS.map((beat) => [beat.id, beat] as const))(
  'portrait Branch Pointers: %s',
  (_, beat) => {
    it('keeps every card, node and arrow in the view, each in its region', () => {
      expect(inside(PORTRAIT_REFS, VIEW)).toBe(true);
      expect(inside(PORTRAIT_GRAPH, VIEW)).toBe(true);
      const refIds = beat.refs.map((r) => r.id as string);
      for (const { id, box } of shapes(beat)) {
        const region =
          id === 'head-reflog' ? VIEW : refIds.includes(id) ? PORTRAIT_REFS : PORTRAIT_GRAPH;
        expect(inside(box, region), id).toBe(true);
      }
      for (const ref of getReferences(beat))
        for (const p of sample(portraitArrowPath(beat, ref)!))
          expect(inside({ ...p, w: 0, h: 0 }, VIEW), ref.id).toBe(true);
    });

    it('overlaps no two cards or nodes', () => {
      const all = shapes(beat);
      all.forEach((a, i) =>
        all.slice(i + 1).forEach((b) => {
          expect(overlap(a.box, b.box), `${a.id} and ${b.id}`).toBe(false);
        })
      );
    });

    it('takes each arrow from its owner to its target, past every other card and node', () => {
      const all = shapes(beat);
      for (const ref of getReferences(beat)) {
        const points = sample(portraitArrowPath(beat, ref)!);
        const start = points[0];
        const end = points[points.length - 1];
        expect(all.find((s) => s.id === ref.fromOwner)!.hit(start), `${ref.id} start`).toBe(true);
        // The tip stops up to 3 units short of the target's edge.
        const { box } = all.find((s) => s.id === ref.to)!;
        const reach = { x: box.x - 4, y: box.y - 4, w: box.w + 8, h: box.h + 8 };
        expect(inside({ ...end, w: 0, h: 0 }, reach), `${ref.id} end`).toBe(true);

        for (const other of all) {
          if (other.id === ref.fromOwner || other.id === ref.to) continue;
          expect(points.some(other.hit), `${ref.id} crosses ${other.id}`).toBe(false);
        }
      }
    });

    it('fits the reflog’s rows in its card', () => {
      const reflog = getRef(beat, 'head-reflog')!;
      const card = portraitRefBox(reflog);
      const { top, line, indexX, commitX, actionX, maxAction } = PORTRAIT_REFLOG;
      expect(top + reflog.entries.length * line).toBeLessThanOrEqual(card.h);
      reflog.entries.forEach((entry, i) => {
        expect(indexX + `HEAD@{${i}}`.length * CHAR).toBeLessThan(commitX);
        expect(commitX + entry.commit.length * CHAR).toBeLessThan(actionX);
        const width = shortAction(entry.action, maxAction).length * CHAR;
        expect(actionX + width, entry.action).toBeLessThan(card.w - 8);
      });
    });
  }
);

describe('shortAction', () => {
  it('shortens a checkout, and an action longer than the limit', () => {
    expect(shortAction('checkout: moving from main to b2c4', 24)).toBe('checkout: main → b2c4');
    expect(shortAction('commit: hotfix', 24)).toBe('commit: hotfix');
    expect(shortAction('merge feature: Merge made by the ort strategy.', 36)).toBe('merge feature');
  });
});
