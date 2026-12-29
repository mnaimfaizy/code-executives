/**
 * Call stack recursion story: one beat model, rendered by the shared 2D (SVG) view only.
 * Spec: docs/stories/javascript/call-stack-recursion.md
 *
 * One function is called twice. `factorial(3)` reaches its base case, so its frames go up and
 * come back down; `factorial(0)` never does, so its frames go up until the stack is full.
 * There are frames only: the heap is empty on every beat. Every beat is a full snapshot.
 */

import type { HeapObject, Placed, Snapshot, StackFrame } from '../../../shared/snapshot';

// The snapshot shape and its helpers are shared with Playground traces (ADR 0004).
export type { Slot, StackFrame } from '../../../shared/snapshot';
export { slotKey } from '../../../shared/snapshot';

/** Two of the shared stack-and-heap views' shots. */
export type ShotId = 'overview' | 'stack';

/** A snapshot plus what the author wrote. */
export interface StoryBeat extends Snapshot<Placed<HeapObject>> {
  id: string;
  title: string;
  caption: string;
  /** 1-based line in STORY_CODE: the one the top frame is executing. */
  line: number;
  shot: ShotId;
  /** Slot keys (`owner.slot`) and frame ids to spotlight on this beat. */
  focus: string[];
  /**
   * The step of a traced run of PLAYGROUND_CODE, counted from 1, that shows this beat's moment:
   * where the story's Playground link opens. Absent on the beats of the half that is not in that
   * program.
   */
  playgroundStep?: number;
}

export const STORY_CODE = `function factorial(n) {
  if (n === 1) return 1;
  const rest = factorial(n - 1);
  return n * rest;
}

const result = factorial(3);

let overflowed = false;
try {
  factorial(0);
} catch {
  overflowed = true;
}
console.log(result, overflowed);`;

/** The last line of the bounded half of STORY_CODE: `const result = factorial(3);`. */
const BOUNDED_LINES = 7;

/**
 * The program the story's Playground link opens: the bounded half only. A traced run of the
 * whole program stops at the step limit long before the stack is full.
 */
export const PLAYGROUND_CODE = `${STORY_CODE.split('\n').slice(0, BOUNDED_LINES).join('\n')}
console.log(result);`;

/** A variable that is declared but has no value yet, in the tracer's own word. */
const UNINIT = 'uninit';

const globalFrame = (result: string, overflowed: string): StackFrame => ({
  id: 'global',
  name: 'global',
  slots: [
    { name: 'factorial', value: 'ƒ' },
    { name: 'result', value: result },
    { name: 'overflowed', value: overflowed },
  ],
});

/** One call of `factorial`: its own `n`, and a `rest` that waits for the call it made. */
const call = (id: string, n: number, rest: string = UNINIT): StackFrame => ({
  id,
  name: `factorial(${n})`,
  slots: [
    { name: 'n', value: String(n) },
    { name: 'rest', value: rest },
  ],
});

/** The id of the box that stands for the frames not drawn when the stack is full. */
export const MORE_FRAMES_ID = 'more';

/** Not one frame but thousands: how many depends on the engine, so no count is given. */
const moreFrames: StackFrame = {
  id: MORE_FRAMES_ID,
  name: '… thousands more',
  slots: [{ name: 'n', value: '-2, -3, -4, …' }],
};

export const STORY_BEATS: StoryBeat[] = [
  {
    id: 'start',
    title: 'One frame, one call to make',
    caption:
      'The program is about to run line 7. Only the global frame is on the call stack, and result has no value yet: it needs the answer of factorial(3). The heap stays empty, because this program creates no objects or arrays.',
    line: 7,
    playgroundStep: 1,
    shot: 'overview',
    frames: [globalFrame(UNINIT, UNINIT)],
    objects: [],
    focus: ['global.result'],
  },
  {
    id: 'first-call',
    title: 'A call pushes a frame',
    caption:
      "Calling factorial(3) pushes a frame on top of the stack. The frame holds this call's own variables: n is 3, and rest has no value yet. n is not 1, so the function goes on to line 3.",
    line: 2,
    playgroundStep: 3,
    shot: 'stack',
    frames: [globalFrame(UNINIT, UNINIT), call('fact3', 3)],
    objects: [],
    focus: ['fact3', 'fact3.n'],
  },
  {
    id: 'own-n',
    title: 'Same function, second frame, its own n',
    caption:
      'Line 3 called factorial(2). The first call is not finished, so its frame stays, paused at line 3. The new call gets a frame of its own. There is one function in the code, but two frames on the stack, and n is 3 in one and 2 in the other.',
    line: 2,
    playgroundStep: 5,
    shot: 'stack',
    frames: [globalFrame(UNINIT, UNINIT), call('fact3', 3), call('fact2', 2)],
    objects: [],
    focus: ['fact3.n', 'fact2', 'fact2.n'],
  },
  {
    id: 'base-case',
    title: 'The base case makes no call',
    caption:
      'In the third frame n is 1, so line 2 returns 1 without calling again. This is the base case, and the deepest point of the run. Look at rest in the two frames below: both are still waiting, and nothing has been multiplied yet.',
    line: 2,
    playgroundStep: 7,
    shot: 'stack',
    frames: [globalFrame(UNINIT, UNINIT), call('fact3', 3), call('fact2', 2), call('fact1', 1)],
    objects: [],
    focus: ['fact1', 'fact1.n'],
  },
  {
    id: 'first-return',
    title: 'A frame leaves, its caller continues',
    caption:
      'factorial(1) has returned, so its frame is popped. factorial(2) is on top again and continues exactly where it paused, in the middle of line 3. The returned 1 becomes the value of its rest.',
    line: 3,
    playgroundStep: 9,
    shot: 'stack',
    frames: [globalFrame(UNINIT, UNINIT), call('fact3', 3), call('fact2', 2, '1')],
    objects: [],
    focus: ['fact2', 'fact2.rest'],
  },
  {
    id: 'multiply-on-the-way-back',
    title: 'The multiplying happens on the way back',
    caption:
      'factorial(2) multiplied 2 by 1, returned 2 and is gone. Now factorial(3) has its rest and multiplies 3 by 2. The calls went down to 1 without multiplying anything: all the work waited in the frames, and it is done in reverse order, last call first.',
    line: 4,
    playgroundStep: 12,
    shot: 'stack',
    frames: [globalFrame(UNINIT, UNINIT), call('fact3', 3, '2')],
    objects: [],
    focus: ['fact3', 'fact3.n', 'fact3.rest'],
  },
  {
    id: 'result',
    title: 'Back to one frame',
    caption:
      'factorial(3) returned 6, and line 7 stores it in result. Three frames were pushed and three were popped, so the stack is as deep as it was at the start. A recursion that reaches its base case always gives its frames back.',
    line: 7,
    playgroundStep: 13,
    shot: 'overview',
    frames: [globalFrame('6', UNINIT)],
    objects: [],
    focus: ['global.result'],
  },
  {
    id: 'missed-base-case',
    title: 'The same function, starting at 0',
    caption:
      'Line 11 calls factorial(0). The code is the same, and so is the test: is n equal to 1? It is 0, so the function goes on to line 3 and calls itself with a smaller number. Which call will be the last one?',
    line: 2,
    shot: 'stack',
    frames: [globalFrame('6', 'false'), call('run0', 0)],
    objects: [],
    focus: ['run0', 'run0.n'],
  },
  {
    id: 'moving-away',
    title: 'n moves away from 1',
    caption:
      'The next frame has n equal to -1, and the one after it will have -2. Every call moves further from 1, so no call ever reaches the base case. No frame can finish, because each one waits for the frame above it.',
    line: 2,
    shot: 'stack',
    frames: [globalFrame('6', 'false'), call('run0', 0), call('run1', -1)],
    objects: [],
    focus: ['run0.n', 'run1', 'run1.n'],
  },
  {
    id: 'stack-full',
    title: 'The stack has a limit',
    caption:
      'Thousands of frames are now waiting; the top box stands for those not drawn. Each frame takes memory, and the stack has a fixed amount. The next call does not fit, so the engine throws an error instead of pushing it. The heap is still empty: only the stack is full.',
    line: 3,
    shot: 'stack',
    frames: [globalFrame('6', 'false'), call('run0', 0), call('run1', -1), moreFrames],
    objects: [],
    focus: [MORE_FRAMES_ID],
  },
  {
    id: 'unwound-by-error',
    title: 'The error clears the stack',
    caption:
      'The error passes down through every waiting frame. None of them catches it, so each is popped without returning a value: no rest was ever filled. The catch in the global code stops it, and the program continues. V8 calls this error a RangeError; its name and the limit differ between engines.',
    line: 13,
    shot: 'overview',
    frames: [globalFrame('6', 'true')],
    objects: [],
    focus: ['global.overflowed'],
  },
];

export const isFocused = (beat: StoryBeat, key: string) => beat.focus.includes(key);

/** The frame that is executing: the last one pushed. */
export const topFrame = (beat: StoryBeat): StackFrame => beat.frames[beat.frames.length - 1];

/** What a frame's slot shows. `undefined` for a slot the frame does not have. */
export const slotValue = (frame: StackFrame, name: string): string | undefined =>
  frame.slots.find((slot) => slot.name === name)?.value;

/** The drawn calls of `factorial`, bottom first: neither the global frame nor the placeholder. */
export const callFrames = (beat: StoryBeat): StackFrame[] =>
  beat.frames.filter((frame) => slotValue(frame, 'rest') !== undefined);

/** Whether a call is still waiting for the call it made: its `rest` has no value. */
export const isWaiting = (frame: StackFrame): boolean => slotValue(frame, 'rest') === UNINIT;

/**
 * What a call returns, by the two `return` lines of the program. `undefined` while it cannot
 * return: it is not the base case and its `rest` has no value.
 */
export const returnValue = (frame: StackFrame): number | undefined => {
  const n = Number(slotValue(frame, 'n'));
  if (n === 1) return 1;
  return isWaiting(frame) ? undefined : n * Number(slotValue(frame, 'rest'));
};
