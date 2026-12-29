import { describe, expect, it } from 'vitest';
import type { StackFrame } from '../../../shared/snapshot';
import { traceSync } from '../../playground/tracer/trace';
import {
  callFrames,
  isFocused,
  isWaiting,
  MORE_FRAMES_ID,
  PLAYGROUND_CODE,
  returnValue,
  slotKey,
  slotValue,
  STORY_BEATS,
  STORY_CODE,
  topFrame,
} from './callStackRecursionStory';

// docs/stories/javascript/call-stack-recursion.md: the beats, and the claims proved below.

const beat = (id: string) => STORY_BEATS.find((b) => b.id === id)!;
const frame = (beatId: string, id: string) => beat(beatId).frames.find((f) => f.id === id)!;
const codeLines = STORY_CODE.split('\n');
const words = (text: string) => text.trim().split(/\s+/).length;

/** Runs a program without the tracer and returns what it prints. */
const run = (code: string): unknown[][] => {
  const printed: unknown[][] = [];
  new Function('console', code)({ log: (...args: unknown[]) => printed.push(args) });
  return printed;
};

/** Frames without their ids: a trace makes its own. */
const byShape = (frames: readonly StackFrame[]) =>
  frames.map(({ name, slots }) => ({
    name,
    slots: slots.map((slot) => ({ name: slot.name, value: slot.value, refId: slot.refId })),
  }));

describe('call stack recursion story model', () => {
  it('tells the approved 11 beats, in order', () => {
    expect(STORY_BEATS.map((b) => b.id)).toEqual([
      'start',
      'first-call',
      'own-n',
      'base-case',
      'first-return',
      'multiply-on-the-way-back',
      'result',
      'missed-base-case',
      'moving-away',
      'stack-full',
      'unwound-by-error',
    ]);
    expect(new Set(STORY_BEATS.map((b) => b.id)).size).toBe(11);
  });

  it('walks a runnable program of at most 20 lines that overflows, recovers and ends', () => {
    expect(codeLines.length).toBeLessThanOrEqual(20);
    const end = frame('unwound-by-error', 'global');
    const printed = run(STORY_CODE);
    expect(printed).toEqual([[6, true]]);
    // The last beat holds what the program really ends with.
    expect(printed[0].map(String)).toEqual([
      slotValue(end, 'result'),
      slotValue(end, 'overflowed'),
    ]);
  });

  it.each(STORY_BEATS)('$id is internally consistent', (b) => {
    expect(b.line).toBeGreaterThanOrEqual(1);
    expect(b.line).toBeLessThanOrEqual(codeLines.length);
    expect(codeLines[b.line - 1].trim()).not.toBe('');
    expect(words(b.title)).toBeLessThanOrEqual(8);
    expect(words(b.caption)).toBeLessThanOrEqual(60);

    const ids = b.frames.map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids[0]).toBe('global');

    const keys = new Set([
      ...ids,
      ...b.frames.flatMap((f) => f.slots.map((slot) => slotKey(f.id, slot.name))),
    ]);
    expect(b.focus.length).toBeGreaterThan(0);
    for (const key of b.focus) expect(keys).toContain(key);
    // Frames only: no slot refers to anything.
    for (const f of b.frames) for (const slot of f.slots) expect(slot.refId).toBeUndefined();
  });

  it('keeps an id for one call: its place, name and n never change, and it never returns', () => {
    const ids = new Set(STORY_BEATS.flatMap((b) => b.frames.map((f) => f.id)));
    for (const id of ids) {
      const on = STORY_BEATS.filter((b) => b.frames.some((f) => f.id === id));
      const seen = on.map((b) => {
        const index = b.frames.findIndex((f) => f.id === id);
        const f = b.frames[index];
        return JSON.stringify([index, f.name, slotValue(f, 'n')]);
      });
      expect(new Set(seen).size, id).toBe(1);
      const first = STORY_BEATS.indexOf(on[0]);
      expect(on, id).toEqual(STORY_BEATS.slice(first, first + on.length));
    }
  });

  it('puts a frame of factorial on a line of factorial, and the global frame outside it', () => {
    const end = codeLines.indexOf('}') + 1;
    for (const b of STORY_BEATS) {
      expect(b.line <= end, b.id).toBe(topFrame(b).id !== 'global');
    }
  });
});

describe('what the story claims, proved from its data', () => {
  it('1. gives each call its own n: pushing a second frame leaves the first as it was (aha)', () => {
    const b = beat('own-n');
    const calls = callFrames(b);
    expect(calls).toHaveLength(2);
    expect(frame('own-n', 'fact3')).toEqual(frame('first-call', 'fact3'));
    expect(new Set(calls.map((f) => slotValue(f, 'n'))).size).toBe(2);
    for (const f of calls) expect(isFocused(b, slotKey(f.id, 'n'))).toBe(true);
  });

  it('2. does the multiplying on the way back, last call first (aha)', () => {
    const down = ['first-call', 'own-n', 'base-case'].map(beat);
    expect(down.map((b) => callFrames(b).length)).toEqual([1, 2, 3]);
    for (const b of down) expect(callFrames(b).every(isWaiting), b.id).toBe(true);
    // At the deepest point only the base case can return; the calls below it cannot multiply.
    expect(callFrames(beat('base-case')).map(returnValue)).toEqual([undefined, undefined, 1]);

    // Each beat back, the top frame has left and its value has landed in its caller's rest.
    const back = ['base-case', 'first-return', 'multiply-on-the-way-back'].map(beat);
    for (let i = 1; i < back.length; i++) {
      const left = topFrame(back[i - 1]);
      expect(back[i].frames.map((f) => f.id)).toEqual(
        back[i - 1].frames.slice(0, -1).map((f) => f.id)
      );
      expect(slotValue(topFrame(back[i]), 'rest')).toBe(String(returnValue(left)));
    }
    const last = topFrame(beat('multiply-on-the-way-back'));
    expect(slotValue(frame('result', 'global'), 'result')).toBe(String(returnValue(last)));
    expect(callFrames(beat('result'))).toEqual([]);
  });

  it('3. fills the stack and never the heap, with no call able to return (aha)', () => {
    for (const b of STORY_BEATS) expect(b.objects, b.id).toEqual([]);

    const runaway = ['missed-base-case', 'moving-away', 'stack-full'].map(beat);
    for (const b of runaway) {
      expect(callFrames(b).length).toBeGreaterThan(0);
      for (const f of callFrames(b)) {
        expect(slotValue(f, 'n')).not.toBe('1');
        expect(returnValue(f)).toBeUndefined();
      }
    }
    // The stack only grows, and the frames already drawn stay as they are.
    for (let i = 1; i < runaway.length; i++) {
      const earlier = runaway[i - 1].frames;
      expect(runaway[i].frames).toHaveLength(earlier.length + 1);
      expect(runaway[i].frames.slice(0, -1)).toEqual(earlier);
    }
    // n goes down by one per call and on into the placeholder, always further from 1.
    const full = beat('stack-full');
    const more = topFrame(full);
    expect(more.id).toBe(MORE_FRAMES_ID);
    const ns = [
      ...callFrames(full).map((f) => Number(slotValue(f, 'n'))),
      ...slotValue(more, 'n')!.split(', ').slice(0, -1).map(Number),
    ];
    expect(ns).toEqual([0, -1, -2, -3, -4]);
    // The depth belongs to the engine, so the box gives no count.
    expect(more.name).not.toMatch(/\d/);
  });

  it('4. pops every frame without a returned value when the error passes', () => {
    const end = beat('unwound-by-error');
    expect(end.frames.map((f) => f.id)).toEqual(beat('result').frames.map((f) => f.id));
    expect(callFrames(beat('stack-full')).every(isWaiting)).toBe(true);

    const [was, is] = [frame('stack-full', 'global'), frame('unwound-by-error', 'global')];
    const changed = is.slots.filter((slot) => slot.value !== slotValue(was, slot.name));
    expect(changed).toEqual([{ name: 'overflowed', value: 'true' }]);
    expect(slotValue(is, 'result')).toBe('6');
  });
});

/** The same program in the Playground (ADR 0004). A trace's ids are its own, so names are compared. */
describe('5. tracing the story code with the Playground tracer', () => {
  const trace = traceSync(STORY_CODE);

  it.each([
    ['start', 0],
    ['first-call', 2],
    ['own-n', 4],
    ['base-case', 6],
    ['first-return', 8],
    ['multiply-on-the-way-back', 11],
    ['result', 12],
    ['missed-base-case', 15],
    ['moving-away', 17],
  ] as const)('holds beat %s at step %i: the same line, frames and heap', (id, index) => {
    const step = trace.steps[index];
    expect(step.line).toBe(beat(id).line);
    expect(byShape(step.snapshot.frames)).toEqual(byShape(beat(id).frames));
    expect(step.snapshot.objects).toEqual(beat(id).objects);
  });

  it('never gets to the overflow: beats stack-full and unwound-by-error are authored', () => {
    expect(trace.outcome).toBe('step-limit');
    const caught = beat('unwound-by-error').line;
    expect(trace.steps.some((step) => step.line === caught)).toBe(false);
    // The frames under the placeholder are a real run's lowest, and that run is still going up.
    const last = trace.steps[trace.steps.length - 1].snapshot.frames;
    const drawn = beat('stack-full').frames.slice(0, -1);
    expect(byShape(last.slice(0, drawn.length))).toEqual(byShape(drawn));
    expect(last.length).toBeGreaterThan(drawn.length);
  });
});

describe('the program the Playground link opens', () => {
  const trace = traceSync(PLAYGROUND_CODE);

  it('is the bounded half of the story, followed by one line that prints the result', () => {
    const lines = PLAYGROUND_CODE.split('\n');
    const calling = beat('result').line;
    expect(lines).toEqual([...codeLines.slice(0, calling), 'console.log(result);']);
    expect(run(PLAYGROUND_CODE)).toEqual([[6]]);
  });

  it('has, at the step each beat links to, that beat’s line and calls', () => {
    let from = 1;
    for (const b of STORY_BEATS) {
      // The second half of the story is not in this program, so its beats link to no step
      if (STORY_BEATS.indexOf(b) > STORY_BEATS.indexOf(beat('result'))) {
        expect(b.playgroundStep, `beat ${b.id}`).toBeUndefined();
        continue;
      }
      expect(b.playgroundStep, `beat ${b.id}`).toBeGreaterThanOrEqual(from);
      from = b.playgroundStep!;
      const step = trace.steps[from - 1];
      expect(step.line, `beat ${b.id}`).toBe(b.line);
      // This program has no `overflowed`
      const frames = b.frames.map((f) => ({
        ...f,
        slots: f.slots.filter((slot) => slot.name !== 'overflowed'),
      }));
      expect(byShape(step.snapshot.frames), `beat ${b.id}`).toEqual(byShape(frames));
    }
  });

  it('traces to its end, without an error or the step limit', () => {
    expect(trace.error).toBeUndefined();
    expect(trace.outcome).toBe('completed');
    const deepest = Math.max(...trace.steps.map((step) => step.snapshot.frames.length));
    expect(deepest).toBe(beat('base-case').frames.length);
  });
});
