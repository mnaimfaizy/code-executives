import { describe, expect, it } from 'vitest';
import {
  SPLIT_FROM,
  labelPx,
  storyContentWidth,
} from '../../../../../shared/components/viz/storyLayout';
import { apart, contrast, type Box } from '../../../../../test/drawing';
import { STORY_BEATS, counterText, type StoryBeat } from '../../../utils/onlyOneLoopStory';
import {
  BIG,
  COLORS,
  FONT,
  LAYOUTS,
  counterAt,
  drawBeat,
  type Drawing,
  type Orientation,
  type TextAt,
} from './onlyOneLoopGeometry';

const ORIENTATIONS: Orientation[] = ['landscape', 'portrait'];
/** Helvetica's widths, in thousandths of the font size. */
const HELVETICA: [string, number][] = [
  ['ijl', 222],
  ['ft/. ,', 278],
  ['r()²', 333],
  ['ckvxyzs', 500],
  ['abdeghnopqu0123456789–L', 556],
  ['F≠=−', 611],
  ['ABES', 667],
  ['CDGHw', 722],
  ['O', 778],
  ['mM', 833],
  ['-', 333],
];
/** Plus the spec's 12% for other fonts, and 0.61 em for a character of the code font. */
const width = (text: string, { code = false, size = FONT } = {}) =>
  size *
  [...text].reduce((sum, char) => {
    const known = HELVETICA.find(([chars]) => chars.includes(char));
    if (!known && !code) throw new Error(`No width for ${char}`);
    return sum + (code ? 0.61 : (1.12 * known![1]) / 1000);
  }, 0);
const boxOf = ({ x, y, text, anchor, code, size = FONT }: TextAt): Box => {
  const w = width(text, { code, size });
  const left = { start: x, middle: x - w / 2, end: x - w }[anchor];
  return { x: left, y: y - 0.75 * size, w, h: 0.95 * size };
};

const cases = ORIENTATIONS.flatMap((orientation) =>
  STORY_BEATS.map((beat): [Orientation, string, StoryBeat, Drawing] => [
    orientation,
    beat.id,
    beat,
    drawBeat(beat, orientation),
  ])
);

describe.each(cases)('the %s drawing of %s', (orientation, _, beat, drawing) => {
  const cells = [...drawing.squares, ...drawing.lookups, ...drawing.seen];
  const counters = (['comparisons', 'lookups'] as const).map((name): [string, Box] => [
    `counter ${name}`,
    boxOf({
      ...counterAt(orientation, name),
      text: counterText(beat[name]),
      anchor: 'start',
      size: BIG,
    }),
  ]);
  const boxes: [string, Box][] = [
    ...drawing.texts.map((text): [string, Box] => [text.text, boxOf(text)]),
    ...counters,
    ...cells.map((cell): [string, Box] => [cell.key, cell]),
    ...(drawing.pointer
      ? [
          ['pointer', { x: drawing.pointer.x - 8, y: drawing.pointer.y - 5, w: 8, h: 10 }] as [
            string,
            Box,
          ],
        ]
      : []),
  ];

  it('keeps everything in the view, and nothing on top of something else', () => {
    for (const [name, box] of [
      ...boxes,
      ...drawing.rings.map((ring): [string, Box] => [ring.key, ring]),
    ]) {
      expect(box.x, name).toBeGreaterThanOrEqual(1);
      expect(box.y, name).toBeGreaterThanOrEqual(1);
      expect(box.x + box.w, name).toBeLessThanOrEqual(drawing.view.width - 1);
      expect(box.y + box.h, name).toBeLessThanOrEqual(drawing.view.height - 1);
    }
    boxes.forEach(([a, boxA], i) =>
      boxes.slice(i + 1).forEach(([b, boxB]) => expect(apart(boxA, boxB), `${a}, ${b}`).toBe(true))
    );
  });

  it('fits every sign in its box', () => {
    for (const { text, w } of cells) expect(width(text), text).toBeLessThan(w);
  });

  it('puts the outline of a focus round whole texts, never through one', () => {
    for (const ring of drawing.rings)
      for (const [name, box] of boxes) {
        const inside =
          box.x > ring.x &&
          box.y > ring.y &&
          box.x + box.w < ring.x + ring.w &&
          box.y + box.h < ring.y + ring.h;
        expect(inside || apart(box, ring), `${ring.key}, ${name}`).toBe(true);
      }
    drawing.rings.forEach((a, i) =>
      drawing.rings.slice(i + 1).forEach((b) => expect(apart(a, b)).toBe(true))
    );
  });

  it('shows each focus once, as an outline or on its cell', () => {
    const own = beat.focus.filter((key) => /^(cmp|look)-/.test(key));
    expect(drawing.rings.map(({ key }) => key)).toEqual(
      beat.focus.filter((key) => !own.includes(key))
    );
  });

  it('shows the list or the Set, or the table, but never both', () => {
    expect(drawing.seen.length > 0 && beat.table.length > 0).toBe(false);
    expect(drawing.seen.map(({ text }) => text)).toEqual(beat.seen ?? []);
  });
});

describe('the drawing', () => {
  it.each(ORIENTATIONS)('keeps its rows, its counters and its size (%s)', (orientation) => {
    const all = STORY_BEATS.map((beat) => drawBeat(beat, orientation));
    for (const { view, texts } of all) {
      expect(view).toEqual(LAYOUTS[orientation].view);
      const at = (text: string) => texts.find((t) => t.text === text);
      expect(at('comparisons')).toMatchObject(LAYOUTS[orientation].comparisons);
      expect(at('Ana')).toBeDefined();
    }
    const rows = (drawing: Drawing) => drawing.squares.map(({ x, y }) => `${x} ${y}`);
    expect(rows(all[6]).slice(0, 6)).toEqual(rows(all[4]));
  });

  it('has the same rows and squares on a phone', () => {
    for (const beat of STORY_BEATS)
      expect(drawBeat(beat, 'portrait').squares).toEqual(drawBeat(beat, 'landscape').squares);
  });

  it('has readable colours', () => {
    for (const [text, back] of [
      [COLORS.ink, '#ffffff'],
      [COLORS.inkSoft, '#ffffff'],
      ...(['comparison', 'lookup', 'match', 'seen'] as const).map((tone) => [
        COLORS[tone].text,
        COLORS[tone].fill,
      ]),
    ])
      expect(contrast(text, back), `${text} on ${back}`).toBeGreaterThanOrEqual(4.5);
    for (const line of [
      COLORS.focus,
      ...(['comparison', 'lookup', 'match', 'seen'] as const).map((tone) => COLORS[tone].line),
    ])
      expect(contrast(line, '#ffffff'), line).toBeGreaterThanOrEqual(3);
  });
});

describe('the labels', () => {
  const INSET = 2;
  const { landscape, portrait } = LAYOUTS;

  it.each([360, 375, 390, 430, 639])('are 10px or more on a phone of %i px', (page) => {
    expect(labelPx(page, { view: portrait.view, inset: INSET })).toBeGreaterThanOrEqual(10);
  });

  it.each([640, 768, 1023, 1024, 1280, 1440, 1535, 1536, 1920])(
    'are 10px or more at %i px',
    (page) => {
      // No sidebar below `lg`. From there on, the Big-O page pads with `lg:px-8`: 16px more
      const content = page < 1024 ? page - 146 : storyContentWidth(page) - 16;
      const column = page >= SPLIT_FROM ? 0.62 * (content - 12) : content;
      expect((FONT * (column - INSET)) / landscape.view.width).toBeGreaterThanOrEqual(10);
    }
  );
});
