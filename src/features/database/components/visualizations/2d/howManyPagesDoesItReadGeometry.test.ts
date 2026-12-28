import { describe, expect, it } from 'vitest';
import {
  STORY_BEATS,
  indexPagesOf,
  pathLinks,
  type StoryBeat,
} from '../../../utils/howManyPagesDoesItReadStory';
import { apart, contrast, crossing, runsThrough, type Box } from '../../../../../test/drawing';
import { labelPx } from '../../../../../shared/components/viz/storyLayout';
import {
  COLORS,
  FONT,
  LAYOUTS,
  MONO_CHAR,
  drawBeat,
  type Drawing,
  type Orientation,
  type TextLine,
} from './howManyPagesDoesItReadGeometry';

const ORIENTATIONS: Orientation[] = ['landscape', 'portrait'];
/** Bold text in the code font is no wider: every weight has one width. */
const textBox = ({ text, x, y, anchor }: TextLine): Box => {
  const w = text.length * MONO_CHAR;
  return { x: anchor === 'start' ? x : anchor === 'end' ? x - w : x - w / 2, y: y - 10, w, h: 13 };
};
const inside = (inner: Box, outer: Box) =>
  inner.x >= outer.x &&
  inner.y >= outer.y &&
  inner.x + inner.w <= outer.x + outer.w &&
  inner.y + inner.h <= outer.y + outer.h;

const cases = ORIENTATIONS.flatMap((orientation) =>
  STORY_BEATS.map((beat): [Orientation, string, StoryBeat, Drawing] => [
    orientation,
    beat.id,
    beat,
    drawBeat(beat, orientation),
  ])
);

describe.each(cases)('the %s drawing of %s', (_, __, beat, drawing) => {
  const outside: [string, Box][] = [
    ...drawing.names,
    ...drawing.counter,
    ...drawing.growth.flatMap((g) => [g.heading, ...g.bars.map((bar) => bar.label)]),
  ].map((line): [string, Box] => [line.text, textBox(line)]);
  const boxes: [string, Box][] = [
    ...drawing.pages.map((page): [string, Box] => [page.id, page]),
    ...(drawing.noIndex ? [['no index', drawing.noIndex] as [string, Box]] : []),
    ...drawing.growth.flatMap((g) => g.bars.map((bar): [string, Box] => [bar.id, bar])),
    ...outside,
  ];

  it('keeps everything in the view, and nothing on top of something else', () => {
    const view = { x: 0, y: 0, w: drawing.view.width, h: drawing.view.height };
    for (const [name, box] of boxes) expect(inside(box, view), name).toBe(true);
    boxes.forEach(([a, boxA], i) =>
      boxes.slice(i + 1).forEach(([b, boxB]) => expect(apart(boxA, boxB), `${a}, ${b}`).toBe(true))
    );
  });

  it('writes on each page its numbers, apart from each other and inside the page', () => {
    expect(drawing.pages.map((page) => page.id)).toEqual(
      [...indexPagesOf(beat), ...beat.table].map((page) => page.id)
    );
    for (const page of drawing.pages) {
      const band = { ...page, h: page.headingH };
      const body = { ...page, y: page.y + page.headingH, h: page.h - page.headingH };
      if (page.heading) expect(inside(textBox(page.heading), band), page.id).toBe(true);
      const frames = page.numbers.map((n) => n.frame);
      for (const number of page.numbers) {
        expect(inside(textBox(number), number.frame), number.id).toBe(true);
        expect(inside(number.frame, body), number.id).toBe(true);
      }
      frames.forEach((a, i) =>
        frames.slice(i + 1).forEach((b) => expect(apart(a, b), page.id).toBe(true))
      );
    }
  });

  it('runs no arrow through a page or a text, and crosses no two arrows', () => {
    expect(drawing.arrows.map((arrow) => arrow.link)).toEqual(pathLinks(beat));
    const segments = drawing.arrows.map(({ link, points }) => ({
      id: link.id,
      parts: points.slice(1).map((to, i) => [points[i], to] as const),
    }));
    for (const { id, parts } of segments)
      for (const [from, to] of parts)
        for (const [name, box] of boxes)
          expect(runsThrough(from, to, box), `${id}, ${name}`).toBe(false);
    segments.forEach((a, i) =>
      segments.slice(i + 1).forEach((b) => {
        for (const [p, q] of a.parts)
          for (const [r, s] of b.parts)
            expect(crossing(p, q, r, s), `${a.id}, ${b.id}`).toBe(false);
      })
    );
  });
});

describe('the drawing as a whole', () => {
  it.each(ORIENTATIONS)('never moves a table page or an index page (%s)', (orientation) => {
    const places = new Map<string, string>();
    for (const beat of STORY_BEATS)
      for (const { id, x, y } of drawBeat(beat, orientation).pages) {
        const place = `${x} ${y}`;
        expect(places.get(id) ?? place, `${beat.id} ${id}`).toBe(place);
        places.set(id, place);
      }
    expect(places.size).toBe(21);
  });

  it('draws the bars of the last beat to one scale', () => {
    for (const orientation of ORIENTATIONS) {
      const last = STORY_BEATS[STORY_BEATS.length - 1];
      const bars = drawBeat(last, orientation).growth.flatMap((g) => g.bars.map((bar) => bar.w));
      const pages = last.growth!.flatMap(({ scan, lookup }) => [scan, lookup]);
      const scales = bars.map((w, i) => w / pages[i]);
      for (const scale of scales) expect(scale).toBeCloseTo(scales[0]);
    }
  });
});

describe('sizes on the page', () => {
  it.each([
    [360, 'portrait'],
    [375, 'portrait'],
    [390, 'portrait'],
    [1024, 'landscape'],
    [1280, 'landscape'],
    [1536, 'landscape'],
  ] as const)('are 10px or more at %i px', (page, orientation) => {
    const { view } = LAYOUTS[orientation];
    expect(labelPx(page, { view, inset: 2 }, FONT)).toBeGreaterThanOrEqual(10);
  });

  it('are 10px at 640px, where the page takes 146px and has no sidebar', () => {
    const { view } = LAYOUTS.landscape;
    expect((FONT * (640 - 146 - 2)) / view.width).toBeGreaterThanOrEqual(10);
  });
});

describe('colours', () => {
  it('keep all text at 4.5:1, also on a page that has been read', () => {
    const { ink, inkSoft, onFocus, framed, index, table, onRead } = COLORS;
    for (const [text, fill] of [
      [ink, index.fill],
      [ink, table.heading],
      [inkSoft, '#ffffff'],
      [onFocus, framed],
      [onFocus, '#ffffff'],
      [onRead, table.read],
    ])
      expect(contrast(text, fill), `${text} on ${fill}`).toBeGreaterThanOrEqual(4.5);
  });

  it('keep outlines, arrows and bars at 3:1', () => {
    const { arrow, focus, index, table } = COLORS;
    for (const mark of [arrow, focus, index.stroke, index.read, table.stroke, table.read])
      expect(contrast(mark, '#ffffff'), mark).toBeGreaterThanOrEqual(3);
  });
});
