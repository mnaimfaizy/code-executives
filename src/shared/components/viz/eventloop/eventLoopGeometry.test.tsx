import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import type { QueueEntry, Snapshot, StackFrame } from '../../../snapshot';
import EventLoopView2D from './EventLoopView2D';
import { eventLoopDrawing } from './eventLoopGeometry';
import { extentOf, type EventLoopRegion } from './layout';
import type { EventLoopViewProps } from './types';
import { labelPx } from '../storyLayout';
import { STORY_BEATS } from '../../../../features/javascript/utils/eventLoopStory';
import { STORY_EXTENT, drawingOf } from '../../../../features/javascript/utils/eventLoopStoryView';

interface Rect {
  what: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

const contains = (a: Rect, b: Rect) =>
  b.x >= a.x && b.y >= a.y && b.x + b.w <= a.x + a.w && b.y + b.h <= a.y + a.h;
const overlap = (a: Rect, b: Rect) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

const num = (el: Element, attr: string) => Number(el.getAttribute(attr) ?? 0);

/** What a `<rect>` or a `<text>` covers, moved by its card's translate. Text is taken wide. */
function rectOf(el: Element): Rect {
  const moved = el.closest<SVGGElement>('[data-viz-entry]')?.style.transform ?? '';
  const [, dx, dy] = /translate\((-?[\d.]+)px, (-?[\d.]+)px\)/.exec(moved) ?? [null, '0', '0'];
  const [x, y] = [num(el, 'x') + Number(dx), num(el, 'y') + Number(dy)];
  if (el.tagName === 'rect')
    return { what: 'rect', x, y, w: num(el, 'width'), h: num(el, 'height') };
  const size = num(el, 'font-size');
  const text = el.textContent!;
  const w = text.length * (size * 0.61 + num(el, 'letter-spacing'));
  const left = el.getAttribute('text-anchor') === 'middle' ? x - w / 2 : x;
  return { what: text, x: left, y: y - size * 0.8, w, h: size };
}

/** Draws in portrait and checks that everything has its own place; returns the drawing's size. */
function checkPortrait(props: Omit<EventLoopViewProps, 'label'>, name: string): number[] {
  const { container, unmount } = render(
    <EventLoopView2D {...props} orientation="portrait" label={name} />
  );
  const svg = container.querySelector('svg')!;
  const [, , width, height] = svg.getAttribute('viewBox')!.split(' ').map(Number);
  const canvas: Rect = { what: 'canvas', x: 0, y: 0, w: width, h: height };

  const panels = new Map<string, Rect>();
  const items = new Map<string, Rect[]>();
  for (const g of svg.querySelectorAll('[data-viz-region]')) {
    const region = g.getAttribute('data-viz-region')!;
    panels.set(region, rectOf(g.querySelector('rect')!));
    // Caption, note, order number, "empty" and "+N more"
    items.set(region, [...g.querySelectorAll('text')].map(rectOf));
  }
  const tags: [string, Rect][] = [];
  for (const g of svg.querySelectorAll('[data-viz-label]')) {
    const region = g.getAttribute('data-viz-in') ?? 'stack';
    const [card, ...others] = [...g.querySelectorAll('rect')].map(rectOf);
    items.get(region)!.push({ ...card, what: g.textContent! });
    for (const tag of others) tags.push([region, { ...tag, what: `tag of ${g.textContent}` }]);
    // Its text stays inside the card or the frame, and a tag does not cover it
    for (const text of [...g.querySelectorAll('text:not([text-anchor])')].map(rectOf)) {
      expect(contains(card, text), `${name}: ${text.what}`).toBe(true);
      for (const tag of others) expect(overlap(tag, text), `${name}: ${text.what}`).toBe(false);
    }
  }

  const regions = [...panels];
  regions.forEach(([a, rect], i) => {
    expect(contains(canvas, rect), `${name}: ${a}`).toBe(true);
    for (const [b, other] of regions.slice(i + 1)) {
      expect(overlap(rect, other), `${name}: ${a} and ${b}`).toBe(false);
    }
  });
  for (const [region, own] of items) {
    own.forEach((item, i) => {
      expect(contains(panels.get(region)!, item), `${name}: ${item.what} in ${region}`).toBe(true);
      for (const other of own.slice(i + 1)) {
        expect(overlap(item, other), `${name}: ${item.what} and ${other.what}`).toBe(false);
      }
    });
  }
  for (const [region, tag] of tags) {
    expect(contains(panels.get(region)!, tag), `${name}: ${tag.what}`).toBe(true);
    // A tag sits on its own card's top edge: it may touch that one and nothing else
    const touched = items.get(region)!.filter((item) => overlap(item, tag));
    expect(touched, `${name}: ${tag.what}`).toHaveLength(1);
  }
  unmount();
  return [width, height];
}

const entries = (n: number, prefix: string, source: QueueEntry['source']): QueueEntry[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `${prefix}${i}`,
    label: 'setInterval callback',
    source,
    delay: 1000,
  }));
const frames = (n: number): StackFrame[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `f${i}`,
    name: `f${i}()`,
    slots: Array.from({ length: i % 3 }, (_, s) => ({ name: `v${s}`, value: '1' })),
  }));
const snapshotOf = (f: number, micro: number, tasks: number, timers: number): Snapshot => ({
  frames: frames(f),
  objects: [],
  microtasks: entries(micro, 'm', 'promise'),
  tasks: entries(tasks, 't', 'timeout'),
  timers: entries(timers, 'x', 'interval'),
});

describe('the portrait drawing of the Event Loop story', () => {
  const sizes = STORY_BEATS.map((beat) => checkPortrait(drawingOf(beat), beat.id));

  it('gives everything on every beat its own place, in one size of drawing', () => {
    // checkPortrait has checked each beat above
    expect(sizes).toHaveLength(STORY_BEATS.length);
    for (const size of sizes) expect(size).toEqual(sizes[0]);
    expect(sizes[0]).toEqual([444, 424]);
  });

  it('draws 12-unit labels at 10px on a 390px page and at 9px on a 360px one', () => {
    const [width, height] = sizes[0];
    expect(labelPx(390, { view: { width, height }, inset: 2 })).toBeGreaterThanOrEqual(10);
    expect(labelPx(360, { view: { width, height }, inset: 2 })).toBeGreaterThanOrEqual(9);
  });

  it('stands the regions two by two, in the order the loop takes work', () => {
    for (const beat of STORY_BEATS) {
      const { regions } = eventLoopDrawing(beat, STORY_EXTENT, 'portrait');
      const at = (region: EventLoopRegion) => regions.get(region)!;
      expect([...regions.keys()]).toEqual(['stack', 'microtasks', 'tasks', 'timers']);
      expect(at('stack').y).toBe(at('microtasks').y);
      expect(at('tasks').y).toBe(at('timers').y);
      expect(at('stack').x).toBe(at('tasks').x);
      expect(at('microtasks').x).toBe(at('timers').x);
      expect(at('microtasks').x).toBeGreaterThan(at('stack').x);
      expect(at('tasks').y).toBeGreaterThan(at('stack').y);
    }
  });
});

describe('a portrait drawing of more than the story holds', () => {
  it.each([
    ['many frames', 6, 1, 0, 1],
    ['many microtasks', 1, 7, 1, 0],
    ['many tasks', 2, 1, 5, 2],
    ['many timers', 0, 0, 1, 6],
    ['nothing', 0, 0, 0, 0],
  ])('has room for %s', (name, f, micro, tasks, timers) => {
    const snapshot = snapshotOf(f, micro, tasks, timers);
    const more = { microtasks: 3, tasks: 2, timers: 12 };
    const running = { entry: entries(1, 'r', 'promise')[0], from: 'microtasks' as const };
    checkPortrait({ snapshot, focus: [], more, running }, name);
    checkPortrait({ snapshot, focus: [], running }, name);
  });

  it('is laid out once for a run’s extent', () => {
    const run = [snapshotOf(1, 0, 0, 1), snapshotOf(4, 5, 0, 0), snapshotOf(0, 2, 3, 0)];
    const extent = extentOf(run);
    const sizes = run.map((snapshot) => checkPortrait({ snapshot, extent, focus: [] }, 'run'));
    expect(sizes[1]).toEqual(sizes[0]);
    expect(sizes[2]).toEqual(sizes[0]);
  });

  it('draws the stack alone when no queues are recorded', () => {
    const snapshot: Snapshot = { frames: frames(3), objects: [] };
    expect([
      ...eventLoopDrawing(snapshot, extentOf([snapshot]), 'portrait').regions.keys(),
    ]).toEqual(['stack']);
    checkPortrait({ snapshot, focus: [] }, 'stack alone');
  });
});

describe('an entry that changes region in portrait', () => {
  it('stays one element, drawn above every region panel, and a fired timer moves sideways', () => {
    const fires = STORY_BEATS.findIndex((beat) => beat.id === 'timer-fires');
    const draw = (i: number) => (
      <EventLoopView2D {...drawingOf(STORY_BEATS[i])} orientation="portrait" label="x" />
    );
    const { container, rerender } = render(draw(fires - 1));
    const card = () => container.querySelector<SVGGElement>('[data-viz-entry="onTimeout"]')!;
    const before = card();
    const [, x0, y0] = /\((.+)px, (.+)px\)/.exec(before.style.transform)!;
    rerender(draw(fires));
    const [, x1, y1] = /\((.+)px, (.+)px\)/.exec(card().style.transform)!;
    expect(card()).toBe(before);
    expect(y1).toBe(y0);
    expect(Number(x1)).toBeLessThan(Number(x0));
    for (const region of container.querySelectorAll('[data-viz-region]')) {
      expect(
        region.compareDocumentPosition(card()) & Node.DOCUMENT_POSITION_FOLLOWING
      ).toBeTruthy();
    }
  });
});
