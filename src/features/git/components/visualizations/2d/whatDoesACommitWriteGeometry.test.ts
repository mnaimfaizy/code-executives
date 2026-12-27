import { describe, expect, it } from 'vitest';
import {
  STORY_BEATS,
  getObject,
  getReferences,
  tagFor,
} from '../../../utils/whatDoesACommitWriteStory';
import {
  aboveY,
  arrowOf,
  belowY,
  fileBox,
  layoutOf,
  objectBox,
  type Box,
  type Orientation,
} from './whatDoesACommitWriteGeometry';

/** Advance of a 12-unit character: Menlo's, and a little over a bold sans-serif's. */
const CODE = 7.25;
const SANS = 7;

const right = (b: Box) => b.x + b.w;
const bottom = (b: Box) => b.y + b.h;
const overlaps = (a: Box, b: Box) =>
  a.x < right(b) && b.x < right(a) && a.y < bottom(b) && b.y < bottom(a);

describe.each<Orientation>(['landscape', 'portrait'])('%s', (o) => {
  const { view, filesRegion, objectsRegion } = layoutOf(o);
  const last = STORY_BEATS[STORY_BEATS.length - 1];
  const cards = [
    ...last.files.map((f) => ({ id: f.id as string, box: fileBox(o, f) })),
    ...last.objects.map((e) => ({ id: e.id as string, box: objectBox(o, e.cell) })),
  ];

  /** The words around the cards on one beat, as boxes. */
  const labels = (index: number) => {
    const beat = STORY_BEATS[index];
    const word = (text: string, x: number, y: number) => ({
      id: text,
      box: { x, y: y - 9, w: text.length * SANS, h: 11 },
    });
    return [
      ...beat.files.map((f) => ({ id: f.id, box: fileBox(o, f), isFile: true })),
      ...beat.objects.map((e) => ({ id: e.id, box: objectBox(o, e.cell), isFile: false })),
    ].flatMap(({ id, box, isFile }) => {
      const tag = tagFor(index, id);
      return [
        ...(tag
          ? [
              word(
                tag,
                right(box) - tag.length * SANS,
                isFile || tag === 'reused' ? belowY(box) : aboveY(box)
              ),
            ]
          : []),
        ...(id.startsWith('top-tree') ? [word('top tree', box.x, aboveY(box))] : []),
      ];
    });
  };

  it('has the size the spec computed the labels with', () => {
    expect(view.width).toBe(o === 'landscape' ? 640 : 444);
    expect(view.height).toBeLessThanOrEqual(o === 'landscape' ? 400 : 490);
  });

  it('keeps the cards apart and inside their region', () => {
    cards.forEach(({ id, box }, i) => {
      const region = id.startsWith('file') ? filesRegion : objectsRegion;
      expect(box.x, id).toBeGreaterThan(region.x);
      expect(right(box), id).toBeLessThan(right(region));
      expect(box.y, id).toBeGreaterThan(region.y);
      expect(bottom(box), id).toBeLessThan(bottom(region));
      for (const other of cards.slice(i + 1))
        expect(overlaps(box, other.box), `${id} ${other.id}`).toBe(false);
    });
    expect(overlaps(filesRegion, objectsRegion)).toBe(false);
  });

  it('has room for the longest line of each card', () => {
    const files = fileBox(o, last.files[1]);
    expect('docs/guide.md'.length * CODE).toBeLessThanOrEqual(files.w - 12);
    for (const line of ['guide.md f82f58e', 'commit "second"', 'parent "first"', '- name = "Ada"'])
      expect(line.length * CODE, line).toBeLessThanOrEqual(132 - 12);
  });

  it('draws no arrow over a card, a tag or another arrow', () => {
    STORY_BEATS.forEach((beat, index) => {
      const arrows = getReferences(beat).map((ref) => ({
        ref,
        ...arrowOf(o, ref, getObject(beat, ref.from)!, getObject(beat, ref.to)!),
      }));
      const words = labels(index);
      for (const { ref, from, to } of arrows) {
        for (let step = 1; step < 50; step++) {
          const t = step / 50;
          const p = { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
          for (const { id, box } of [
            ...beat.objects.map((e) => ({ id: e.id as string, box: objectBox(o, e.cell) })),
            ...words,
          ])
            expect(
              p.x > box.x && p.x < right(box) && p.y > box.y && p.y < bottom(box),
              `${beat.id}: ${ref.key} over ${id}`
            ).toBe(false);
        }
        // Arrows in one gap keep their order from left to right, so they do not cross.
        for (const other of arrows)
          if (ref.kind !== 'parent' && other.ref.kind !== 'parent' && other.from.y === from.y)
            expect((from.x - other.from.x) * (to.x - other.to.x)).toBeGreaterThanOrEqual(0);
      }
      words.forEach((a, i) => {
        expect(a.box.x).toBeGreaterThanOrEqual(0);
        expect(bottom(a.box)).toBeLessThanOrEqual(view.height);
        for (const b of words.slice(i + 1)) expect(overlaps(a.box, b.box)).toBe(false);
      });
    });
  });
});
