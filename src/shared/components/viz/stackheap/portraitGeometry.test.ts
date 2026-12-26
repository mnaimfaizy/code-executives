import { describe, expect, it } from 'vitest';
import { getCopyTrails, getReferences, type HeapObject, type Placed } from '../../../snapshot';
import { labelPx } from '../storyLayout';
import { drawnLines, lineCrossings, titleBoxes } from './heapGeometryForTests';
import { portraitDrawing, portraitPlan } from './portraitGeometry';
import { FRAME_LINE_CHARS, slotLine, type Box } from './stackGeometry';
import type { PlacedSnapshot } from './types';
import { STORY_BEATS as STACK_HEAP } from '../../../../features/javascript/utils/stackHeapStory';
import { STORY_BEATS as RECURSION } from '../../../../features/javascript/utils/callStackRecursionStory';
import { STORY_BEATS as COLLECTION } from '../../../../features/javascript/utils/garbageCollectionStory';
import { STORY_BEATS as GENERATIONAL } from '../../../../features/javascript/utils/generationalCollectionStory';
import { STORY_BEATS as LEAKS } from '../../../../features/javascript/utils/memoryLeaksListenerStory';

type Beat = PlacedSnapshot & { id: string };

const STORIES: [string, readonly Beat[]][] = [
  ['stack and heap', STACK_HEAP],
  ['call stack recursion', RECURSION],
  ['garbage collection', COLLECTION],
  ['generational collection', GENERATIONAL],
  ['memory leaks', LEAKS],
];

const contains = (outer: Box, inner: Box) =>
  inner.x >= outer.x &&
  inner.y >= outer.y &&
  inner.x + inner.w <= outer.x + outer.w &&
  inner.y + inner.h <= outer.y + outer.h;

const overlap = (a: Box, b: Box) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** Length of an arrowhead: the marker is 7 stroke widths of 1.6, its tip at 9 of its 10 units. */
const HEAD_LENGTH = 0.9 * 7 * 1.6;

describe.each(STORIES)('the portrait drawing of the %s story', (_, beats) => {
  const plan = portraitPlan(beats);
  const drawings = beats.map((beat) => ({ beat, at: portraitDrawing(beat, plan) }));

  it('keeps one size, and draws 12-unit labels at 10px on a 390px page and 9px on a 360px one', () => {
    for (const { beat, at } of drawings) {
      expect([at.width, at.height], beat.id).toEqual([plan.width, plan.height]);
    }
    const box = { view: plan, inset: 2 };
    expect(labelPx(390, box)).toBeGreaterThanOrEqual(10);
    expect(labelPx(360, box)).toBeGreaterThanOrEqual(9);
  });

  it('puts the stack above the heap, and every entity inside its region', () => {
    const { stack, heap, width, height } = plan;
    expect(stack.y + stack.h).toBeLessThan(heap.y);
    for (const region of [stack, heap]) {
      expect(contains({ x: 0, y: 0, w: width, h: height }, region)).toBe(true);
    }
    for (const { beat, at } of drawings) {
      expect([at.frames.size, at.objects.size]).toEqual([beat.frames.length, beat.objects.length]);
      for (const [id, box] of at.frames)
        expect(contains(stack, box), `${beat.id} ${id}`).toBe(true);
      for (const [id, box] of at.objects)
        expect(contains(heap, box), `${beat.id} ${id}`).toBe(true);
      for (const [id, band] of at.spaces)
        expect(contains(heap, band), `${beat.id} ${id}`).toBe(true);
    }
  });

  it('overlaps no two entities, and no entity with a title', () => {
    for (const { beat, at } of drawings) {
      const boxes = [...at.frames, ...at.objects, ...titleBoxes(beat, at)];
      boxes.forEach(([a, boxA], i) => {
        for (const [b, boxB] of boxes.slice(i + 1)) {
          expect(overlap(boxA, boxB), `${beat.id}: ${a} and ${b}`).toBe(false);
        }
      });
    }
  });

  it('never moves an object', () => {
    const seen = new Map<string, Box>();
    for (const { beat, at } of drawings) {
      for (const [id, { x, y }] of at.objects) {
        const before = seen.get(id);
        if (before) expect({ x, y }, `${beat.id} ${id}`).toEqual({ x: before.x, y: before.y });
        else seen.set(id, at.objects.get(id)!);
      }
    }
  });

  it('draws every arrow inside the drawing, through no entity and no title', () => {
    for (const { beat, at } of drawings) {
      const lines = drawnLines(beat, at);
      expect(lines, beat.id).toHaveLength(getReferences(beat).length + getCopyTrails(beat).length);
      expect(lineCrossings(beat, at), beat.id).toEqual([]);
      for (const { id, points } of lines) {
        for (const [x, y] of points) {
          expect(x > 4 && x < at.width - 4 && y > 4 && y < at.height - 4, `${beat.id} ${id}`).toBe(
            true
          );
        }
      }
    }
  });

  it('keeps each arrowhead on a straight run, clear of every other arrow', () => {
    for (const { beat, at } of drawings) {
      const lines = drawnLines(beat, at);
      for (const line of lines) {
        const tip = line.points[line.points.length - 1];
        const nearTip = line.points.filter(
          ([x, y]) => Math.hypot(x - tip[0], y - tip[1]) <= HEAD_LENGTH
        );
        // A return arc curves into its target; everything else ends straight
        const straight = nearTip.every(
          ([x, y]) => Math.abs(x - tip[0]) < 3.5 || Math.abs(y - tip[1]) < 0.01
        );
        expect(straight, `${beat.id} ${line.id} ends straight`).toBe(true);
        for (const other of lines) {
          if (other === line) continue;
          const nearest = Math.min(
            ...nearTip.flatMap(([x, y]) =>
              other.points.map(([ox, oy]) => Math.hypot(x - ox, y - oy))
            )
          );
          expect(nearest, `${beat.id}: ${other.id} at the head of ${line.id}`).toBeGreaterThan(3);
        }
      }
    }
  });

  it('never runs two arrows along each other closer than 6 units', () => {
    for (const { beat, at } of drawings) {
      const lines = drawnLines(beat, at);
      lines.forEach((a, i) => {
        for (const b of lines.slice(i + 1)) {
          // A clean crossing brings few points of `a` near `b`; a shared run brings many units
          const near = a.points.filter(([x, y]) =>
            b.points.some(([ox, oy]) => Math.hypot(x - ox, y - oy) < 5)
          );
          const extent = Math.max(
            0,
            ...near.flatMap(([x, y]) => near.map(([ox, oy]) => Math.hypot(x - ox, y - oy)))
          );
          expect(extent, `${beat.id}: ${a.id} and ${b.id}`).toBeLessThan(20);
        }
      });
    }
  });

  it('has room for the text of every frame, though its frames are narrower than in landscape', () => {
    for (const { beat, at } of drawings) {
      for (const frame of beat.frames) {
        const { w } = at.frames.get(frame.id)!;
        for (const slot of frame.slots) {
          const text = slotLine('frame', slot);
          expect(text.length).toBeLessThanOrEqual(FRAME_LINE_CHARS);
          expect(12 + text.length * 7.23, `${beat.id} ${text}`).toBeLessThan(w);
        }
        expect(10 + frame.name.length * 7.9, `${beat.id} ${frame.name}`).toBeLessThan(w);
      }
    }
  });
});

describe('portraitPlan', () => {
  const at = (id: string, col: number, row: number): Placed<HeapObject> => ({
    id,
    label: id,
    kind: 'object',
    slots: [],
    state: 'live',
    cell: { col, row },
  });
  const planOf = (objects: Placed<HeapObject>[]) => portraitPlan([{ frames: [], objects }]);

  it('keeps the cells of a heap of two columns', () => {
    const { place, lineY } = planOf([at('a', 1, 2)]);
    expect(place({ col: 1, row: 2 })).toEqual({ col: 1, row: 2 });
    expect(lineY).toHaveLength(3);
  });

  it('turns the 3×2 floor of the memory leaks story into two columns and three lines', () => {
    const { place, lineY } = portraitPlan(LEAKS);
    expect(lineY).toHaveLength(3);
    expect(place({ col: 2, row: 1 })).toEqual({ col: 1, row: 2 });
  });

  it('wraps the rows of a floor that is wide and high', () => {
    const { place, lineY } = planOf([at('a', 2, 0), at('b', 0, 1), at('c', 1, 2)]);
    expect(place({ col: 2, row: 0 })).toEqual({ col: 0, row: 1 });
    expect(place({ col: 0, row: 1 })).toEqual({ col: 0, row: 2 });
    expect(lineY).toHaveLength(4);
  });

  it('keeps each space one band, tall enough for all its beats and one line when that will do', () => {
    const plan = portraitPlan(GENERATIONAL);
    const [a, b, old] = [0, 1, 2].map((row) => plan.bands.get(row)!);
    expect(plan.lineY).toHaveLength(5);
    expect(a.h).toBe(b.h);
    expect(old.h).toBeLessThan(a.h);
    expect(a.y + a.h).toBeLessThan(b.y);
    expect(b.y + b.h).toBeLessThan(old.y);
    for (const beat of GENERATIONAL) {
      const drawing = portraitDrawing(beat, plan);
      for (const space of beat.spaces) {
        for (const o of beat.objects.filter((o) => o.cell.row === space.row)) {
          expect(contains(drawing.spaces.get(space.id)!, drawing.objects.get(o.id)!)).toBe(true);
        }
      }
    }
  });

  it('is only as high as the story needs: the recursion story has an empty, one-line heap', () => {
    expect(portraitPlan(RECURSION).lineY).toHaveLength(1);
  });

  it('gives an arrow one lane for the whole story', () => {
    const plan = portraitPlan(LEAKS);
    const paths = new Map<string, Set<string | null>>();
    for (const beat of LEAKS) {
      const drawing = portraitDrawing(beat, plan);
      for (const ref of getReferences(beat).filter((r) => r.fromKind === 'object')) {
        const key = `${ref.id}>${ref.to}`;
        paths.set(key, (paths.get(key) ?? new Set()).add(drawing.refPath(ref)));
      }
    }
    for (const [key, drawn] of paths) expect(drawn.size, key).toBe(1);
  });
});
