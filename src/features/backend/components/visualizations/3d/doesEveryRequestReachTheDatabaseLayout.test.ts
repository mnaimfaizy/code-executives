import { describe, expect, it } from 'vitest';
import {
  STORY_BEATS,
  TIERS,
  beatAfter,
  depthOf,
  type StoryBeat,
} from '../../../utils/doesEveryRequestReachTheDatabaseStory';
import { apart, runsThrough, type Box, type Point } from '../../../../../test/drawing';
import { frameShot } from '../../../../../shared/viz3d/frameShot';
import type { V3 } from '../../../../../shared/components/viz/viewerCamera';
import {
  BLOCKS,
  DIRECTIONS,
  HEAD,
  SHOTS,
  counterText,
  linkLabelsOf,
  sceneLinksOf,
  tierLabelsOf,
  type SceneLabel,
} from './doesEveryRequestReachTheDatabaseLayout';

/** The viewer on a phone (360 to 390px wide pages), and on wider pages. */
const VIEWERS = [
  [342, 420],
  [357, 420],
  [372, 420],
  [492, 500],
  [597, 500],
  [604, 500],
  [606, 500],
  [860, 500],
  [1115, 500],
] as const;
/** What `StoryCamera` adds to a shot's right padding. */
const TOOLBAR = 44;
/** A character of the 11px code font, on the safe side. */
const CHAR = 6.75;

/** The standing hint, in the bottom left corner. */
const hintBox = (height: number): Box => ({ x: 12, y: height - 25, w: 300, h: 17 });
/** The counter, at the top left: one line, `px-2 py-1` and a border of 1px. */
const counterBox = (beat: StoryBeat): Box => ({
  x: 8,
  y: 8,
  w: counterText(beat).length * CHAR + 18,
  h: 26,
});

/** A label's card: `leading-[13px]`, `px-0.5`, a border of 1px, and `py-0.5` on a tier. */
const cardSize = ({ id, lines, pending }: SceneLabel) => ({
  w: Math.max(...lines.map(({ text }) => text.length)) * CHAR + 6,
  h: (lines.length + pending) * 13 + (id.includes('-') ? 2 : 6),
});

/** Screen position (px, y down) of a world point, in the beat's shot. */
function projector(beat: StoryBeat, width: number, height: number) {
  const shot = SHOTS[beat.shot];
  const pad = { ...shot.pad, right: shot.pad.right + TOOLBAR };
  const { target, position, zoom } = frameShot({ ...shot, pad }, DIRECTIONS.iso!, width, height);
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

describe.each(cases)('the 3D view of %s', (_, beat, width, height) => {
  const project = projector(beat, width, height);
  const cardOf = (label: SceneLabel): [string, Box] => {
    const { x, y } = project(label.position);
    const { w, h } = cardSize(label);
    return [label.id, { x: x - label.left * w, y: y - h / 2, w, h }];
  };
  const tiers = tierLabelsOf(beat).map(cardOf);
  const links = linkLabelsOf(beat).map(cardOf);
  const all = [...tiers, ...links];

  it(`keeps its labels in ${width} x ${height}, clear of the counter, the hint and the toolbar`, () => {
    for (const [name, box] of all) {
      expect(box.x, name).toBeGreaterThanOrEqual(2);
      expect(box.y, name).toBeGreaterThanOrEqual(2);
      expect(box.x + box.w, name).toBeLessThanOrEqual(width - TOOLBAR);
      expect(box.y + box.h, name).toBeLessThanOrEqual(height - 2);
      expect(apart(box, hintBox(height)), name).toBe(true);
      expect(apart(box, counterBox(beat)), name).toBe(true);
    }
  });

  it('puts no label on another', () => {
    all.forEach(([a, boxA], i) =>
      all.slice(i + 1).forEach(([b, boxB]) => expect(apart(boxA, boxB), `${a}, ${b}`).toBe(true))
    );
  });

  it('runs no used link behind the label of another tier, or of another link', () => {
    for (const { id, arrows } of sceneLinksOf(beat))
      for (const { start, end } of arrows)
        for (const [name, box] of all)
          if (name !== id && !id.split('-').includes(name))
            expect(runsThrough(project(start), project(end), box), `${id}, ${name}`).toBe(false);
  });

  it('covers no arrowhead with a label', () => {
    for (const { id, arrows } of sceneLinksOf(beat))
      for (const { start, end } of arrows) {
        const [from, tip] = [project(start), project(end)];
        const length = Math.hypot(...end.map((v, i) => v - start[i]));
        const back = {
          x: tip.x + ((from.x - tip.x) * HEAD.length) / length,
          y: tip.y + ((from.y - tip.y) * HEAD.length) / length,
        };
        for (const [name, box] of all)
          expect(runsThrough(back, tip, box), `${id}, ${name}`).toBe(false);
      }
  });

  it('leaves both ends of a link free above and below its label', () => {
    for (const [id, box] of links) {
      const { start, end } = sceneLinksOf(beat).find((link) => link.id === id)!;
      const [front, back] = [project(start), project(end)];
      expect(runsThrough(front, back, box), id).toBe(true);
      expect(front.y - (box.y + box.h), id).toBeGreaterThanOrEqual(8);
      expect(box.y - back.y, id).toBeGreaterThanOrEqual(8);
    }
  });
});

describe('the 3D scene', () => {
  const beatOf = (id: string) => STORY_BEATS.find((beat) => beat.id === id)!;
  const texts = (labels: SceneLabel[]) =>
    Object.fromEntries(labels.map(({ id, lines }) => [id, lines.map(({ text }) => text)]));

  it('puts each step the same distance further back', () => {
    for (const tier of TIERS) expect(BLOCKS[tier].z).toBeCloseTo(4.8 - 3.2 * depthOf(tier));
  });

  it('ends every arrow where no block hides its head', () => {
    // From the iso direction, a block hides what is lower than its top edge right behind it
    for (const beat of STORY_BEATS)
      for (const { id, arrows } of sceneLinksOf(beat)) {
        const [upper] = TIERS.filter((tier) => id.startsWith(`${tier}-`));
        for (const { kind, end } of arrows)
          if (kind === 'answer') expect(end[1], id).toBe(BLOCKS[upper].size[1]);
      }
  });

  it('says the same words as 2D, with the counter over the scene', () => {
    const beat = beatOf('price-change');
    expect(texts(tierLabelsOf(beat))).toEqual({
      client: ['client: the shop', 'waits'],
      balancer: ['load balancer'],
      serverA: ['server A', 'runs changePrice'],
      serverB: ['server B', 'idle'],
      cache: ['shared cache', 'product:42 (old)', '1000, 40 s left'],
      database: ['database', 'product 42: 900'],
    });
    expect(counterText(beat)).toBe('database reads: 1 · time: 20 s');
    expect(
      tierLabelsOf(beat)
        .filter(({ old }) => old)
        .map(({ id }) => id)
    ).toEqual(['cache']);
  });

  it('points a request up, away from the client, and an answer down', () => {
    expect(texts(linkLabelsOf(beatOf('refill')))).toEqual({
      'client-balancer': ['1 ↑ GET /products/42', '9 ↓ 200, price 900'],
      'balancer-serverB': ['2 ↑ GET /products/42', '8 ↓ 200, price 900'],
      'serverB-cache': ['3 ↑ get product:42', '4 ↓ nothing', '7 ↑ store 900, 60 s'],
      'serverB-database': ['5 ↑ read product', '6 ↓ 900'],
    });
    for (const beat of STORY_BEATS)
      for (const { arrows } of sceneLinksOf(beat))
        for (const { kind, start, end } of arrows)
          expect(Math.sign(end[2] - start[2])).toBe(kind === 'request' ? -1 : 1);
  });

  it('shows only the labels of the tiers in the shot', () => {
    expect(Object.keys(texts(tierLabelsOf(beatOf('pick-a'))))).toEqual([
      'client',
      'balancer',
      'serverA',
      'serverB',
    ]);
    expect(Object.keys(texts(tierLabelsOf(beatOf('miss'))))).toEqual([
      'serverA',
      'serverB',
      'cache',
      'database',
    ]);
    const most = Math.max(
      ...STORY_BEATS.map((beat) => tierLabelsOf(beat).length + linkLabelsOf(beat).length)
    );
    expect(most).toBe(10);
  });

  it('keeps an arrow and a card in place while the other hops appear', () => {
    const beat = beatOf('refill');
    const i = STORY_BEATS.indexOf(beat);
    const full = sceneLinksOf(beat).flatMap(({ id, arrows }) =>
      arrows.map((arrow) => ({ id, ...arrow }))
    );
    for (let shown = 1; shown <= 9; shown++) {
      const now = sceneLinksOf(beat, beatAfter(i, shown), shown);
      for (const { id, arrows } of now)
        for (const arrow of arrows) expect(full).toContainEqual({ id, ...arrow });
      for (const label of linkLabelsOf(beat, shown)) {
        const last = linkLabelsOf(beat).find(({ id }) => id === label.id)!;
        expect(label.lines.length + label.pending).toBe(last.lines.length);
      }
    }
  });
});
