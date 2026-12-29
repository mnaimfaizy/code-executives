import { describe, expect, it } from 'vitest';
import { STORY_BEATS } from '../../../utils/theBoxIsEmptyStory';
import {
  BOX_H,
  COLORS,
  LAYOUTS,
  MONO_CHAR,
  TEXT_SIZE,
  drawingOf,
  xAt,
  type DrawnText,
  type Orientation,
} from './theBoxIsEmptyGeometry';

const ORIENTATIONS = Object.keys(LAYOUTS) as Orientation[];

interface Rect {
  what: string;
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** Helvetica's advance widths in 1/1000 em; every other letter here is 556. */
const NARROW: Record<string, number> = {
  ...Object.fromEntries([...'ijl'].map((c) => [c, 222])),
  ...Object.fromEntries([..." ft,:'"].map((c) => [c, 278])),
  r: 333,
  ...Object.fromEntries([...'cskvxyz'].map((c) => [c, 500])),
  w: 722,
  m: 833,
};
/** Measured with 12% to spare, for a wider system font. */
const proseWidth = (text: string) =>
  ([...text].reduce((sum, c) => sum + (NARROW[c] ?? 556), 0) / 1000) * TEXT_SIZE * 1.12;

function rectOf({ key, x, y, anchor, text, code = '' }: DrawnText): Rect {
  const width = proseWidth(text) + code.length * MONO_CHAR;
  const left = anchor === 'start' ? x : anchor === 'end' ? x - width : x - width / 2;
  return { what: key, left, right: left + width, top: y - 9, bottom: y + 3 };
}

const overlap = (a: Rect, b: Rect) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/** Everything a beat draws, by kind. */
function rectsOf(beat: (typeof STORY_BEATS)[number], orientation: Orientation) {
  const d = drawingOf(beat, orientation);
  return {
    texts: d.texts.map(rectOf),
    boxes: d.boxes.map((b): Rect => ({
      what: b.id,
      left: b.x - b.width / 2,
      right: b.x + b.width / 2,
      top: b.y - BOX_H / 2,
      bottom: b.y + BOX_H / 2,
    })),
    marks: [
      ...d.crosses.map((c): Rect => ({
        what: c.id,
        left: c.x - 9,
        right: c.x + 9,
        top: c.y - 9,
        bottom: c.y + 9,
      })),
      ...d.links.map((l): Rect => ({
        what: l.key,
        left: l.x - 0.5,
        right: l.x + 0.5,
        top: l.from,
        bottom: l.to,
      })),
      ...d.searches.map((s): Rect => ({
        what: s.id,
        left: s.from - 4,
        right: s.stoppedAt === undefined ? (s.due ?? s.to) : s.stoppedAt + 1.5,
        top: s.y - (s.stoppedAt === undefined ? 4 : 8),
        bottom: s.y + (s.stoppedAt === undefined ? 4 : 8),
      })),
    ],
  };
}

describe.each(ORIENTATIONS)('the drawing on a %s', (orientation) => {
  const layout = LAYOUTS[orientation];

  it('lets no text or box overlap another, and leaves nothing outside', () => {
    for (const beat of STORY_BEATS) {
      const { texts, boxes, marks } = rectsOf(beat, orientation);
      const solid = [...texts, ...boxes];
      solid.forEach((a, i) => {
        for (const b of solid.slice(i + 1))
          expect(overlap(a, b), `${beat.id}: ${a.what} on ${b.what}`).toBe(false);
        expect(a.left, `${beat.id}: ${a.what}`).toBeGreaterThanOrEqual(0);
        expect(a.right, `${beat.id}: ${a.what}`).toBeLessThanOrEqual(layout.width);
        expect(a.bottom, `${beat.id}: ${a.what}`).toBeLessThanOrEqual(layout.height);
      });
      for (const text of texts)
        for (const mark of marks)
          expect(overlap(text, mark), `${beat.id}: ${text.what} on ${mark.what}`).toBe(false);
    }
  });

  it('keeps the outline of what is in focus inside, and off every text', () => {
    for (const beat of STORY_BEATS) {
      const { texts } = rectsOf(beat, orientation);
      for (const f of drawingOf(beat, orientation).frames) {
        expect(f.x + f.width + 1, f.key).toBeLessThanOrEqual(layout.width);
        // Its stroke is 2 units wide, half of it outside.
        const top = { what: f.key, left: f.x, right: f.x + f.width, top: f.y - 1, bottom: f.y + 1 };
        for (const text of texts)
          expect(overlap(text, top), `${beat.id}: ${text.what} on ${f.key}`).toBe(false);
      }
    }
  });

  it('keeps every box in its place from beat to beat, on its time', () => {
    const places = new Map<string, string>();
    for (const beat of STORY_BEATS) {
      const { boxes } = drawingOf(beat, orientation);
      for (const v of beat.values)
        expect(boxes.find((b) => b.id === v.id)!.x, v.id).toBe(xAt(layout, v.at));
      for (const { id, x, y } of boxes) {
        expect(places.get(id) ?? `${x} ${y}`, id).toBe(`${x} ${y}`);
        places.set(id, `${x} ${y}`);
      }
    }
  });

  it('draws a running search to now and dashes to its due time, and cuts off a stopped one', () => {
    const search = (id: string, which: string) =>
      drawingOf(
        STORY_BEATS.find((b) => b.id === id)!,
        orientation
      ).searches.find((s) => s.id === which)!;
    const x = (at: number) => xAt(layout, at);
    expect(search('rxjs-passes', 'search-rx')).toMatchObject({
      from: x(200),
      to: x(400),
      due: x(500),
      stoppedAt: undefined,
    });
    const cut = search('old-search-stops', 'search-rx');
    expect(cut).toMatchObject({ to: x(400), stoppedAt: x(400) });
    expect(cut.due).toBeUndefined();
    const done = search('answer-arrives', 'search-rxjs');
    expect(done).toMatchObject({ from: x(400), to: x(700) });
    expect([done.due, done.stoppedAt]).toEqual([undefined, undefined]);
  });
});

/** WCAG 2.x contrast ratio between two 6-digit hex colours. */
function contrast(a: string, b: string): number {
  const luminance = (hex: string) =>
    [0.2126, 0.7152, 0.0722].reduce((sum, weight, i) => {
      const c = parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16) / 255;
      return sum + weight * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    }, 0);
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

it('has enough contrast on white and on the band', () => {
  const { value, rx, rxjs, band, ...single } = COLORS;
  for (const role of [value, rx, rxjs])
    expect(contrast(role.text, role.fill)).toBeGreaterThanOrEqual(4.5);
  const lines = [value.text, value.line, rx.line, rxjs.line, ...Object.values(single)];
  for (const color of lines)
    for (const under of ['#ffffff', band])
      expect(contrast(color, under), `${color} on ${under}`).toBeGreaterThanOrEqual(4.5);
});
