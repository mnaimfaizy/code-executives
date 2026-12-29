import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import {
  LOOP_PHASES,
  STORY_BEATS,
  STORY_CODE,
  codeRuns,
  consoleAt,
  dueTimers,
  idleNote,
  isFocused,
  loopWord,
  nextPhase,
  placeOf,
  readyCallbacks,
  running,
  runningFrom,
  type Place,
  type StoryBeat,
} from './theTimerIsAlreadyDueStory';

const beat = (id: string) => STORY_BEATS.find((b) => b.id === id)!;
const words = (text: string) => text.trim().split(/\s+/).length;
const CALLBACKS = ['onHash', 'onPromise', 'onImmediate', 'onTimeout'];

describe('the timer is already due: shape', () => {
  it('has 10 beats with unique ids, short titles and captions, and lines of the code', () => {
    expect(STORY_BEATS).toHaveLength(10);
    expect(new Set(STORY_BEATS.map((b) => b.id)).size).toBe(10);
    const lines = STORY_CODE.split('\n');
    expect(lines).toHaveLength(14);
    for (const b of STORY_BEATS) {
      expect(words(b.title), b.id).toBeLessThanOrEqual(8);
      expect(words(b.caption), b.id).toBeLessThanOrEqual(60);
      expect((b.caption.match(/`/g) ?? []).length % 2, b.id).toBe(0);
      expect(lines[b.line - 1], b.id).toBeTruthy();
    }
  });

  it('focuses only what is on the beat', () => {
    for (const b of STORY_BEATS)
      for (const key of b.focus) {
        const exists =
          key === 'loop' || b.pool.jobs.some((job) => job.id === key) || !!placeOf(b, key);
        expect(exists, `${b.id}: ${key}`).toBe(true);
        expect(isFocused(b, key)).toBe(true);
      }
    expect(isFocused(beat('nothing-left'), 'onHash')).toBe(false);
  });

  it('keeps every callback in one place at a time, along its own path', () => {
    for (const b of STORY_BEATS)
      for (const id of CALLBACKS) {
        const places = [
          b.frames,
          b.pool.jobs.map((job) => job.callback),
          b.microtasks,
          b.poll,
          b.check,
          b.timers,
        ].filter((items) => items.some((item) => item.id === id));
        expect(places.length, `${b.id}: ${id}`).toBeLessThanOrEqual(1);
      }
    const path = (id: string) =>
      STORY_BEATS.map((b) => placeOf(b, id)).filter(
        (place, i, all): place is Place => !!place && place !== all[i - 1]
      );
    expect(path('onHash')).toEqual(['pool', 'stack']);
    expect(path('onPromise')).toEqual(['microtasks', 'stack']);
    expect(path('onImmediate')).toEqual(['check', 'stack']);
    expect(path('onTimeout')).toEqual(['timers', 'stack']);
    for (const b of STORY_BEATS) expect(b.poll, b.id).toEqual([]);
  });

  it('moves the loop forward only, and lets it sleep on beat 3 only', () => {
    const order = ['before', ...LOOP_PHASES, 'ended'];
    const at = STORY_BEATS.map((b) => order.indexOf(b.loop.at));
    expect(at).toEqual([...at].sort((a, b) => a - b));
    expect(new Set(at).size).toBe(order.length);
    expect(STORY_BEATS.filter((b) => b.loop.asleep).map((b) => b.id)).toEqual(['loop-sleeps']);
  });

  it('never moves the loop to another phase while a microtask waits', () => {
    STORY_BEATS.forEach((b, i) => {
      const after: StoryBeat | undefined = STORY_BEATS[i + 1];
      if (after && b.microtasks.length > 0) expect(after.loop.at, after.id).toBe(b.loop.at);
    });
  });

  it('keeps a due timer due and in its place until it runs', () => {
    const from = STORY_BEATS.findIndex((b) => dueTimers(b).length > 0);
    const runs = STORY_BEATS.findIndex((b) => running(b) === 'onTimeout');
    expect([from, runs]).toEqual([5, 8]);
    for (const b of STORY_BEATS.slice(from, runs))
      expect(dueTimers(b), b.id).toEqual(['onTimeout']);
  });
});

describe('the aha beats', () => {
  it('the loop sleeps in poll instead of asking again and again', () => {
    const b = beat('loop-sleeps');
    expect(readyCallbacks(b)).toEqual([]);
    expect(b.timers).toEqual([]);
    expect(codeRuns(b)).toBe(false);
    expect(placeOf(b, 'onHash')).toBe('pool');
    expect(b.loop).toEqual({ at: 'poll', asleep: true });
  });

  it('a timer that is due does not run by itself', () => {
    const b = beat('timer-is-due');
    expect(dueTimers(b)).toEqual(['onTimeout']);
    expect(running(b)).toBe('onHash');
    expect(placeOf(b, 'onTimeout')).toBe('timers');
    expect(readyCallbacks(b)).toEqual(['onPromise', 'onImmediate', 'onTimeout']);
  });

  it('check comes before the timer that is already due', () => {
    const before = beat('promise-runs');
    expect(dueTimers(before)).toEqual(['onTimeout']);
    expect(nextPhase(before)).toBe('check');
    const b = beat('check-comes-next');
    expect(running(b)).toBe('onImmediate');
    expect(placeOf(b, 'onTimeout')).toBe('timers');
    expect(nextPhase(b)).toBe('timers');
  });
});

describe('helpers', () => {
  it('nextPhase counts a timer only when it is due, and goes round', () => {
    const b = beat('three-calls');
    expect(nextPhase({ ...b, check: [] })).toBeUndefined();
    expect(nextPhase({ ...beat('timers-come-last'), check: b.check })).toBe('check');
    expect(nextPhase({ ...b, loop: { at: 'before', asleep: false } })).toBe('check');
    expect(nextPhase({ ...b, loop: { at: 'ended', asleep: false } })).toBeUndefined();
  });

  it('says where the running callback waited', () => {
    const none = undefined;
    expect(STORY_BEATS.map(runningFrom)).toEqual(
      [none, none, none, 'pool', 'pool', 'pool', 'microtasks', 'check', 'timers', none] // by beat
    );
  });

  it('has a note under the code exactly while no code runs', () => {
    expect(STORY_BEATS.flatMap((b, i) => (idleNote(b) ? [[i + 1, idleNote(b)]] : []))).toEqual([
      [2, 'No code is running. The script has ended.'],
      [3, 'No code is running. The loop waits for the hash that line 13 asked for.'],
      [10, 'No code is running. The program has ended.'],
    ]);
  });

  it('names where the loop is', () => {
    expect([...new Set(STORY_BEATS.map(loopWord))]).toEqual([
      'not started yet',
      'asleep in poll',
      'in poll',
      'in check',
      'in timers',
      'ended',
    ]);
  });
});

describe('the program itself', () => {
  it('prints in Node what the beats print', () => {
    const output = execFileSync(process.execPath, ['-e', STORY_CODE], { encoding: 'utf8' });
    const printed = output.trim().split(/\r?\n/);
    expect(printed).toEqual(STORY_BEATS.flatMap((b) => b.prints ?? []));
    expect(consoleAt(STORY_BEATS[9])).toEqual({ lines: printed, fresh: 0 });
    expect(consoleAt(beat('hash-ready'))).toEqual({ lines: ['script end', 'hash'], fresh: 1 });
  });
});
