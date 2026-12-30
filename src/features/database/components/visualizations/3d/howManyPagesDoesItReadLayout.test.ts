import { describe, expect, it } from 'vitest';
import { STORY_BEATS, type StoryBeat } from '../../../utils/howManyPagesDoesItReadStory';
import { apart, runsThrough, type Box, type Point } from '../../../../../test/drawing';
import { frameShot } from '../../../../../shared/viz3d/frameShot';
import type { V3 } from '../../../../../shared/components/viz/viewerCamera';
import {
  HEAD,
  ISO,
  SMALL_HEAD,
  SHOTS,
  barsOf,
  captionsOf,
  labelsOf,
  linksOf,
  pageBox,
} from './howManyPagesDoesItReadLayout';

/** The viewer on a phone (360 to 390px wide pages), and on wider pages. */
const VIEWERS = [
  [342, 420],
  [357, 420],
  [372, 420],
  [492, 500],
  [597, 500],
  [604, 500],
  [860, 500],
] as const;
/** What `StoryCamera` adds to a shot's right padding. */
const TOOLBAR = 44;
/** The counter's box, in the top left corner: two lines. */
const COUNTER: Box = { x: 8, y: 8, w: 122, h: 44 };

/** The standing hint, in the bottom left corner. */
const hintBox = (height: number): Box => ({ x: 12, y: height - 25, w: 300, h: 17 });

/** A label's card: 11px code font, `leading-[13px]`, `px-0.5 py-0.5` and a border of 1px. */
const cardSize = (lines: string[]) => ({
  w: Math.max(...lines.map((text) => text.length)) * 6.63 + 6,
  h: lines.length * 13 + 6,
});

/** Screen position (px, y down) of a world point, in the beat's shot. */
function projector(beat: StoryBeat, width: number, height: number) {
  const shot = SHOTS[beat.shot];
  const pad = { ...shot.pad, right: shot.pad.right + TOOLBAR };
  const { target, position, zoom } = frameShot({ ...shot, pad }, ISO, width, height);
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

const cases = VIEWERS.flatMap(([w, h]) =>
  STORY_BEATS.map((beat): [string, StoryBeat, number, number] => [beat.id, beat, w, h])
);

describe.each(cases)('the 3D labels of %s', (_, beat, width, height) => {
  const project = projector(beat, width, height);
  const labels = labelsOf(beat).map(({ id, position, anchor, lines }): [string, Box] => {
    const { x, y } = project(position);
    const { w, h } = cardSize(lines.map((line) => line.text));
    return [id, anchor === 'centre' ? { x: x - w / 2, y: y - h / 2, w, h } : { x, y: y - h, w, h }];
  });
  const captions = captionsOf(beat).map(({ id, position }): [string, Box] => [
    id,
    { ...project(position), w: id.length * 10.5, h: 17 },
  ]);
  const all = [...labels, ...captions];

  it(`stay in a viewer of ${width} x ${height}, clear of the counter, the hint and the toolbar`, () => {
    for (const [name, box] of all) {
      expect(box.x, name).toBeGreaterThanOrEqual(2);
      expect(box.y, name).toBeGreaterThanOrEqual(2);
      expect(box.x + box.w, name).toBeLessThanOrEqual(width - TOOLBAR);
      expect(box.y + box.h, name).toBeLessThanOrEqual(height - 2);
      if (!beat.growth) expect(apart(box, COUNTER), name).toBe(true);
      expect(apart(box, hintBox(height)), name).toBe(true);
    }
  });

  it('do not cover each other', () => {
    all.forEach(([a, boxA], i) =>
      all.slice(i + 1).forEach(([b, boxB]) => expect(apart(boxA, boxB), `${a}, ${b}`).toBe(true))
    );
  });

  it('do not cover the way to another page', () => {
    for (const { link, start, mid, end } of linksOf(beat).filter(({ link: l }) => l.followed)) {
      const [a, m, b] = [start, mid, end].map(project);
      // A curve is close to two straight parts through its middle
      const top = { x: (a.x + 2 * m.x + b.x) / 4, y: (a.y + 2 * m.y + b.y) / 4 };
      for (const [name, box] of all)
        if (name !== link.from && name !== link.to)
          for (const [from, to] of [
            [a, top],
            [top, b],
          ])
            expect(runsThrough(from, to, box), `${link.id}, ${name}`).toBe(false);
    }
  });

  it('leave room for every arrow', () => {
    for (const { link, start, mid, end } of linksOf(beat)) {
      const low = start.map((v, i) => (v + 2 * mid[i] + end[i]) / 4) as V3;
      for (const { x, y } of [start, low, end].map(project)) {
        expect(x, link.id).toBeGreaterThanOrEqual(2);
        expect(x, link.id).toBeLessThanOrEqual(width - TOOLBAR);
        expect(y, link.id).toBeGreaterThanOrEqual(2);
        expect(y, link.id).toBeLessThanOrEqual(height - 4);
      }
    }
  });

  it('do not cover the head of an arrow', () => {
    for (const { link, start, mid, end } of linksOf(beat)) {
      const head = link.followed ? HEAD : SMALL_HEAD;
      const from = link.followed ? mid : start;
      const length = Math.hypot(...end.map((v, i) => v - from[i]));
      const back = end.map((v, i) => v + ((from[i] - v) * head.length) / length) as V3;
      for (const [name, box] of all)
        expect(runsThrough(project(back), project(end), box), `${link.id}, ${name}`).toBe(false);
    }
  });
});

describe('the 3D scene', () => {
  it('has the labels of the spec', () => {
    const texts = Object.fromEntries(
      STORY_BEATS.map((beat) => [
        beat.id,
        labelsOf(beat).map(({ lines }) => lines.map((line) => line.text).join(' ')),
      ])
    );
    const bare = Array.from({ length: 12 }, (_, i) => `p${i + 1}`);
    expect(texts['table-pages']).toEqual(bare);
    expect(texts['first-match']).toEqual(['p1 132 125 111', ...bare.slice(1)]);
    expect(texts['full-scan'][11]).toBe('p12 126 110 121');
    expect(texts['create-index']).toEqual(bare);
    expect(texts['top-page']).toEqual(['101 119']);
    expect(texts['middle-page']).toEqual(['101 119', '119 125 131']);
    expect(texts.location).toEqual(['101 119', '119 125 131', '125 p1', ...bare]);
    expect(texts['fetch-row']).toEqual([
      '101 119',
      '119 125 131',
      '125 p1',
      'p1 132 125 111',
      ...bare.slice(1),
    ]);
    expect(texts.range).toEqual(['101 119', '101 107 113', '118', '119–124', '125']);
    expect(texts['scan-wins'].slice(5)).toEqual([
      'p1 125',
      'p2',
      'p3 124',
      'p4 123',
      'p5',
      'p6 120',
      'p7 122',
      'p8',
      'p9 119',
      'p10 118',
      'p11',
      'p12 121',
    ]);
    expect(texts.growth).toEqual([
      '36 rows: scan 12, lookup 4',
      '108 rows: scan 36, lookup 5',
      '324 rows: scan 108, lookup 6',
    ]);
    const counts = STORY_BEATS.map((beat) => labelsOf(beat).length + captionsOf(beat).length);
    expect(Math.max(...counts)).toBe(19);
  });

  it('gives every page its own place, and each level its own height', () => {
    const [last] = STORY_BEATS.filter((beat) => beat.id === 'scan-wins');
    const ids = [
      ...last.table.map((page) => page.id),
      last.index!.top.id,
      ...last.index!.middle.map((page) => page.id),
      ...last.index!.bottom.map((page) => page.id),
    ];
    const boxes = ids.map(pageBox);
    boxes.forEach(([amin, amax], i) =>
      boxes
        .slice(i + 1)
        .forEach(([bmin, bmax]) =>
          expect([0, 1, 2].some((k) => amax[k] <= bmin[k] || bmax[k] <= amin[k])).toBe(true)
        )
    );
    const floor = (id: string) => pageBox(id)[0][1];
    expect(floor('table.1')).toBe(0);
    expect(floor('bottom.1')).toBeLessThan(floor('middle.1'));
    expect(floor('middle.1')).toBeLessThan(floor('top'));
  });

  it('draws the bars to one scale', () => {
    const growth = STORY_BEATS[STORY_BEATS.length - 1];
    const lengths = barsOf(growth).map(({ box: [min, max] }) => max[0] - min[0]);
    const pages = growth.growth!.flatMap(({ scan, lookup }) => [scan, lookup]);
    for (const [i, length] of lengths.entries())
      expect(length / pages[i]).toBeCloseTo(lengths[0] / pages[0]);
  });
});
