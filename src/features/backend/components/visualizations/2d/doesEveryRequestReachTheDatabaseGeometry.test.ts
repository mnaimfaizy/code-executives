import { describe, expect, it } from 'vitest';
import {
  STORY_BEATS,
  beatAfter,
  depthOf,
  type StoryBeat,
} from '../../../utils/doesEveryRequestReachTheDatabaseStory';
import { apart, contrast, runsThrough, type Box } from '../../../../../test/drawing';
import { labelPx } from '../../../../../shared/components/viz/storyLayout';
import {
  COLORS,
  FONT,
  LAYOUTS,
  MONO_CHAR,
  PAD,
  drawBeat,
  type Drawing,
  type Orientation,
} from './doesEveryRequestReachTheDatabaseGeometry';

const ORIENTATIONS: Orientation[] = ['landscape', 'portrait'];
const width = (text: string) => text.length * MONO_CHAR;

const cases = ORIENTATIONS.flatMap((orientation) =>
  STORY_BEATS.map((beat): [Orientation, string, StoryBeat, Drawing] => [
    orientation,
    beat.id,
    beat,
    drawBeat(beat, orientation),
  ])
);

describe.each(cases)('the %s drawing of %s', (orientation, _, beat, drawing) => {
  const labels = drawing.links.flatMap(({ id, label }): [string, Box][] =>
    label ? [[id, label]] : []
  );
  const boxes: [string, Box][] = [
    ...drawing.tiers.map((tier): [string, Box] => [tier.tier, tier]),
    ...labels,
    ['time', { ...drawing.time, y: drawing.time.y - 10, w: width(drawing.time.text), h: 13 }],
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

  it('fits every text in its box and on its plate', () => {
    for (const { lines, x, y, w, h } of drawing.tiers)
      for (const line of lines) {
        expect(line.x + width(line.text), line.text).toBeLessThan(x + w - PAD);
        expect(line.y - 10, line.text).toBeGreaterThan(y);
        expect(line.y + 3, line.text).toBeLessThan(y + h);
      }
    for (const { label } of drawing.links)
      for (const { text, x, y } of label?.lines ?? []) {
        expect(x + width(text), text).toBeLessThanOrEqual(label!.x + label!.w);
        expect(y + 3, text).toBeLessThanOrEqual(label!.y + label!.h);
      }
  });

  it('runs no used link behind the label of another one', () => {
    for (const { id, from, to, state } of drawing.links)
      if (state !== 'idle')
        for (const [name, box] of labels)
          if (name !== id) expect(runsThrough(from, to, box), `${id}, ${name}`).toBe(false);
  });

  it('puts each label on its own link', () => {
    for (const { from, to, label } of drawing.links)
      if (label) expect(runsThrough(from, to, label)).toBe(true);
  });

  it('has a thick link for each request that still waits, and an arrowhead where a hop arrives', () => {
    for (const { id, state, arrived } of drawing.links) {
      const [upper, lower] = id.split('-');
      const hops = beat.hops.filter(({ from, to }) =>
        [upper, lower].every((t) => t === from || t === to)
      );
      expect(arrived.lower, id).toBe(hops.some(({ to }) => to === lower));
      expect(arrived.upper, id).toBe(hops.some(({ to }) => to === upper));
      const open = [upper, lower].every((tier) => beat.waiting.some((t) => t === tier));
      expect(state, id).toBe(hops.length ? 'used' : open ? 'waiting' : 'idle');
    }
  });

  it('gives a label its full size and place from its first hop on', () => {
    const i = STORY_BEATS.indexOf(beat);
    for (let shown = 1; shown < beat.hops.length; shown++) {
      const partial = drawBeat(beat, orientation, beatAfter(i, shown), shown);
      expect(partial.links.flatMap(({ label }) => label?.lines ?? [])).toHaveLength(shown);
      for (const { id, label } of partial.links) {
        if (!label) continue;
        const { x, y, w, h } = drawing.links.find((link) => link.id === id)!.label!;
        expect(label).toMatchObject({ x, y, w, h });
      }
    }
  });
});

describe('the rows', () => {
  it.each(ORIENTATIONS)('are the steps that a request goes: %s', (orientation) => {
    const { tiers } = drawBeat(STORY_BEATS[0], orientation);
    for (const a of tiers)
      for (const b of tiers)
        expect(Math.sign(a.y - b.y)).toBe(Math.sign(depthOf(a.tier) - depthOf(b.tier)));
  });
});

describe('sizes on a phone', () => {
  it.each([360, 375, 390])('are 10px or more at %i px', (page) => {
    const { view } = LAYOUTS.portrait;
    expect(labelPx(page, { view, inset: 2 }, FONT)).toBeGreaterThanOrEqual(10);
  });
});

describe('colours', () => {
  it('keep all text at 4.5:1', () => {
    const { ink, inkSoft, box, plate, request, answer, old, focusPad } = COLORS;
    const pairs = [
      [ink, box],
      [inkSoft, box],
      [inkSoft, plate],
      [ink, focusPad],
      [request, plate],
      [answer, plate],
      [old, box],
      [old, focusPad],
    ];
    for (const [text, fill] of pairs)
      expect(contrast(text, fill), `${text} on ${fill}`).toBeGreaterThanOrEqual(4.5);
  });
});
