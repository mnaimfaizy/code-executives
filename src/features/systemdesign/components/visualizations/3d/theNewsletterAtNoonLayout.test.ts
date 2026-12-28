import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import type { V3 } from '../../../../../shared/components/viz/viewerCamera';
import { frameShot } from '../../../../../shared/viz3d/frameShot';
import { SCENARIO_PATHS } from '../../../utils/theNewsletterAtNoonScenario';
import {
  DIRECTIONS,
  TIERS,
  WAITING_BLOCK,
  links3D,
  shotOf,
  tierLabels,
  tierOf,
  waitingBlock,
} from './theNewsletterAtNoonLayout';

const BEATS = SCENARIO_PATHS.flatMap((p) => p.beats);
const beat = (id: string) => BEATS.find((b) => b.id === id)!;

/** The toolbar's room, as `StoryCamera` adds it. */
const GUTTER = 44;
const framed = (id: string, w: number, h: number) => {
  const shot = shotOf(beat(id), beat(id).shot);
  return frameShot(
    { ...shot, pad: { ...shot.pad, right: shot.pad.right + GUTTER } },
    DIRECTIONS.iso,
    w,
    h
  );
};

interface Rect {
  what: string;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}
const overlap = (a: Rect, b: Rect) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

/** Pixels from the top left corner of the viewer. */
function projector(id: string, w: number, h: number) {
  const { target, position, zoom } = framed(id, w, h);
  const cam = new THREE.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, -100, 200);
  cam.position.copy(position);
  cam.zoom = zoom;
  cam.lookAt(target);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  return (at: V3) => {
    const p = new THREE.Vector3(...at).project(cam);
    return { x: ((p.x + 1) * w) / 2, y: ((1 - p.y) * h) / 2 };
  };
}

/** 11px code font: 6.75px for a character, 13px for a line, and the card's padding and border. */
const card = (
  what: string,
  lines: string[],
  at: { x: number; y: number },
  above: boolean
): Rect => {
  const w = Math.max(...lines.map((l) => l.length)) * 6.75 + 10;
  const h = lines.length * 13 + 4;
  const y0 = above ? at.y - h : at.y - h / 2;
  return { what, x0: at.x - w / 2, x1: at.x + w / 2, y0, y1: y0 + h };
};

const VIEWERS: [number, number][] = [
  [342, 420],
  [357, 420],
  [372, 420],
  [492, 500],
  [604, 500],
  [638, 500],
  [860, 500],
  [1117, 500],
];

describe('places', () => {
  it('makes a larger database taller, and a second server wider', () => {
    const height = (id: string) => tierOf(beat(id), 'database').size[1];
    expect(height('ordinary-morning')).toBeCloseTo(0.8);
    expect(height('thursday-up')).toBeCloseTo(3.2);
    expect(tierOf(beat('no-change'), 'serverB').base[2]).toBe(
      tierOf(beat('no-change'), 'serverA').base[2]
    );
  });

  it('puts the cache and the database in the same, last row', () => {
    const z = (t: (typeof TIERS)[number]) => tierOf(beat('cache-works'), t).base[2];
    expect(z('cache')).toBe(z('database'));
    expect(Math.min(...TIERS.map(z))).toBe(z('cache'));
  });

  it('puts the row of blocks in front of the database, as wide as the machine', () => {
    const { base, size } = tierOf(beat('alarm'), 'database');
    const [first, last] = [waitingBlock(0), waitingBlock(19)];
    expect(first[2] - WAITING_BLOCK[2] / 2).toBeGreaterThan(base[2] + size[2] / 2);
    expect(first[0] - WAITING_BLOCK[0] / 2).toBeGreaterThan(base[0] - size[0] / 2);
    expect(last[0] + WAITING_BLOCK[0] / 2).toBeLessThan(base[0] + size[0] / 2);
  });
});

describe('links', () => {
  it('uses the same links as the 2D view, with the same labels', () => {
    const links = links3D(beat('second-server'));
    expect(links.filter((l) => l.used).map((l) => l.id)).toEqual([
      'visitors>balancer',
      'balancer>serverA',
      'serverA>waiting',
    ]);
    expect(links.flatMap((l) => l.label?.text ?? [])).toEqual(['100 per second', '100 per second']);
    expect(links3D(beat('alarm')).some((l) => l.id === 'visitors>serverA')).toBe(true);
  });
});

describe('camera and labels', () => {
  it('frames the shots as large as the spec says', () => {
    const zoom = (id: string, w: number, h: number) => Math.round(framed(id, w, h).zoom);
    expect([zoom('ordinary-morning', 342, 420), zoom('ordinary-morning', 604, 500)]).toEqual([
      32, 42,
    ]);
    expect([zoom('thursday-up', 342, 420), zoom('thursday-up', 604, 500)]).toEqual([27, 36]);
    expect([zoom('second-server', 342, 420), zoom('second-server', 604, 500)]).toEqual([41, 71]);
    expect([zoom('row-grows', 342, 420), zoom('row-grows', 604, 500)]).toEqual([41, 81]);
    expect([zoom('same-query', 342, 420), zoom('same-query', 604, 500)]).toEqual([41, 65]);
  });

  it.each(VIEWERS)('keeps every label whole and apart in a viewer of %i × %i', (w, h) => {
    for (const b of BEATS) {
      const px = projector(b.id, w, h);
      const inShot = tierLabels(b, b.shot);
      const labels = [
        ...inShot.map((l) => card(l.tier, l.lines, px(l.position), l.above)),
        ...links3D(b)
          .filter((l) => l.label && b.shot !== 'stores')
          .map((l) => card(l.id, [l.label!.text], px(l.label!.position), false)),
      ];
      labels.forEach((label, i) => {
        const where = `${b.id}: ${label.what}`;
        expect(label.x0, where).toBeGreaterThanOrEqual(2);
        expect(label.x1, where).toBeLessThanOrEqual(w - GUTTER);
        // Two lines of numbers at the top, the hint at the bottom.
        expect(label.y0, where).toBeGreaterThanOrEqual(42);
        expect(label.y1, where).toBeLessThanOrEqual(h - 22);
        for (const other of labels.slice(i + 1))
          expect(overlap(label, other), `${where} / ${other.what}`).toBe(false);
      });
    }
  });
});
