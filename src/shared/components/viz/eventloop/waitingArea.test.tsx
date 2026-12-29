import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import WhereACallbackWaits2D from '../../../../features/javascript/components/visualizations/2d/WhereACallbackWaits2D';
import {
  STORY_BEATS,
  waitingCallbacks,
} from '../../../../features/javascript/utils/whereACallbackWaitsStory';
import { labelPx } from '../storyLayout';
import { extentOf, regionInfo, waitingState } from './layout';

type Orientation = 'landscape' | 'portrait';
interface Rect {
  what: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

const num = (el: Element, attr: string) => Number(el.getAttribute(attr) ?? 0);
const contains = (a: Rect, b: Rect) =>
  b.x >= a.x && b.y >= a.y && b.x + b.w <= a.x + a.w && b.y + b.h <= a.y + a.h;
const overlap = (a: Rect, b: Rect) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** What a `<rect>` or a `<text>` covers, moved by its group's translate. Text is taken wide. */
function rectOf(el: Element): Rect {
  const moved = el.closest<SVGGElement>('[style*="translate"]')?.style.transform ?? '';
  const [, dx, dy] = /translate\((-?[\d.]+)px, (-?[\d.]+)px\)/.exec(moved) ?? [null, '0', '0'];
  const [x, y] = [num(el, 'x') + Number(dx), num(el, 'y') + Number(dy)];
  if (el.tagName === 'rect')
    return { what: 'rect', x, y, w: num(el, 'width'), h: num(el, 'height') };
  const size = num(el, 'font-size');
  const w = el.textContent!.length * size * 0.61;
  const left = el.getAttribute('text-anchor') === 'middle' ? x - w / 2 : x;
  return { what: el.textContent!, x: left, y: y - size * 0.8, w, h: size };
}

const draw = (i: number, orientation: Orientation) =>
  render(<WhereACallbackWaits2D beat={STORY_BEATS[i]} orientation={orientation} />);
const sizeOf = (container: HTMLElement) =>
  container.querySelector('svg')!.getAttribute('viewBox')!.split(' ').slice(2).map(Number);

describe.each(['landscape', 'portrait'] as const)('the waiting area in %s', (orientation) => {
  it.each(STORY_BEATS.map((b, i) => [b.id, i] as const))(
    'gives everything its place on %s',
    (id, i) => {
      const { container } = draw(i, orientation);
      const area = container.querySelector('[data-viz-region="waiting"]')!;
      const panel = rectOf(area.querySelector('rect')!);
      expect(container.querySelector('[data-viz-region="timers"]')).toBeNull();
      expect(area.textContent).toContain('WAITING');
      expect(area.textContent).toContain('not in a queue');

      const cards = [...container.querySelectorAll('[data-viz-waiting]')];
      expect(cards).toHaveLength(STORY_BEATS[i].waiting.length);
      const boxes = cards.map((g) => rectOf(g.querySelector('rect')!));
      const names = [...container.querySelectorAll('[data-viz-callback]')];
      expect(names.map((g) => g.textContent).sort()).toEqual(
        waitingCallbacks(STORY_BEATS[i]).sort()
      );
      const heading = [...area.querySelectorAll('text')].map(rectOf);

      boxes.forEach((box, n) => {
        expect(contains(panel, box), id).toBe(true);
        for (const other of [...boxes.slice(n + 1), ...heading]) {
          expect(overlap(box, other), `${id}: card ${n} and ${other.what}`).toBe(false);
        }
        // The lines of a card, the callback's among them, stay inside it and apart.
        const [, tag] = [...cards[n].querySelectorAll('rect')].map(rectOf);
        const lines = [
          ...[...cards[n].querySelectorAll('text:not([text-anchor])')].map(rectOf),
          ...names
            .map((g) => rectOf(g.querySelector('rect')!))
            .filter((name) => overlap(box, name)),
        ];
        lines.forEach((line, k) => {
          expect(contains(box, line), `${id}: ${line.what}`).toBe(true);
          expect(overlap(tag, line), `${id}: tag and ${line.what}`).toBe(false);
          for (const other of lines.slice(k + 1)) {
            expect(overlap(line, other), `${id}: ${line.what} and ${other.what}`).toBe(false);
          }
        });
      });
      // Every label fits its queue card too, whole.
      for (const g of container.querySelectorAll('[data-viz-entry]')) {
        expect(g.textContent).not.toContain('…');
        const card = rectOf(g.querySelector('rect')!);
        for (const t of g.querySelectorAll('text:not([text-anchor])')) {
          expect(contains(card, rectOf(t)), t.textContent!).toBe(true);
        }
      }
      for (const t of container.querySelectorAll('text')) {
        expect(num(t, 'font-size')).toBeGreaterThanOrEqual(11);
      }
    }
  );

  it('keeps one size on every beat', () => {
    const sizes = STORY_BEATS.map((_, i) => sizeOf(draw(i, orientation).container));
    for (const size of sizes) expect(size).toEqual(sizes[0]);
  });
});

describe('the size of the drawing', () => {
  it('is readable on a desktop page, as wide as the Event Loop story’s', () => {
    const [width, height] = sizeOf(draw(0, 'landscape').container);
    expect(width).toBe(818);
    expect(height).toBeLessThanOrEqual(410);
    expect(labelPx(1280, { view: { width, height }, inset: 18 })).toBeGreaterThanOrEqual(10);
    expect(labelPx(1024, { view: { width, height }, inset: 2 })).toBeCloseTo(8.86, 2);
  });

  it('is readable on a phone and shows all four regions at once', () => {
    const [width, height] = sizeOf(draw(0, 'portrait').container);
    expect(width).toBe(444);
    expect(height).toBeLessThanOrEqual(600);
    expect(labelPx(390, { view: { width, height }, inset: 2 })).toBeGreaterThanOrEqual(10);
    expect(labelPx(360, { view: { width, height }, inset: 2 })).toBeGreaterThanOrEqual(9);
  });
});

describe('what the waiting area shows', () => {
  const at = (id: string) => STORY_BEATS.findIndex((b) => b.id === id);
  const card = (root: ParentNode, id: string) => root.querySelector(`[data-viz-waiting="${id}"]`)!;

  it('names the keeper of each callback, and says that the request holds none', () => {
    const { container } = draw(at('script-ends'), 'landscape');
    expect(card(container, 'timer').textContent).toContain('kept by the browser');
    expect(card(container, 'timer').textContent).toContain('COUNTING');
    expect(card(container, 'request').textContent).toContain('no callback here');
    expect(card(container, 'promise').textContent).toContain('kept by the promise');
    expect(card(container, 'promise').textContent).not.toContain('no callback here');
    expect(card(container, 'button').textContent).toContain('kept by the button');
    for (const g of container.querySelectorAll('[data-viz-waiting]')) {
      expect(g.querySelector('rect')!.getAttribute('stroke-dasharray')).toBeTruthy();
    }
    expect(container.querySelector('[data-viz-link="request.settles"]')).not.toBeNull();
  });

  it('draws an item that has done its part without callback and keeper', () => {
    const { container } = draw(at('response-arrives'), 'landscape');
    const text = card(container, 'request').textContent!;
    expect(text).toContain('ANSWERED');
    expect(text).not.toContain('no callback here');
    expect(text).not.toContain('kept by');
  });

  it('moves a callback from its card to a queue as one element', () => {
    const { container, rerender } = draw(at('script-ends'), 'landscape');
    const before = container.querySelector('[data-viz-callback="onTimeout"]')!;
    rerender(<WhereACallbackWaits2D beat={STORY_BEATS[at('timer-ends')]} />);
    const after = container.querySelector('[data-viz-entry="onTimeout"]')!;
    expect(after).toBe(before);
    expect(after.getAttribute('data-viz-in')).toBe('tasks');
    expect(after.getAttribute('class')).toContain('el-move');
  });

  it('leaves the listener on the button while its call is on the stack', () => {
    const { container } = draw(at('click-runs'), 'portrait');
    expect(container.querySelector('[data-viz-callback="onClick"]')).not.toBeNull();
    const frame = container.querySelector('[data-viz-entity="frame"]')!;
    expect(frame.textContent).toContain('onClick()');
    expect(frame.textContent).toContain('TASK');
  });

  it('writes a browser’s own task in the normal font, and a callback in the code font', () => {
    const label = (id: string, entry: string) =>
      draw(at(id), 'landscape').container.querySelector(`[data-viz-entry="${entry}"] text`)!;
    expect(label('response-arrives', 'response-task').getAttribute('font-family')).toBeNull();
    expect(label('click-arrives', 'click-task').getAttribute('font-family')).toBeNull();
    expect(label('promise-fulfilled', 'onResponse').getAttribute('font-family')).toContain('mono');
  });

  it('gives the area no number and no head, and counts its rows only where it exists', () => {
    expect(regionInfo('waiting')).toMatchObject({ order: null, headTag: null, role: null });
    expect(extentOf(STORY_BEATS).waiting).toBe(4);
    expect(extentOf([{ frames: [], objects: [] }])).not.toHaveProperty('waiting');
    expect(waitingState({ kind: 'element', state: 'waiting' })).toBe('listening');
  });
});
