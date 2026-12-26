/**
 * Test support: follows the reference arrows of a 2D stack-and-heap drawing and reports every
 * arrow that passes through a frame or heap object. jsdom cannot measure an SVG path, so the
 * few commands `refPath` writes (M, L, Q, C) are sampled here.
 */

import { getCopyTrails, getReferences } from '../../../snapshot';
import { layout2D, refPath, type StackHeapDrawing, type StackHeapLayout2D } from './heapGeometry';
import type { Box } from './stackGeometry';
import type { PlacedSnapshot } from './types';
import type { HeapGrid } from '../../../snapshot';

type Point = [number, number];

const SAMPLES = 24;

/** Points along a path made of M, L, Q and C commands with absolute coordinates. */
export function samplePath(d: string): Point[] {
  const tokens = d.match(/[MLQC]|-?\d+(?:\.\d+)?(?:e-?\d+)?/g) ?? [];
  const points: Point[] = [];
  let at: Point = [0, 0];
  let i = 0;
  const read = (): Point => {
    const point: Point = [Number(tokens[i]), Number(tokens[i + 1])];
    i += 2;
    return point;
  };
  while (i < tokens.length) {
    const command = tokens[i++];
    if (command === 'M') {
      at = read();
      points.push(at);
    } else if (command === 'L') {
      const to = read();
      for (let s = 1; s <= SAMPLES; s++) {
        const t = s / SAMPLES;
        points.push([at[0] + (to[0] - at[0]) * t, at[1] + (to[1] - at[1]) * t]);
      }
      at = to;
    } else if (command === 'Q') {
      const c = read();
      const to = read();
      for (let s = 1; s <= SAMPLES; s++) {
        const t = s / SAMPLES;
        const u = 1 - t;
        points.push([
          u * u * at[0] + 2 * u * t * c[0] + t * t * to[0],
          u * u * at[1] + 2 * u * t * c[1] + t * t * to[1],
        ]);
      }
      at = to;
    } else if (command === 'C') {
      const c1 = read();
      const c2 = read();
      const to = read();
      for (let s = 1; s <= SAMPLES * 4; s++) {
        const t = s / (SAMPLES * 4);
        const u = 1 - t;
        points.push([
          u * u * u * at[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * to[0],
          u * u * u * at[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * to[1],
        ]);
      }
      at = to;
    } else {
      throw new Error(`samplePath: unexpected token ${command} in ${d}`);
    }
  }
  return points;
}

/** True when `point` is inside `box`, more than `inset` units from its edges. */
const inside = ([x, y]: Point, box: Box, inset: number) =>
  x > box.x + inset && x < box.x + box.w - inset && y > box.y + inset && y < box.y + box.h - inset;

export interface Crossing {
  /** The reference whose arrow goes through an entity. */
  ref: string;
  /** The entity it goes through. */
  through: string;
}

export interface ArrowCheck {
  layout: StackHeapLayout2D;
  /** How many references got an arrow. */
  arrows: number;
  /** Arrows that pass through a frame or object, their own ends included. */
  crossings: Crossing[];
}

/**
 * Checks every arrow of a drawing. An arrow starts and ends on the edge of an entity, so it
 * may touch its own two ends; a self reference loops off its owner's edge. Anything more than
 * 2 units inside any entity is a crossing.
 */
export function checkArrows(snapshot: PlacedSnapshot, grid?: HeapGrid): ArrowCheck {
  const layout = layout2D(snapshot, grid);
  const boxes = [...layout.frames, ...layout.objects];
  const crossings: Crossing[] = [];
  let arrows = 0;
  for (const ref of getReferences(snapshot)) {
    const d = refPath(ref, snapshot, layout);
    if (!d) continue;
    arrows += 1;
    const points = samplePath(d);
    for (const [id, box] of boxes) {
      if (points.some((point) => inside(point, box, 2)))
        crossings.push({ ref: ref.id, through: id });
    }
  }
  return { layout, arrows, crossings };
}

/** Generous: 12px bold capitals with letter spacing take less than this each. */
const TITLE_CHAR_W = 9;

/** The box each title and space header takes up, by its text. */
export function titleBoxes(snapshot: PlacedSnapshot, drawing: StackHeapDrawing): Map<string, Box> {
  const at = (text: string, x: number, y: number): [string, Box] => [
    text,
    { x, y: y - 10, w: text.length * TITLE_CHAR_W, h: 13 },
  ];
  const boxes = [
    at('CALL STACK', drawing.stack.labelX, drawing.stack.labelY),
    at('HEAP', drawing.heap.labelX, drawing.heap.labelY),
  ];
  for (const space of snapshot.spaces ?? []) {
    const { labelX, labelY, tagX } = drawing.spaces.get(space.id)!;
    boxes.push(at(space.label, labelX, labelY));
    // The longest tags a header can show, whichever this beat has
    const tags = 'FROM-SPACE · FREE';
    const [, box] = at(tags, tagX - tags.length * TITLE_CHAR_W, labelY);
    boxes.push([`${space.label} tags`, box]);
  }
  return new Map(boxes);
}

export interface DrawnLine {
  id: string;
  points: Point[];
}

/** Every arrow and copy trail of a drawing, sampled. */
export function drawnLines(snapshot: PlacedSnapshot, drawing: StackHeapDrawing): DrawnLine[] {
  const arrows = getReferences(snapshot).flatMap((ref) => {
    const d = drawing.refPath(ref);
    return d ? [{ id: ref.id, points: samplePath(d) }] : [];
  });
  const trails = getCopyTrails(snapshot).map((trail) => ({
    id: trail.id,
    points: samplePath(
      drawing.trailPath(drawing.objects.get(trail.from)!, drawing.objects.get(trail.to)!)
    ),
  }));
  return [...arrows, ...trails];
}

/** Every arrow or trail that passes through a frame, an object or a title. */
export function lineCrossings(snapshot: PlacedSnapshot, drawing: StackHeapDrawing): Crossing[] {
  const entities = [...drawing.frames, ...drawing.objects];
  const titles = [...titleBoxes(snapshot, drawing)];
  return drawnLines(snapshot, drawing).flatMap(({ id, points }) =>
    [
      ...entities.filter(([, box]) => points.some((point) => inside(point, box, 0.5))),
      ...titles.filter(([, box]) => points.some((point) => inside(point, box, -2))),
    ].map(([through]) => ({ ref: id, through }))
  );
}
