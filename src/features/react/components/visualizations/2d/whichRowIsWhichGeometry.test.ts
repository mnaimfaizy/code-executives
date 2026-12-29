import { describe, expect, it } from 'vitest';
import {
  STORY_BEATS,
  isFocused,
  pageOrder,
  type StoryBeat,
} from '../../../utils/whichRowIsWhichStory';
import { apart, contrast, crossing, runsThrough, type Box } from '../../../../../test/drawing';
import { labelPx } from '../../../../../shared/components/viz/storyLayout';
import {
  BUTTON,
  COLORS,
  FONT,
  LAYOUTS,
  MONO_CHAR,
  PAD,
  PLACES,
  drawBeat,
  type Drawing,
  type Link,
  type Orientation,
} from './whichRowIsWhichGeometry';

const ORIENTATIONS: Orientation[] = ['landscape', 'portrait'];
const beatOf = (id: string) => STORY_BEATS.find((beat) => beat.id === id)!;
const width = (text: string) => text.length * MONO_CHAR;

const cases = ORIENTATIONS.flatMap((orientation) =>
  STORY_BEATS.map((beat): [Orientation, string, StoryBeat, Drawing] => [
    orientation,
    beat.id,
    beat,
    drawBeat(beat, orientation),
  ])
);

const crossings = (links: Link[]) =>
  links.flatMap((a, i) => links.slice(i + 1).filter((b) => crossing(a.from, a.to, b.from, b.to)))
    .length;

describe.each(cases)('the %s drawing of %s', (_, __, beat, drawing) => {
  const boxes: [string, Box][] = [
    ...drawing.elements.map((e): [string, Box] => [e.element.id, e]),
    ...drawing.fibers.map((f): [string, Box] => [f.fiber.id, f]),
    ...drawing.page.map((p): [string, Box] => [p.row.id, p]),
    ...drawing.empty.map((box, i): [string, Box] => [`empty ${i}`, box]),
  ];
  const texts = [...drawing.headings, ...drawing.changes].map(({ text, x, y }): [string, Box] => [
    text,
    { x, y: y - 10, w: width(text), h: 13 },
  ]);

  it('keeps everything in the view, and nothing on top of something else', () => {
    const all = [...boxes, ...texts];
    for (const [name, box] of all) {
      expect(box.x, name).toBeGreaterThanOrEqual(0);
      expect(box.y, name).toBeGreaterThanOrEqual(0);
      expect(box.x + box.w, name).toBeLessThanOrEqual(drawing.view.width);
      expect(box.y + box.h, name).toBeLessThanOrEqual(drawing.view.height);
    }
    all.forEach(([a, boxA], i) =>
      all.slice(i + 1).forEach(([b, boxB]) => expect(apart(boxA, boxB), `${a}, ${b}`).toBe(true))
    );
  });

  it('fits every text in its box', () => {
    for (const { element, w } of drawing.elements)
      for (const text of [`key ${element.key}`, `name ${element.name}`])
        expect(PAD + width(text), text).toBeLessThan(w - PAD);
    for (const { fiber, note, w } of drawing.fibers)
      for (const text of [`key ${fiber.key}`, `likes ${fiber.likes}`, note ?? ''])
        expect(PAD + width(text), text).toBeLessThan(w - PAD);
    for (const { row, w } of drawing.page)
      expect(PAD + 3 + width(row.name) + 4).toBeLessThan(w - BUTTON.right - BUTTON.w);
  });

  it('has five places on the page, with the rows in their order', () => {
    expect(drawing.page.length + drawing.empty.length).toBe(PLACES);
    const names = [...drawing.page].sort((a, b) => a.y - b.y).map(({ row }) => row.name);
    expect(names).toEqual(pageOrder(beat));
  });

  it('runs no link through a box or a text, and crosses only where a row was found or moved', () => {
    for (const link of [...drawing.matches, ...drawing.owns]) {
      const ends = link.id.split('>');
      for (const [name, box] of [...boxes, ...texts])
        if (!ends.includes(name))
          expect(runsThrough(link.from, link.to, box), `${link.id}, ${name}`).toBe(false);
    }
    const found = beat.part === 'id' && drawing.matches.length > 0;
    expect(crossings(drawing.matches)).toBe(found ? 2 : 0);
    expect(crossings(drawing.owns)).toBe(beat.operations.some((o) => o.kind === 'move') ? 2 : 0);
  });

  it('links each fiber to its own `<li>`, wherever that is', () => {
    expect(drawing.owns).toHaveLength(3);
    for (const { id, to } of drawing.owns) {
      const li = drawing.page.find(({ row }) => row.id === id.split('>')[1])!;
      expect(to).toEqual({ x: li.x, y: li.y + li.h / 2 });
    }
  });
});

describe('the path in focus', () => {
  const lit = (id: string) => {
    const { matches, owns } = drawBeat(beatOf(id), 'landscape');
    return [...matches, ...owns].filter((link) => link.lit).map((link) => link.id);
  };
  it('joins what the beat is about', () => {
    expect(lit('one-like')).toEqual(['index.fiber.2>index.li.3']);
    expect(lit('same-places')).toEqual(['index.element.C>index.fiber.0']);
    expect(lit('own-fiber')).toEqual(['id.element.C>id.fiber.c']);
    expect(lit('c-never-moved')).toEqual(['id.element.C>id.fiber.c', 'id.fiber.c>id.li.3']);
    expect(isFocused(beatOf('c-never-moved'), 'id.li.3')).toBe(true);
  });
});

describe('the changes to the page, one after the other', () => {
  const rows = (id: string, passed: number) =>
    Object.fromEntries(
      drawBeat(beatOf(id), 'landscape', passed).page.map((box) => [box.row.id, box])
    );
  const order = (passed: number) =>
    drawBeat(beatOf('two-moves'), 'landscape', passed)
      .page.map(({ row, y }) => ({ name: row.name, y }))
      .sort((a, b) => a.y - b.y)
      .map(({ name }) => name);

  it('move A first, then B, and never C', () => {
    expect(order(0)).toEqual(['A', 'B', 'C']);
    expect(order(1)).toEqual(['B', 'C', 'A']);
    expect(order(2)).toEqual(['C', 'A', 'B']);
    const c = new Set([0, 0.5, 1, 1.5, 2].map((passed) => rows('two-moves', passed)['id.li.3'].y));
    expect(c.size).toBe(1);
  });

  it('draw the row on its way last, on top of the others, with its link', () => {
    for (const [passed, id] of [
      [0.4, 'id.li.1'],
      [1.4, 'id.li.2'],
    ] as const) {
      const { page, owns, empty } = drawBeat(beatOf('two-moves'), 'landscape', passed);
      expect(page.map(({ moving }) => moving)).toEqual([false, false, true]);
      expect(page[2].row.id).toBe(id);
      const link = owns.find((o) => o.id.endsWith(id))!;
      expect(link.to.y).toBeCloseTo(page[2].y + page[2].h / 2);
      expect(empty.length).toBe(PLACES - 2);
    }
  });

  it('write one name after the other, each while it cannot be read', () => {
    const names = (passed: number) =>
      Object.values(rows('three-texts', passed)).map(({ row }) => row.name);
    expect(names(0)).toEqual(['A', 'B', 'C']);
    expect(names(1)).toEqual(['C', 'B', 'C']);
    expect(names(2)).toEqual(['C', 'A', 'C']);
    expect(names(3)).toEqual(['C', 'A', 'B']);
    expect(rows('three-texts', 1.5)['index.li.2'].nameOpacity).toBe(0);
    expect(rows('three-texts', 1.5)['index.li.3'].nameOpacity).toBe(1);
  });
});

describe('sizes on the page', () => {
  it.each([
    [360, 'portrait'],
    [375, 'portrait'],
    [390, 'portrait'],
    [1024, 'landscape'],
    [1280, 'landscape'],
    [1440, 'landscape'],
    [1536, 'landscape'],
    [1920, 'landscape'],
  ] as const)('are 10px or more at %i px', (page, orientation) => {
    const { view } = LAYOUTS[orientation];
    expect(labelPx(page, { view, inset: 2 }, FONT)).toBeGreaterThanOrEqual(10);
  });

  // `labelPx` has no formula between a phone and the sidebar: there the page takes 146px
  it.each([640, 768, 1023])('are 10px or more at %i px, on a page without a sidebar', (page) => {
    expect((FONT * (page - 146 - 2)) / LAYOUTS.landscape.view.width).toBeGreaterThanOrEqual(10);
  });
});

describe('colours', () => {
  it('keep all text at 4.5:1, also outside the focus', () => {
    const { ink, inkSoft, onFocus, marked, element, fiber, li, column } = COLORS;
    const pairs = [
      [ink, element.fill],
      [ink, fiber.fill],
      [inkSoft, fiber.fill],
      [ink, li.fill],
      [ink, li.button],
      [ink, '#ffffff'],
      [inkSoft, '#ffffff'],
      [onFocus, marked],
    ];
    for (const [text, fill] of pairs)
      expect(contrast(text, fill), `${text} on ${fill}`).toBeGreaterThanOrEqual(4.5);
    expect(contrast(li.stroke, column.fill)).toBeGreaterThanOrEqual(3);
  });

  it('keep links and outlines at 3:1', () => {
    const { match, owns, focus, element, fiber } = COLORS;
    for (const mark of [match, owns, focus, element.stroke, fiber.stroke])
      expect(contrast(mark, '#ffffff'), mark).toBeGreaterThanOrEqual(3);
  });
});
