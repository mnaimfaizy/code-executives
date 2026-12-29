import { describe, expect, it } from 'vitest';
import { STORY_BEATS, changeText, type StoryBeat } from '../../../../utils/whichLinksChangeStory';
import { apart, contrast, crossing, runsThrough, type Box } from '../../../../../../test/drawing';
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
} from './whichLinksChangeGeometry';

const ORIENTATIONS: Orientation[] = ['landscape', 'portrait'];
/** No sans font that a browser would pick here is wider than this on average. */
const SANS_CHAR = 0.56 * FONT;

const textBox = ({ text, x, y, anchor, mono }: TextLine): Box => {
  const w = text.length * (mono ? MONO_CHAR : SANS_CHAR);
  return { x: anchor === 'end' ? x - w : x, y: y - 10, w, h: 13 };
};

const texts = (d: Drawing): [string, Box][] =>
  [d.call, ...d.empty, d.change, ...d.hint, ...d.notes]
    .filter((line) => line !== undefined)
    .map((line) => [line.text, textBox(line)]);

const cases = ORIENTATIONS.flatMap((orientation) =>
  STORY_BEATS.map((beat, i): [Orientation, string, StoryBeat, Drawing] => [
    orientation,
    beat.id,
    beat,
    drawBeat(beat, orientation, changeText(i)),
  ])
);

describe.each(cases)('the %s drawing of %s', (_, __, beat, drawing) => {
  const boxes: [string, Box][] = [
    ...drawing.nodes.map((n): [string, Box] => [`node ${n.node.key}`, n]),
    ...drawing.labels.map((l): [string, Box] => [l.name, l]),
    ['root', drawing.root],
    ...texts(drawing),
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

  it('draws one arrow for `root` and each filled slot in the drawing, none for the deleted node', () => {
    const filled = beat.nodes
      .filter((n) => n.row !== 'aside')
      .flatMap((n) => [
        ...(n.left === null ? [] : [`${n.key}.left`]),
        ...(n.right === null ? [] : [`${n.key}.right`]),
      ]);
    expect(drawing.arrows.map((a) => a.id).sort()).toEqual(['root', ...filled].sort());
  });

  it('runs no arrow through a box or a text, and crosses no two arrows', () => {
    for (const { id, from, to } of drawing.arrows) {
      const source = id.split('.')[0];
      for (const [name, box] of boxes)
        // An arrow starts inside its own node
        if (name !== `node ${source}`)
          expect(runsThrough(from, to, box), `${id}, ${name}`).toBe(false);
    }
    drawing.arrows.forEach((a, i) =>
      drawing.arrows
        .slice(i + 1)
        .forEach((b) =>
          expect(crossing(a.from, a.to, b.from, b.to), `${a.id}, ${b.id}`).toBe(false)
        )
    );
  });
});

describe('the words in a node', () => {
  it.each(ORIENTATIONS)('fit their slot in the %s drawing', (orientation) => {
    const slot = LAYOUTS[orientation].nodeW / 2;
    for (const text of ['left', 'right', 'null', '→ 30'])
      expect(text.length * MONO_CHAR).toBeLessThan(slot - 3);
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
});

describe('colours', () => {
  it('keep all text at 4.5:1, the deleted node’s included', () => {
    const { ink, inkSoft, onFocus, node, slot, aside, variable } = COLORS;
    const pairs = [
      [ink, node.fill],
      [ink, node.key],
      [inkSoft, node.fill],
      [ink, slot.focusFill],
      [inkSoft, slot.focusFill],
      [onFocus, node.fill],
      [aside.ink, node.fill],
      [variable.ink, variable.fill],
      [variable.ink, node.fill],
    ];
    for (const [text, fill] of pairs)
      expect(contrast(text, fill), text).toBeGreaterThanOrEqual(4.5);
  });

  it('keep arrows and outlines at 3:1', () => {
    for (const mark of [COLORS.arrow, COLORS.focus, COLORS.node.stroke, COLORS.variable.stroke])
      expect(contrast(mark, '#ffffff')).toBeGreaterThanOrEqual(3);
  });
});
