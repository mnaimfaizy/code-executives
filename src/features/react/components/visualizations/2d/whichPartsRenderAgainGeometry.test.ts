import { describe, expect, it } from 'vitest';
import { STORY_BEATS, type StoryBeat } from '../../../utils/whichPartsRenderAgainStory';
import {
  apart,
  contrast,
  crossing,
  runsThrough,
  type Box,
  type Point,
} from '../../../../../test/drawing';
import {
  COLORS,
  LAYOUTS,
  MONO_CHAR,
  PAD,
  changeText,
  checkText,
  drawBeat,
  tipsNote,
  type Drawing,
  type Link,
  type Orientation,
  type TextLine,
} from './whichPartsRenderAgainGeometry';

const ORIENTATIONS: Orientation[] = ['landscape', 'portrait'];
const beatOf = (id: string) => STORY_BEATS.find((beat) => beat.id === id)!;
const width = (text: string) => text.length * MONO_CHAR;
const textBox = ({ text, x, y }: TextLine): [string, Box] => [
  text,
  { x, y: y - 10, w: width(text), h: 13 },
];

const cases = ORIENTATIONS.flatMap((orientation) =>
  STORY_BEATS.map((beat): [Orientation, string, StoryBeat, Drawing] => [
    orientation,
    beat.id,
    beat,
    drawBeat(beat, orientation),
  ])
);

const segments = ({ points }: Link): [Point, Point][] =>
  points.slice(1).map((to, i) => [points[i], to]);

describe.each(cases)('the %s drawing of %s', (orientation, _, beat, drawing) => {
  const boxes: [string, Box][] = [
    ...drawing.components.map((c): [string, Box] => [c.id, c]),
    ...drawing.things.map((t): [string, Box] => [t.thing.id, t]),
    ['page', drawing.page],
  ];
  const texts = [...drawing.headings, drawing.question, drawing.answer, drawing.change].map(
    textBox
  );

  it('has the same view on every beat', () => {
    expect(drawing.view).toEqual(LAYOUTS[orientation].view);
  });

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

  it('leaves room between a text and the thick outline of a marked box', () => {
    for (const [name, box] of boxes) {
      const outlined = { x: box.x - 3, y: box.y - 3, w: box.w + 6, h: box.h + 6 };
      for (const [text, textBounds] of texts)
        expect(apart(outlined, textBounds), `${name}, ${text}`).toBe(true);
    }
  });

  it('fits every text in its box', () => {
    for (const { lines, w } of [...drawing.components, ...drawing.things])
      for (const text of lines) expect(width(text), text).toBeLessThanOrEqual(w - 2 * PAD);
    const { button, page, pageTips } = drawing;
    expect(width(button.label.text)).toBeLessThanOrEqual(button.w - 2 * PAD);
    expect(button.x).toBeGreaterThan(page.x);
    expect(button.x + button.w).toBeLessThan(page.x + page.w);
    const [, tips] = textBox(pageTips);
    expect(tips.y).toBeGreaterThan(button.y + button.h);
    expect(tips.y + tips.h).toBeLessThan(page.y + page.h);
  });

  it('draws one link for each thing that another one contains, from edge to edge', () => {
    expect(drawing.links.map(({ id }) => id)).toEqual(
      beat.things.flatMap(({ id, uses }) => uses.map((used) => `${id}>${used}`))
    );
    const onEdge = ({ x, y }: Point, box: Box) =>
      ((y === box.y || y === box.y + box.h) && x > box.x && x < box.x + box.w) ||
      ((x === box.x || x === box.x + box.w) && y > box.y && y < box.y + box.h);
    for (const { id, points } of drawing.links) {
      const [from, to] = id.split('>').map((end) => boxes.find(([name]) => name === end)![1]);
      expect(onEdge(points[0], from), id).toBe(true);
      expect(onEdge(points[points.length - 1], to), id).toBe(true);
    }
  });

  it('runs no link through a box, a text or another link', () => {
    drawing.links.forEach((link, i) => {
      for (const [from, to] of segments(link)) {
        for (const [name, box] of [...boxes, ...texts])
          expect(runsThrough(from, to, box), `${link.id}, ${name}`).toBe(false);
        for (const other of drawing.links.slice(i + 1))
          for (const [a, b] of segments(other))
            expect(crossing(from, to, a, b), `${link.id}, ${other.id}`).toBe(false);
      }
    });
  });
});

describe('what the drawing says', () => {
  it('draws only the link to the kept element between the columns', () => {
    for (const beat of STORY_BEATS)
      expect(
        drawBeat(beat, 'landscape')
          .links.filter(({ points }) => points.length > 2)
          .map(({ id }) => id),
        beat.id
      ).toEqual(
        beat.things.some(({ id }) => id === 'compiled.div.2')
          ? ['compiled.div.2>compiled.tips.1']
          : []
      );
  });

  it('answers the check, and says what the click did to Tips and to the page', () => {
    const start = ['nothing to compare yet', undefined, 'everything is new'];
    const one = '0 becomes 1 in the button';
    expect(STORY_BEATS.map((beat) => [checkText(beat), tipsNote(beat), changeText(beat)])).toEqual([
      start,
      ['not checked yet', undefined, 'none yet'],
      ['no, a new one', undefined, 'none yet'],
      ['no, a new one', 'called again', 'none yet'],
      ['no, a new one', 'called again', one],
      start,
      ['not checked yet', undefined, 'none yet'],
      ['not checked yet', undefined, 'none yet'],
      ['yes, the same one', 'not called now', 'none yet'],
      ['yes, the same one', 'not called now', one],
      ['yes, the same one', 'not called now', one],
    ]);
  });

  it('lights a link when the beat is about both of its ends', () => {
    const lit = (id: string) =>
      drawBeat(beatOf(id), 'portrait')
        .links.filter((link) => link.lit)
        .map((link) => link.id);
    expect(lit('two-replaced')).toEqual(['compiled.button.2>compiled.function.2']);
    expect(lit('tips-kept')).toEqual(['compiled.div.2>compiled.tips.1']);
    expect(lit('one-number')).toEqual([]);
  });
});

describe('colours', () => {
  const { ink, inkSoft, onFocus, marked, component, element, replaced, page, link, focus } = COLORS;

  it('keep all text at 4.5:1, also on replaced things', () => {
    const pairs = [
      ...[component, COLORS.function, element, replaced, page].flatMap(({ fill }) => [
        [ink, fill],
        [inkSoft, fill],
      ]),
      [ink, page.button],
      [onFocus, marked],
    ];
    for (const [text, fill] of pairs)
      expect(contrast(text, fill), `${text} on ${fill}`).toBeGreaterThanOrEqual(4.5);
  });

  it('keep links and outlines at 3:1', () => {
    const strokes = [component, COLORS.function, element, replaced, page].map((c) => c.stroke);
    for (const mark of [...strokes, link, focus])
      expect(contrast(mark, '#ffffff'), mark).toBeGreaterThanOrEqual(3);
  });
});
