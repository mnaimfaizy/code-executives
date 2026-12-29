import { describe, expect, it } from 'vitest';
import { labelPx } from '../../../../../shared/components/viz/storyLayout';
import { SCENARIO_PATHS, type PlaceId } from '../../../utils/theNewsletterAtNoonScenario';
import {
  blockBoxes,
  boxOf,
  cellBoxes,
  coreBoxes,
  filledBlocks,
  linesOf,
  linkPaths,
  textWidth,
  viewOf,
  type Box,
  type Orientation,
  type Point,
} from './theNewsletterAtNoonGeometry';

const BEATS = SCENARIO_PATHS.flatMap((p) => p.beats);
const beat = (id: string) => BEATS.find((b) => b.id === id)!;
const PLACES: PlaceId[] = [
  'visitors',
  'balancer',
  'serverA',
  'serverB',
  'waiting',
  'cache',
  'database',
  'numbers',
];

const overlaps = (a: Box, b: Box) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const holds = (outer: Box, inner: Box) =>
  inner.x >= outer.x &&
  inner.y >= outer.y &&
  inner.x + inner.w <= outer.x + outer.w + 0.01 &&
  inner.y + inner.h <= outer.y + outer.h + 0.01;

/** A point on the way from `a` to `b` lies inside the box. */
const crosses = (a: Point, b: Point, box: Box) =>
  Array.from({ length: 201 }, (_, i) => i / 200).some((t) => {
    const p = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    return p.x > box.x && p.x < box.x + box.w && p.y > box.y && p.y < box.y + box.h;
  });

const asBox = (l: { text: string; x: number; y: number }): Box => ({
  x: l.x,
  y: l.y - 10,
  w: textWidth(l.text),
  h: 13,
});

describe.each<Orientation>(['landscape', 'portrait'])('%s', (o) => {
  const view = viewOf(o);
  const page: Box = { x: 0, y: 0, w: view.width, h: view.height };

  it('has the size and the places of the spec, none on top of another', () => {
    expect([view.width, view.height]).toEqual(o === 'landscape' ? [590, 418] : [410, 418]);
    const boxes = PLACES.map((p) => boxOf(o, p));
    boxes.forEach((box, i) => {
      expect(holds(page, box)).toBe(true);
      for (const other of boxes.slice(i + 1)) expect(overlaps(box, other)).toBe(false);
    });
    expect(cellBoxes(o)[1].w).toBeCloseTo(o === 'landscape' ? 115.6 : 80.4);
  });

  it('keeps every text inside its place, and none on top of another', () => {
    for (const b of BEATS) {
      const lines = linesOf(o, b);
      lines.forEach((line, i) => {
        const where = `${b.id}: ${line.text}`;
        const cells = cellBoxes(o);
        const inside =
          line.place === 'numbers'
            ? cells.some((c) => holds(c, asBox(line)))
            : holds(boxOf(o, line.place), asBox(line));
        expect(inside, where).toBe(true);
        for (const other of lines.slice(i + 1))
          expect(overlaps(asBox(line), asBox(other)), `${where} / ${other.text}`).toBe(false);
      });
    }
  });

  it('keeps cores and blocks inside their places, clear of the texts', () => {
    for (const b of BEATS) {
      const lines = linesOf(o, b);
      const drawn: [PlaceId, Box][] = [
        ...coreBoxes(o, b).map((c): [PlaceId, Box] => ['database', c]),
        ...blockBoxes(o).map((c): [PlaceId, Box] => ['waiting', c]),
      ];
      for (const [place, box] of drawn) {
        expect(holds(boxOf(o, place), box), `${b.id} ${place}`).toBe(true);
        for (const line of lines) expect(overlaps(asBox(line), box), line.text).toBe(false);
      }
    }
  });

  it('runs no used link through another place or a text', () => {
    for (const b of BEATS) {
      const lines = linesOf(o, b);
      const paths = linkPaths(o, b);
      for (const path of paths.filter((p) => p.used)) {
        const [from, to] = path.id.split('>');
        for (const place of PLACES) {
          if (place === from || place === to) continue;
          // The straight link crosses the empty place of the load balancer.
          if (path.id === 'visitors>serverA' && place === 'balancer') continue;
          // The lane is no box: a link crosses it when nobody waits, or cuts its corner.
          const drawn =
            place === 'waiting' ? blockBoxes(o).slice(0, filledBlocks(b)) : [boxOf(o, place)];
          if (place === 'database' && to === 'waiting') continue;
          for (const box of drawn)
            expect(crosses(path.from, path.to, box), `${b.id} ${path.id} ${place}`).toBe(false);
        }
        for (const line of lines)
          expect(crosses(path.from, path.to, asBox(line)), `${b.id}: ${line.text}`).toBe(false);
      }
      const labels = paths.flatMap((p) => (p.label ? [p.label.box] : []));
      labels.forEach((label, i) => {
        expect(holds(page, label)).toBe(true);
        for (const place of PLACES) expect(overlaps(label, boxOf(o, place))).toBe(false);
        for (const other of labels.slice(i + 1)) expect(overlaps(label, other)).toBe(false);
      });
    }
  });
});

it.each<Orientation>(['landscape', 'portrait'])(
  '%s: ends every link at the edge of a place, never beside it',
  (o) => {
    const on = (p: Point, box: Box, y: number) =>
      Math.abs(p.y - y) < 0.01 && p.x > box.x + 5 && p.x < box.x + box.w - 5;
    for (const b of BEATS)
      for (const { id, from, to } of linkPaths(o, b)) {
        const [sender, receiver] = id.split('>') as [PlaceId, PlaceId];
        const target = receiver === 'waiting' && b.waiting === 0 ? 'database' : receiver;
        const [start, end] = [boxOf(o, sender), boxOf(o, target)];
        expect(on(from, start, start.y + start.h), `${b.id} ${id} start`).toBe(true);
        expect(on(to, end, end.y), `${b.id} ${id} end`).toBe(true);
      }
  }
);

describe('links', () => {
  const used = (id: string) =>
    linkPaths('landscape', beat(id))
      .filter((l) => l.used)
      .map((l) => l.id);

  it('goes straight to server A while there is no load balancer', () => {
    expect(used('alarm')).toEqual(['visitors>serverA', 'serverA>waiting'].sort());
    expect(linkPaths('landscape', beat('alarm')).map((l) => l.id)).not.toContain(
      'visitors>balancer'
    );
    expect(linkPaths('landscape', beat('no-change'))).toHaveLength(7);
  });

  it('labels only the links in front of the app servers', () => {
    const labels = linkPaths('landscape', beat('cache-works')).flatMap((l) => l.label?.text ?? []);
    expect(labels.sort()).toEqual(['100 per second', '50 per second', '50 per second']);
  });
});

it('fills one block for every 10 waiting requests', () => {
  expect(filledBlocks(beat('ordinary-morning'))).toBe(0);
  expect(filledBlocks(beat('alarm'))).toBe(20);
  expect(blockBoxes('portrait')).toHaveLength(20);
});

describe('label size', () => {
  /** The drawing is at most 640px wide with its border, so 638px inside. */
  const px = (page: number, o: Orientation) =>
    Math.min(labelPx(page, { view: viewOf(o), inset: 2 }), (12 * 638) / viewOf(o).width);

  it('is at least 10px on a phone and from 1024px up', () => {
    for (const page of [360, 375, 390]) expect(px(page, 'portrait')).toBeGreaterThanOrEqual(10);
    for (const page of [1024, 1280, 1440, 1536, 1920])
      expect(px(page, 'landscape')).toBeGreaterThanOrEqual(12);
  });
});
