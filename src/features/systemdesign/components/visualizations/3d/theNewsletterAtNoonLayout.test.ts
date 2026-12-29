import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import type { V3 } from '../../../../../shared/components/viz/viewerCamera';
import { frameShot } from '../../../../../shared/viz3d/frameShot';
import { SCENARIO_PATHS, stateOf } from '../../../utils/theNewsletterAtNoonScenario';
import {
  DIRECTIONS,
  TIERS,
  WAITING_BLOCK,
  links3D,
  shotOf,
  tierLabels,
  tierOf,
  waitingBlock,
  type Tier,
  type TierLabel,
} from './theNewsletterAtNoonLayout';

const BEATS = SCENARIO_PATHS.flatMap((p) => p.beats);
const beat = (id: string) => BEATS.find((b) => b.id === id)!;

/** The toolbar's room, as `StoryCamera` adds it. */
const GUTTER = 44;
const framed = (id: string, w: number, h: number) => {
  const shot = shotOf(beat(id));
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
  { left, up, dx, dy }: TierLabel['hang'] = { left: 0.5, up: 0.5, dx: 0, dy: 0 }
): Rect => {
  const w = Math.max(...lines.map((l) => l.length)) * 6.75 + 10;
  const h = lines.length * 13 + 4;
  const x0 = at.x - w * left + dx;
  const y0 = at.y - h * up + dy;
  return { what, x0, x1: x0 + w, y0, y1: y0 + h };
};

/** Every label of a beat, as the viewer shows it. */
const cards = (b: (typeof BEATS)[number], px: ReturnType<typeof projector>): Rect[] => [
  ...tierLabels(b).map((l) => card(l.tier, l.lines, px(l.position), l.hang)),
  ...links3D(b).flatMap((l) => (l.label ? [card(l.id, [l.label.text], px(l.label.position))] : [])),
];

/** The parts, 0 to 1, of the points that lie under a label. */
const hidden = (points: V3[], labels: Rect[], px: ReturnType<typeof projector>) =>
  points.filter((point) => {
    const p = px(point);
    return labels.some((l) => p.x > l.x0 && p.x < l.x1 && p.y > l.y0 && p.y < l.y1);
  }).length / points.length;

const STEPS = Array.from({ length: 21 }, (_, i) => i / 20);

/** Points on the top and the front of a machine: the sides that the camera sees. */
const faces = ({ base: [x, , z], size: [w, h, d] }: Tier): V3[] =>
  STEPS.flatMap((u) =>
    STEPS.flatMap((v): V3[] => [
      [x + (u - 0.5) * w, h, z + (v - 0.5) * d],
      [x + (u - 0.5) * w, v * h, z + d / 2],
    ])
  );

const VIEWERS: [number, number][] = [
  [342, 420],
  [357, 420],
  [372, 420],
  [492, 500],
  [604, 500],
  [638, 500],
  [860, 500],
  [1117, 500],
  // Full screen: a phone, a small and a large desktop.
  [372, 633],
  [1210, 540],
  [1390, 675],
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

describe('where links end', () => {
  it('ends every link at a machine, or at the row while requests wait', () => {
    for (const b of BEATS) {
      const faces = TIERS.map((t) => {
        const { base, size } = tierOf(b, t);
        return {
          t,
          x: base[0],
          w: size[0],
          front: base[2] + size[2] / 2,
          back: base[2] - size[2] / 2,
        };
      });
      for (const { id, arc } of links3D(b)) {
        const where = `${b.id} ${id}`;
        const at = (p: V3, z: (f: (typeof faces)[number]) => number) =>
          faces.find((f) => Math.abs(z(f) - p[2]) < 1e-9 && Math.abs(p[0] - f.x) <= f.w / 2)?.t;
        const [from, to] = id.split('>');
        expect(
          at(arc.start, (f) => f.back),
          where
        ).toBe(from);
        if (to !== 'waiting')
          expect(
            at(arc.end, (f) => f.front),
            where
          ).toBe(to);
        else if (b.waiting === 0)
          expect(
            at(arc.end, (f) => f.front),
            where
          ).toBe('database');
        else {
          const last = waitingBlock(Math.ceil(b.waiting / 10) - 1);
          const front = last[2] + WAITING_BLOCK[2] / 2;
          expect(arc.end[2] - front, where).toBeGreaterThan(0);
          expect(arc.end[2] - front, where).toBeLessThan(0.2);
          // A used link points at a block, not beside the row.
          if (links3D(b).find((l) => l.id === id)!.used)
            expect(arc.end[0], where).toBeLessThanOrEqual(last[0]);
        }
      }
    }
  });
});

describe('camera and labels', () => {
  it('frames the shop as large as the spec says', () => {
    const zoom = (id: string, w: number, h: number) => Math.round(framed(id, w, h).zoom);
    expect([zoom('ordinary-morning', 342, 420), zoom('ordinary-morning', 604, 500)]).toEqual([
      32, 42,
    ]);
    expect([zoom('thursday-up', 342, 420), zoom('thursday-up', 604, 500)]).toEqual([27, 36]);
  });

  it.each(VIEWERS)('shows every machine whole in a viewer of %i × %i', (w, h) => {
    for (const b of BEATS) {
      const px = projector(b.id, w, h);
      expect(tierLabels(b).map((l) => l.tier)).toEqual(TIERS);
      for (const tier of TIERS) {
        const {
          base: [x, y, z],
          size: [sx, sy, sz],
        } = tierOf(b, tier);
        for (const dx of [-sx / 2, sx / 2])
          for (const dy of [0, sy])
            for (const dz of [-sz / 2, sz / 2]) {
              const p = px([x + dx, y + dy, z + dz]);
              const where = `${b.id}: ${tier}`;
              expect(p.x, where).toBeGreaterThan(0);
              expect(p.x, where).toBeLessThan(w - GUTTER);
              expect(p.y, where).toBeGreaterThan(42);
              // Above the hint.
              expect(p.y, where).toBeLessThan(h - 22);
            }
      }
    }
  });

  it.each(VIEWERS)('leaves the machines and the arrows free in a viewer of %i × %i', (w, h) => {
    for (const b of BEATS) {
      const px = projector(b.id, w, h);
      const labels = cards(b, px);
      for (const tier of TIERS) {
        if (stateOf(b, tier) === 'absent') continue;
        // The load balancer is six units wide and carries its own label.
        const most = tier === 'balancer' ? 0.45 : 0.03;
        const part = hidden(faces(tierOf(b, tier)), labels, px);
        expect(part, `${b.id}: ${tier}`).toBeLessThanOrEqual(most);
      }
      const row = Array.from({ length: Math.ceil(b.waiting / 10) }, (_, i) => waitingBlock(i));
      if (row.length) expect(hidden(row, labels, px), `${b.id}: row`).toBe(0);
      for (const { id, arc, used } of links3D(b)) {
        if (!used) continue;
        const along = STEPS.map((s): V3 => {
          const [a, z] = [arc.start, arc.end];
          return [a[0] + (z[0] - a[0]) * s, a[1], a[2] + (z[2] - a[2]) * s];
        });
        // Its own number may lie on it, and it passes under the load balancer's label.
        const others = labels.filter((l) => l.what !== id);
        expect(hidden(along, others, px), `${b.id}: ${id}`).toBeLessThanOrEqual(0.15);
      }
    }
  });

  it.each(VIEWERS)('keeps every label whole and apart in a viewer of %i × %i', (w, h) => {
    for (const b of BEATS) {
      const px = projector(b.id, w, h);
      const labels = cards(b, px);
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
