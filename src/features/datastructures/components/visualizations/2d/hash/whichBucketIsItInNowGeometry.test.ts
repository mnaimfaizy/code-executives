import { describe, expect, it } from 'vitest';
import {
  STORY_BEATS,
  hasTwoPlacements,
  keysOf,
  type StoryBeat,
} from '../../../../utils/whichBucketIsItInNowStory';
import { apart, contrast, runsThrough, type Box } from '../../../../../../test/drawing';
import { labelPx } from '../../../../../../shared/components/viz/storyLayout';
import {
  COLORS,
  FONT,
  LAYOUTS,
  MONO_CHAR,
  drawBeat,
  type Drawing,
  type Orientation,
  type TextLine,
} from './whichBucketIsItInNowGeometry';

const ORIENTATIONS: Orientation[] = ['landscape', 'portrait'];

const textBox = ({ text, x, y }: TextLine): Box => ({
  x,
  y: y - 11,
  w: text.length * MONO_CHAR,
  h: 14,
});

/** The 11 beats, and the two states between two placements. */
const cases = ORIENTATIONS.flatMap((orientation) =>
  STORY_BEATS.flatMap((beat, i): [Orientation, string, StoryBeat, Drawing][] => [
    [orientation, beat.id, beat, drawBeat(beat, orientation)],
    ...(hasTwoPlacements(i)
      ? [
          [orientation, `${beat.id}, in between`, beat, drawBeat(beat, orientation, true)] as [
            Orientation,
            string,
            StoryBeat,
            Drawing,
          ],
        ]
      : []),
  ])
);

describe.each(cases)('the %s drawing of %s', (_, __, beat, drawing) => {
  const places = drawing.arrays.flatMap((array) => array.places);
  const boxes: [string, Box][] = [
    ...places.map((place): [string, Box] => [place.id, place]),
    ...drawing.entries.map((entry): [string, Box] => [entry.key, entry]),
    ...[
      ...drawing.arrays.map((array) => array.name),
      ...places.flatMap((place) => [place.number, ...(place.oldLink ? [place.oldLink] : [])]),
      ...drawing.calculation,
      ...drawing.digits,
    ].map((line): [string, Box] => [line.text, textBox(line)]),
  ];

  it('keeps everything in the view, and nothing on top of something else', () => {
    for (const [name, box] of boxes) {
      expect(box.x, name).toBeGreaterThanOrEqual(0);
      expect(box.y, name).toBeGreaterThanOrEqual(0);
      expect(box.x + box.w, name).toBeLessThanOrEqual(drawing.view.width);
      expect(box.y + box.h, name).toBeLessThanOrEqual(drawing.view.height);
    }
    boxes.forEach(([a, boxA], i) =>
      boxes.slice(i + 1).forEach(([b, boxB]) => expect(apart(boxA, boxB), `${a}, ${b}`).toBe(true))
    );
  });

  it('draws each entry once, with its two lines inside its box', () => {
    expect(drawing.entries.map((entry) => entry.key)).toEqual(keysOf(beat));
    for (const { w, lines } of drawing.entries)
      for (const text of lines) expect(text.length * MONO_CHAR, text).toBeLessThan(w - 4);
  });

  it('draws arrows to the right inside their row, through no box and no text', () => {
    const height = drawing.view.height;
    for (const { id, from, to } of drawing.arrows) {
      expect(to.y, id).toBe(from.y);
      expect(to.x, id).toBeGreaterThan(from.x);
      const target = drawing.entries.find(
        (e) => e.x === to.x && apart(e, { ...to, w: 1, h: 0 }) === false
      );
      expect(target, id).toBeDefined();
      for (const [name, box] of boxes)
        // An arrow starts inside its own place
        if (name !== id) expect(runsThrough(from, to, box), `${id}, ${name}`).toBe(false);
      expect(to.y).toBeLessThan(height);
    }
    const rows = drawing.arrows.map(({ from, to }) => [from.y, from.x, to.x]);
    rows.forEach(([y, a, b], i) =>
      rows.slice(i + 1).forEach(([y2, a2, b2]) => expect(y === y2 && a < b2 && a2 < b).toBe(false))
    );
  });
});

describe('the drawing as a whole', () => {
  it.each(ORIENTATIONS)('never moves an array: the %s right half waits for the new one', (o) => {
    const xs = (id: string) =>
      new Set(
        STORY_BEATS.flatMap((beat) => drawBeat(beat, o).arrays)
          .filter((array) => array.id === id)
          .map((array) => array.places[0].x)
      );
    expect(xs('first').size).toBe(1);
    expect(xs('second').size).toBe(1);
    const { view, margin, half } = LAYOUTS[o];
    for (const beat of STORY_BEATS.slice(0, 6)) {
      const { entries } = drawBeat(beat, o);
      for (const e of entries) expect(e.x + e.w).toBeLessThanOrEqual(margin + half);
    }
    expect([...xs('second')][0]).toBeGreaterThan(view.width / 2);
  });

  it('names the array by the variable that holds it', () => {
    const names = STORY_BEATS.map((beat) =>
      drawBeat(beat, 'portrait').arrays.map((array) => `${array.id}: ${array.name.text}`)
    );
    expect(names).toEqual([
      ...Array(6).fill(['first: buckets']),
      ...Array(3).fill(['first: old', 'second: buckets']),
      ['first: old array, not used', 'second: buckets'],
      ['second: buckets'],
    ]);
  });

  it('shows what an old place leads to as text, once the entry has moved', () => {
    const texts = STORY_BEATS.map((beat) =>
      drawBeat(beat, 'landscape').arrays.flatMap((array) =>
        array.places.flatMap((place) =>
          place.oldLink ? [`${place.id} ${place.oldLink.text}`] : []
        )
      )
    );
    expect(texts.slice(0, 7).flat()).toEqual([]);
    expect(texts.slice(7)).toEqual([
      ['first.0 → tea'],
      ['first.0 → tea', 'first.1 → rice'],
      ['first.0 → tea', 'first.1 → rice'],
      [],
    ]);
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
  it('keep all text at 4.5:1, the unused array’s included', () => {
    const { ink, inkSoft, onFocus, place, entry, unused, variable } = COLORS;
    for (const [text, fill] of [
      [ink, place.fill],
      [ink, entry.fill],
      [ink, '#ffffff'],
      [inkSoft, '#ffffff'],
      [onFocus, '#ffffff'],
      [variable, '#ffffff'],
      [unused.ink, unused.fill],
    ])
      expect(contrast(text, fill), text).toBeGreaterThanOrEqual(4.5);
  });

  it('keep arrows and outlines at 3:1', () => {
    for (const mark of [COLORS.arrow, COLORS.focus, COLORS.place.stroke, COLORS.entry.stroke])
      expect(contrast(mark, '#ffffff')).toBeGreaterThanOrEqual(3);
  });
});
