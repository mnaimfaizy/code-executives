import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isBrowserTask } from '../../../shared/components/viz/eventloop/layout';
import {
  STORY_BEATS,
  STORY_CODE,
  codeRuns,
  consoleAt,
  holderOf,
  idleNote,
  placeOf,
  placesOf,
  queued,
  running,
  runningEntry,
  waitingCallbacks,
  type Place,
  type ShotId,
} from './whereACallbackWaitsStory';

const CODE_LINES = STORY_CODE.split('\n');
const SHOTS: ShotId[] = [
  'overview',
  'waiting',
  'waiting-tasks',
  'waiting-microtasks',
  'stack-queues',
];
const CALLBACKS = ['onTimeout', 'onResponse', 'onClick'];
const beat = (id: string) => STORY_BEATS.find((b) => b.id === id)!;
const words = (text: string) => text.trim().split(/\s+/).length;

describe('the story of where a callback waits', () => {
  it('tells the approved 12 beats over 8 lines of code', () => {
    expect(STORY_BEATS.map((b) => `${b.id}@${b.line}`)).toEqual([
      'nothing-waits@4',
      'timer-holds@5',
      'promise-holds@6',
      'button-holds@7',
      'script-ends@8',
      'timer-ends@5',
      'timeout-runs@1',
      'response-arrives@6',
      'promise-fulfilled@6',
      'response-runs@2',
      'click-arrives@7',
      'click-runs@3',
    ]);
    expect(CODE_LINES).toHaveLength(8);
  });

  it.each(STORY_BEATS)('$id is internally consistent', (b) => {
    expect(words(b.title)).toBeLessThanOrEqual(8);
    expect(words(b.caption)).toBeLessThanOrEqual(60);
    expect(b.caption).not.toContain('`');
    expect(SHOTS).toContain(b.shot);
    expect(b.objects).toEqual([]);
    // The waiting area takes the place of the timers.
    expect(b.timers).toBeUndefined();
    expect(Array.isArray(b.waiting)).toBe(true);

    const keys = new Set([
      ...b.frames.map((f) => f.id),
      ...queued(b),
      ...waitingCallbacks(b),
      ...b.waiting.map((item) => item.id),
      ...b.waiting.filter((item) => item.settles).map((item) => `${item.id}.settles`),
    ]);
    expect(b.focus.length).toBeGreaterThan(0);
    for (const key of b.focus) expect(keys, key).toContain(key);

    for (const { settles } of b.waiting) {
      if (settles) expect(b.waiting.map((item) => item.id)).toContain(settles);
    }
    const cells = b.waiting.map(({ cell }) => `${cell.col},${cell.row}`);
    expect(new Set(cells).size).toBe(cells.length);
  });

  // One test per aha beat.

  it('a callback that was handed over is in no queue (aha #5)', () => {
    const b = beat('script-ends');
    expect(waitingCallbacks(b)).toEqual(CALLBACKS);
    expect(queued(b)).toEqual([]);
    expect(b.frames).toEqual([]);
  });

  it('a response queues a task that fulfils the promise, and only then its callback (aha #8)', () => {
    const arrives = beat('response-arrives');
    expect(queued(arrives)).toEqual(['response-task']);
    expect(isBrowserTask(arrives.tasks[0])).toBe(true);
    expect(placeOf(arrives, 'onResponse')).toBe('waiting');
    expect(holderOf(arrives, 'onResponse')).toBe('promise');

    const fulfilled = beat('promise-fulfilled');
    expect(fulfilled.tasks).toEqual([]);
    expect(placeOf(fulfilled, 'onResponse')).toBe('microtasks');
    expect(isBrowserTask(fulfilled.microtasks[0])).toBe(false);
  });

  it('a listener runs while it stays on its button, and is never queued (aha #12)', () => {
    const b = beat('click-runs');
    expect(running(b)).toBe('onClick-call');
    expect(holderOf(b, 'onClick')).toBe('button');
    expect(runningEntry(b)).toMatchObject({ entry: { id: 'click-task' }, from: 'tasks' });
    for (const each of STORY_BEATS) expect(queued(each)).not.toContain('onClick');

    // The same button, holding the same listener, from the beat that added it to the end.
    const buttons = STORY_BEATS.slice(3).map((x) => x.waiting.find((item) => item.id === 'button'));
    expect(buttons).toHaveLength(9);
    for (const button of buttons) expect(button).toEqual(buttons[0]);
    for (const each of STORY_BEATS.slice(3)) expect(holderOf(each, 'onClick')).toBe('button');
  });

  it('keeps each callback in one place at a time, on the path the spec gives it', () => {
    for (const b of STORY_BEATS) {
      for (const id of CALLBACKS) expect(placesOf(b, id).length, b.id).toBeLessThanOrEqual(1);
    }
    const path = (id: string) => STORY_BEATS.map((b) => placeOf(b, id));
    const times = (n: number, place?: Place) => Array<Place | undefined>(n).fill(place);
    expect(path('onTimeout')).toEqual([
      undefined,
      ...times(4, 'waiting'),
      'tasks',
      'stack',
      ...times(5),
    ]);
    expect(path('onResponse')).toEqual([
      ...times(2),
      ...times(6, 'waiting'),
      'microtasks',
      'stack',
      ...times(2),
    ]);
    expect(path('onClick')).toEqual([...times(3), ...times(9, 'waiting')]);
  });

  it('finishes each event before the next, so it claims no order between ready tasks', () => {
    for (const b of STORY_BEATS) {
      expect(b.frames.length + queued(b).length, b.id).toBeLessThanOrEqual(1);
    }
  });

  it('draws an item that has done its part once more, without its callback', () => {
    const lastDrawn: string[] = [];
    STORY_BEATS.forEach((b, i) => {
      for (const item of b.waiting.filter((x) => x.state === 'done')) {
        lastDrawn.push(`${item.id}@${i + 1}`);
        expect(item.callback).toBeUndefined();
        expect(STORY_BEATS[i + 1].waiting.map((x) => x.id)).not.toContain(item.id);
      }
    });
    expect(lastDrawn).toEqual(['timer@6', 'request@8', 'promise@9']);
  });

  it('never moves or renames a waiting item', () => {
    const seen = new Map<string, unknown>();
    for (const { id, kind, label, keptBy, cell } of STORY_BEATS.flatMap((b) => b.waiting)) {
      const now = { kind, label, keptBy, cell };
      if (seen.has(id)) expect(now).toEqual(seen.get(id));
      seen.set(id, now);
    }
    expect([...seen.keys()]).toEqual(['timer', 'request', 'promise', 'button']);
  });

  it('says when no code is running, and which line asked for what happens', () => {
    expect(STORY_BEATS.filter((b) => !codeRuns(b)).map((b) => idleNote(b))).toEqual([
      'No code is running. The script has ended.',
      'No code is running. Line 5 asked for this.',
      'No code is running. Line 6 asked for this.',
      'No code is running. Line 6 asked for this.',
      'No code is running. Line 7 asked for this.',
    ]);
    for (const b of STORY_BEATS.filter(codeRuns)) expect(idleNote(b)).toBeUndefined();
  });

  it('tags what the stack runs with the queue it came from', () => {
    const tags = STORY_BEATS.flatMap((b) => {
      const runs = runningEntry(b);
      return runs ? [`${b.id}: ${runs.frameId} from ${runs.from}`] : [];
    });
    expect(tags).toEqual([
      'timeout-runs: onTimeout from tasks',
      'response-runs: onResponse from microtasks',
      'click-runs: onClick-call from tasks',
    ]);
  });
});

/*
 * The Playground's tracer cannot run this program (no network, no events), so the program itself
 * runs here, with a clock and a `fetch` the test controls. The fake `fetch` cannot show the
 * networking task: that claim rests on the Fetch standard and a measurement (see the spec).
 */
describe('the program itself', () => {
  beforeEach(() => vi.useFakeTimers({ toFake: ['setTimeout'] }));
  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = '';
  });

  it('prints each line at the moment the story says, and click again on a second click', async () => {
    document.body.innerHTML = '<button>Load</button>';
    const button = document.querySelector('button')!;
    const printed: string[] = [];
    let respond!: (response: string) => void;
    const fetch = vi.fn(() => new Promise<string>((resolve) => (respond = resolve)));

    new Function('console', 'fetch', STORY_CODE)({ log: (x: string) => printed.push(x) }, fetch);
    expect(fetch).toHaveBeenCalledWith('/api/user');
    expect(printed).toEqual(consoleAt(beat('script-ends')).lines);

    vi.advanceTimersByTime(99);
    expect(printed).toEqual(consoleAt(beat('script-ends')).lines);
    vi.advanceTimersByTime(1);
    expect(printed).toEqual(consoleAt(beat('timeout-runs')).lines);

    respond('the response');
    // Fulfilled, but onResponse is only queued: it has not run yet.
    expect(printed).toEqual(consoleAt(beat('promise-fulfilled')).lines);
    await Promise.resolve();
    expect(printed).toEqual(consoleAt(beat('response-runs')).lines);

    button.click();
    expect(printed).toEqual(consoleAt(beat('click-runs')).lines);
    expect(printed).toEqual(['script end', 'timeout', 'response', 'click']);
    button.click();
    expect(printed.at(-1)).toBe('click');
    expect(printed).toHaveLength(5);
  });
});
