import { describe, expect, it } from 'vitest';
import { stackBoxes, type Box } from '../../../../../shared/components/viz/stackheap/stackGeometry';
import { LOOP_PHASES, STORY_BEATS } from '../../../utils/theTimerIsAlreadyDueStory';
import { MARKER_H, MARKER_W, loopDrawing } from './theTimerIsAlreadyDueGeometry';

const inside = (inner: Box, outer: Box) =>
  inner.x >= outer.x &&
  inner.y >= outer.y &&
  inner.x + inner.w <= outer.x + outer.w &&
  inner.y + inner.h <= outer.y + outer.h;
const apart = (a: Box, b: Box) =>
  a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
/** The tag on a card's top edge reaches this far above and below it. */
const TAG_HALF = 8;

describe.each([
  ['landscape', 590, 336],
  ['portrait', 410, 410],
] as const)('the %s drawing', (orientation, width, height) => {
  const at = loopDrawing(orientation);
  const regions = Object.values(at.regions);

  it('has the approved size and keeps its regions apart inside it', () => {
    expect([at.width, at.height]).toEqual([width, height]);
    regions.forEach((region, i) => {
      expect(inside(region, { x: 0, y: 0, w: width, h: height })).toBe(true);
      for (const other of regions.slice(i + 1)) expect(apart(region, other)).toBe(true);
    });
  });

  it('keeps every frame and card inside its region, under the note', () => {
    const { stack, microtasks, pool, loop } = at.regions;
    for (const b of STORY_BEATS)
      for (const box of stackBoxes(b.frames, at.stackFloor, stack.w, stack.x).values()) {
        expect(inside(box, stack), b.id).toBe(true);
        expect(box.y - TAG_HALF, b.id).toBeGreaterThan(stack.noteY + 3);
      }
    expect(inside(at.cards.microtasks, microtasks)).toBe(true);
    expect(at.cards.microtasks.y).toBeGreaterThan(microtasks.noteY + 3);
    expect(inside(at.cards.pool, pool)).toBe(true);
    expect(at.cards.pool.y - TAG_HALF).toBeGreaterThanOrEqual(pool.y);
    for (const phase of LOOP_PHASES) expect(inside(at.columns[phase].box, loop)).toBe(true);
  });

  it('stands name, note, marker and card one under the other in every column', () => {
    const boxes = LOOP_PHASES.map((phase) => at.columns[phase]);
    for (const { box, nameY, noteY, marker, card } of boxes) {
      expect(nameY).toBeLessThan(noteY - 12);
      expect(marker.y).toBeGreaterThan(noteY + 3);
      expect(marker.y + MARKER_H).toBeLessThanOrEqual(card.y - TAG_HALF);
      expect(inside({ ...marker, w: MARKER_W, h: MARKER_H }, box)).toBe(true);
      expect(inside(card, box)).toBe(true);
    }
    expect(apart(boxes[0].box, boxes[1].box) && apart(boxes[1].box, boxes[2].box)).toBe(true);
    for (const { x1, x2 } of at.arrows) expect(x2 - x1).toBeGreaterThan(9);
    for (const { y } of at.smallNames) {
      expect(y).toBeGreaterThan(at.state.y + 12);
      expect(y).toBeLessThan(boxes[0].box.y);
    }
  });
});
