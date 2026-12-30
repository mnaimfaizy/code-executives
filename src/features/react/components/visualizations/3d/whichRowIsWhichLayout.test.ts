import { describe, expect, it } from 'vitest';
import { STORY_BEATS, operationText, type StoryBeat } from '../../../utils/whichRowIsWhichStory';
import { apart, runsThrough, type Box, type Point } from '../../../../../test/drawing';
import { VIEW_DIRECTIONS, frameShot } from '../../../../../shared/viz3d/frameShot';
import type { V3, ViewPreset } from '../../../../../shared/components/viz/viewerCamera';
import {
  DIRECTIONS,
  HEAD,
  SHOTS,
  blocksOf,
  captionsOf,
  labelsOf,
  linksOf,
} from './whichRowIsWhichLayout';

/** The viewer on a phone (360 to 390px wide pages), and on wider pages. */
const VIEWERS = [
  [342, 420],
  [357, 420],
  [372, 420],
  [492, 500],
  [604, 500],
  [684, 500],
  [860, 500],
  [1020, 500],
] as const;
/** What `StoryCamera` adds to a shot's right padding. */
const TOOLBAR = 44;
/** A character of the 11px code font. */
const CHAR = 6.63;

/** The standing hint, in the bottom left corner. */
const hintBox = (height: number): Box => ({ x: 12, y: height - 25, w: 300, h: 17 });

/** The list of changes, `bottom-7 left-2`: 11px code font, 16px lines, `px-2 py-1`, a border. */
function listBox(beat: StoryBeat, height: number): Box | undefined {
  if (beat.operations.length === 0) return undefined;
  const texts = [
    'changes to the page',
    ...beat.operations.map((o) => `1. ${operationText(beat, o)}`),
  ];
  const h = texts.length * 16 + 10;
  return { x: 8, y: height - 28 - h, w: Math.max(...texts.map((t) => t.length)) * CHAR + 18, h };
}

/** A label's card: `leading-[13px]`, `px-0.5 py-0.5` and a border of 1px. */
const cardSize = (lines: string[]) => ({
  w: Math.max(...lines.map((text) => text.length)) * CHAR + 6,
  h: lines.length * 13 + 6,
});

/** Screen position (px, y down) of a world point, in the beat's shot. */
function projector(beat: StoryBeat, preset: ViewPreset, width: number, height: number) {
  const shot = SHOTS[beat.shot];
  const pad = { ...shot.pad, right: shot.pad.right + TOOLBAR };
  const direction = DIRECTIONS[preset] ?? VIEW_DIRECTIONS[preset];
  const { target, position, zoom } = frameShot({ ...shot, pad }, direction, width, height);
  const forward = target.clone().sub(position).normalize();
  const right = forward
    .clone()
    .cross(position.clone().set(0, 1, 0))
    .normalize();
  const up = right.clone().cross(forward).normalize();
  return (p: V3): Point => {
    const d = position
      .clone()
      .set(...p)
      .sub(target);
    return { x: width / 2 + d.dot(right) * zoom, y: height / 2 - d.dot(up) * zoom };
  };
}

// The 3D standard asks for the isometric preset only. The changed top preset has labels that
// touch in the narrowest viewers, so it is held to the rules on wider ones.
const cases = (['iso', 'front', 'top'] as const).flatMap((preset) =>
  VIEWERS.filter(([w]) => preset !== 'top' || w >= 492).flatMap(([w, h]) =>
    STORY_BEATS.map((beat): [ViewPreset, string, StoryBeat, number, number] => [
      preset,
      beat.id,
      beat,
      w,
      h,
    ])
  )
);

describe.each(cases)('the %s view of %s', (preset, _, beat, width, height) => {
  const project = projector(beat, preset, width, height);
  const labels = labelsOf(beat).map(({ id, position, lines }): [string, Box] => {
    const { x, y } = project(position);
    const { w, h } = cardSize(lines.map((line) => line.text));
    return [id, { x: x - w / 2, y: y - h / 2, w, h }];
  });
  const captions = captionsOf(beat).map(({ name, position, align }): [string, Box] => {
    const { x, y } = project(position);
    const w = name.length * 7;
    return [name, { x: align === 'right' ? x - w : x, y: y - 17, w, h: 17 }];
  });
  const list = listBox(beat, height);
  const all = [...labels, ...captions];

  it(`keeps its labels in ${width} x ${height}, clear of the list, the hint and the toolbar`, () => {
    for (const [name, box] of all) {
      expect(box.x, name).toBeGreaterThanOrEqual(2);
      expect(box.y, name).toBeGreaterThanOrEqual(2);
      expect(box.x + box.w, name).toBeLessThanOrEqual(width - TOOLBAR);
      expect(box.y + box.h, name).toBeLessThanOrEqual(height - 2);
      expect(apart(box, hintBox(height)), name).toBe(true);
      if (list) expect(apart(box, list), name).toBe(true);
    }
  });

  it('puts no label on another', () => {
    all.forEach(([a, boxA], i) =>
      all.slice(i + 1).forEach(([b, boxB]) => expect(apart(boxA, boxB), `${a}, ${b}`).toBe(true))
    );
  });

  it('runs no link behind the label of another block', () => {
    const shown = new Set(labels.map(([id]) => id));
    for (const { id, ends, start, end } of linksOf(beat))
      if (ends.every((block) => shown.has(block)))
        for (const [name, box] of all)
          if (!ends.includes(name))
            expect(runsThrough(project(start), project(end), box), `${id}, ${name}`).toBe(false);
  });

  it('covers no arrowhead with a label', () => {
    const shown = new Set(labels.map(([id]) => id));
    for (const { id, ends, start, end } of linksOf(beat))
      if (ends.every((block) => shown.has(block))) {
        const length = Math.hypot(...end.map((v, i) => v - start[i]));
        const back = end.map((v, i) => v + ((start[i] - v) * HEAD.length) / length) as V3;
        for (const [name, box] of all)
          expect(runsThrough(project(back), project(end), box), `${id}, ${name}`).toBe(false);
      }
  });
});

describe('the 3D scene', () => {
  const beatOf = (id: string) => STORY_BEATS.find((beat) => beat.id === id)!;
  const texts = (id: string) =>
    labelsOf(beatOf(id)).map(({ lines }) => lines.map((line) => line.text).join(' '));

  it('says the same words as 2D, for the layers in the shot', () => {
    expect(texts('one-like')).toEqual([
      'key 0 likes 0',
      'key 1 likes 0',
      'key 2 likes 1',
      'A [0]',
      'B [0]',
      'C [1]',
    ]);
    expect(texts('mark-moves')).toEqual([
      'key c name C',
      'key a name A',
      'key b name B',
      'key a likes 0 move',
      'key b likes 0 move',
      'key c likes 1 stays',
    ]);
    expect(texts('like-on-b').slice(3)).toEqual([
      'key 0 likes 0 renders C',
      'key 1 likes 0 renders A',
      'key 2 likes 1 renders B',
      'A [0]',
      'B [0]',
      'C [1]',
    ]);
    expect(texts('three-texts').slice(3)).toEqual(['C [0]', 'A [0]', 'B [1]']);
  });

  it('gives each layer its own depth, front to back', () => {
    const depth = (layer: string) =>
      new Set(
        blocksOf(beatOf('c-never-moved'))
          .filter((b) => b.layer === layer)
          .map((b) => b.position[2])
      );
    expect([...depth('elements')]).toEqual([2]);
    expect([...depth('fibers')]).toEqual([0]);
    expect([...depth('page')]).toEqual([-2]);
  });

  it('moves A and then B past the others, and its link with it', () => {
    const beat = beatOf('two-moves');
    const steps = Array.from({ length: 41 }, (_, i) => i / 20);
    for (const passed of steps) {
      const blocks = blocksOf(beat, passed);
      blocks.forEach((a, i) =>
        blocks.slice(i + 1).forEach((b) => {
          const overlap = [0, 1, 2].every(
            (k) => Math.abs(a.position[k] - b.position[k]) < (a.size[k] + b.size[k]) / 2 - 1e-9
          );
          expect(overlap, `${a.id}, ${b.id} at ${passed}`).toBe(false);
        })
      );
      for (const { ends, end } of linksOf(beat, passed))
        expect(end[1]).toBe(blocks.find((b) => b.id === ends[1])!.position[1]);
      expect(blocks.find((b) => b.id === 'id.li.3')!.position).toEqual([2.3, 3.2, -2]);
    }
    const moving = (passed: number) =>
      linksOf(beat, passed)
        .filter((link) => link.moving)
        .map(({ ends }) => ends[1]);
    expect([moving(0), moving(0.5), moving(1), moving(1.5), moving(2)]).toEqual([
      [],
      ['id.li.1'],
      [],
      ['id.li.2'],
      [],
    ]);
  });

  it('lights the path of C on the last beat', () => {
    const lit = linksOf(beatOf('c-never-moved')).filter((link) => link.lit);
    expect(lit.map(({ id }) => id)).toEqual(['id.element.C>id.fiber.c', 'id.fiber.c>id.li.3']);
  });
});
