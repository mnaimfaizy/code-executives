/**
 * The story of where a callback waits: one beat model, rendered in 2D only.
 * Spec: docs/stories/javascript/where-a-callback-waits.md
 *
 * It ends where the Event Loop story starts. Every beat is a full snapshot of the call stack, the
 * two queues and what callbacks wait for outside them, taken after the beat's event has had its
 * effect. A callback keeps one id wherever it is, so the view moves it instead of swapping it.
 */

import type { QueueEntry, Snapshot, StackFrame, WaitingItem } from '../../../shared/snapshot';

export type ShotId =
  'overview' | 'waiting' | 'waiting-tasks' | 'waiting-microtasks' | 'stack-queues';

/** The places a callback can be in. The names of all but the stack are the snapshot's fields. */
export type Place = 'waiting' | 'microtasks' | 'tasks' | 'stack';

/** A snapshot plus what the author wrote. `waiting` takes the place of `timers` on every beat. */
export interface StoryBeat extends Snapshot {
  id: string;
  title: string;
  caption: string;
  /** 1-based line in STORY_CODE: the one that runs, or the one that asked for what happens now. */
  line: number;
  shot: ShotId;
  /** Ids of frames, entries, waiting items and callbacks to spotlight, and `request.settles`. */
  focus: string[];
  /** What the Console gains on this beat. */
  prints?: string;
  /** Always empty: the heap is not part of this story. */
  objects: [];
  microtasks: QueueEntry[];
  tasks: QueueEntry[];
  timers?: undefined;
  waiting: WaitingItem[];
}

export const STORY_CODE = `function onTimeout() { console.log('timeout'); }
function onResponse() { console.log('response'); }
function onClick() { console.log('click'); }
const button = document.querySelector('button');
setTimeout(onTimeout, 100);
fetch('/api/user').then(onResponse);
button.addEventListener('click', onClick);
console.log('script end');`;

const globalFrame: StackFrame = {
  id: 'global',
  name: 'global',
  slots: [
    { name: 'onTimeout', value: 'ƒ' },
    { name: 'onResponse', value: 'ƒ' },
    { name: 'onClick', value: 'ƒ' },
    { name: 'button', value: '<button>' },
  ],
};

// No callback here names a parameter or declares a variable, so these frames have no slots.
const frame = (id: string): StackFrame => ({ id, name: `${id}()`, slots: [] });
// One call of the listener. The listener itself stays on the button, so the two have two ids.
const onClickCall: StackFrame = { ...frame('onClick'), id: 'onClick-call' };

const timer: WaitingItem = {
  id: 'timer',
  kind: 'timer',
  label: 'timer, 100 ms',
  state: 'waiting',
  callback: { id: 'onTimeout', label: 'onTimeout' },
  keptBy: 'kept by the browser',
  cell: { col: 0, row: 0 },
};
const request: WaitingItem = {
  id: 'request',
  kind: 'request',
  label: 'request /api/user',
  state: 'waiting',
  keptBy: 'kept by the browser',
  settles: 'promise',
  cell: { col: 0, row: 1 },
};
const promise: WaitingItem = {
  id: 'promise',
  kind: 'promise',
  label: 'promise',
  state: 'waiting',
  callback: { id: 'onResponse', label: 'onResponse' },
  keptBy: 'kept by the promise',
  cell: { col: 0, row: 2 },
};
const button: WaitingItem = {
  id: 'button',
  kind: 'element',
  label: 'button',
  state: 'waiting',
  callback: { id: 'onClick', label: 'onClick' },
  keptBy: 'kept by the button',
  cell: { col: 0, row: 3 },
};

/** The same item on the beat where it has done its part: its callback has left it. */
const done = (item: WaitingItem): WaitingItem => ({ ...item, state: 'done', callback: undefined });

// The two callbacks that do reach a queue, under the ids they have while they wait.
const onTimeoutEntry: QueueEntry = {
  id: 'onTimeout',
  label: 'onTimeout',
  source: 'timeout',
  delay: 100,
};
const onResponseEntry: QueueEntry = { id: 'onResponse', label: 'onResponse', source: 'promise' };
// The browser's own tasks. They are not callbacks, so they have ids and labels of their own.
const responseTask: QueueEntry = {
  id: 'response-task',
  label: 'fulfil the promise',
  source: 'networking',
};
const clickTask: QueueEntry = {
  id: 'click-task',
  label: 'deliver the click',
  source: 'user interaction',
};

export const STORY_BEATS: StoryBeat[] = [
  {
    id: 'nothing-waits',
    title: 'The script starts and nothing waits',
    caption:
      "The script has its three functions and has found the page's button. No function has been called yet. The task queue and the microtask queue are empty. So is the area for things that wait outside a queue. The next three lines will fill it.",
    line: 4,
    shot: 'overview',
    frames: [globalFrame],
    objects: [],
    microtasks: [],
    tasks: [],
    waiting: [],
    focus: ['global'],
  },
  {
    id: 'timer-holds',
    title: 'The browser keeps a timer',
    caption:
      'setTimeout gives onTimeout to the browser and returns at once. The browser now keeps a timer, and the timer holds the callback. onTimeout is not in a queue. A queue is for work that is ready, and this timer has 100 ms to go.',
    line: 5,
    shot: 'waiting',
    frames: [globalFrame],
    objects: [],
    microtasks: [],
    tasks: [],
    waiting: [timer],
    focus: ['timer', 'onTimeout'],
  },
  {
    id: 'promise-holds',
    title: 'The promise holds onResponse',
    caption:
      'fetch starts a request, which the browser keeps, and returns a promise at once. The promise is pending: it has no result yet. .then(onResponse) puts onResponse on that promise. So the browser has the request, but the promise has the callback.',
    line: 6,
    shot: 'waiting',
    frames: [globalFrame],
    objects: [],
    microtasks: [],
    tasks: [],
    waiting: [timer, request, promise],
    focus: ['request', 'promise', 'onResponse', 'request.settles'],
  },
  {
    id: 'button-holds',
    title: 'The button holds onClick',
    caption:
      "addEventListener adds onClick to the button's own list of listeners. This is a third place to wait. There is no timer and no request here, and nothing says when a click will come, or if one ever will.",
    line: 7,
    shot: 'waiting',
    frames: [globalFrame],
    objects: [],
    microtasks: [],
    tasks: [],
    waiting: [timer, request, promise, button],
    focus: ['button', 'onClick'],
  },
  {
    id: 'script-ends',
    title: 'Three callbacks wait, both queues are empty',
    caption:
      "The script prints 'script end' and ends, so the stack is empty. Three callbacks are waiting, but the event loop can take none of them: nothing from this program is in a queue. Waiting for something to happen is not the same as waiting in a queue.",
    line: 8,
    shot: 'overview',
    frames: [],
    objects: [],
    microtasks: [],
    tasks: [],
    waiting: [timer, request, promise, button],
    focus: ['onTimeout', 'onResponse', 'onClick'],
    prints: 'script end',
  },
  {
    id: 'timer-ends',
    title: 'The timer ends and queues a task',
    caption:
      'In this run the timer ends first. The browser puts a task in the task queue, and that task will call onTimeout. Only now is the callback in a queue. The 100 ms were a minimum: the browser may wait longer, and the task still has to wait for its turn.',
    line: 5,
    shot: 'waiting-tasks',
    frames: [],
    objects: [],
    microtasks: [],
    tasks: [onTimeoutEntry],
    waiting: [done(timer), request, promise, button],
    focus: ['timer', 'onTimeout'],
  },
  {
    id: 'timeout-runs',
    title: 'onTimeout runs',
    caption:
      "The stack and the microtask queue are empty, so the event loop takes the task. onTimeout gets a frame and prints 'timeout'. The timer is gone, because setTimeout calls its callback only once. The other two callbacks have not moved.",
    line: 1,
    shot: 'stack-queues',
    frames: [frame('onTimeout')],
    objects: [],
    microtasks: [],
    tasks: [],
    waiting: [request, promise, button],
    focus: ['onTimeout'],
    prints: 'timeout',
  },
  {
    id: 'response-arrives',
    title: 'A task is queued, but not onResponse',
    caption:
      'The response has started to arrive: its status and headers are here. The browser queues a task, but read what the task does. It fulfils the promise. It does not call onResponse, which is still on the promise and still in no queue.',
    line: 6,
    shot: 'waiting-tasks',
    frames: [],
    objects: [],
    microtasks: [],
    tasks: [responseTask],
    waiting: [done(request), promise, button],
    focus: ['response-task', 'request', 'onResponse'],
  },
  {
    id: 'promise-fulfilled',
    title: 'The promise is fulfilled, onResponse is queued',
    caption:
      'The event loop has run the task. Its steps belong to the browser, not to this code, so no function got a frame. The promise now has its result, the response. That puts onResponse in a queue at last, and it is the microtask queue.',
    line: 6,
    shot: 'waiting-microtasks',
    frames: [],
    objects: [],
    microtasks: [onResponseEntry],
    tasks: [],
    waiting: [done(promise), button],
    focus: ['promise', 'onResponse'],
  },
  {
    id: 'response-runs',
    title: 'onResponse runs',
    caption:
      "The stack is empty, so the microtask runs before any other task. onResponse gets a frame and prints 'response'. The response took two steps to get here: a task that fulfilled the promise, then a microtask that called the function.",
    line: 2,
    shot: 'stack-queues',
    frames: [frame('onResponse')],
    objects: [],
    microtasks: [],
    tasks: [],
    waiting: [button],
    focus: ['onResponse'],
    prints: 'response',
  },
  {
    id: 'click-arrives',
    title: 'A click queues a task, not onClick',
    caption:
      "Someone clicks the button. The browser queues a task that will deliver the click to the button. This task is not onClick either. The listener is still in the button's list, where line 7 put it, and it does not move.",
    line: 7,
    shot: 'waiting-tasks',
    frames: [],
    objects: [],
    microtasks: [],
    tasks: [clickTask],
    waiting: [button],
    focus: ['click-task', 'button', 'onClick'],
  },
  {
    id: 'click-runs',
    title: 'onClick runs and stays on the button',
    caption:
      "The task delivers the click. The browser finds onClick in the button's list and calls it, and it prints 'click'. The frame is one call. The listener itself never left the button and was never in a queue. A second click would queue a new task and call onClick again.",
    line: 3,
    shot: 'overview',
    frames: [onClickCall],
    objects: [],
    microtasks: [],
    tasks: [],
    waiting: [button],
    focus: ['onClick-call', 'button', 'onClick'],
    prints: 'click',
  },
];

// Pure helpers shared by the view and the tests: derive facts, never store them twice.

export const isFocused = (beat: StoryBeat, key: string) => beat.focus.includes(key);

/** The callbacks held in the waiting area. */
export const waitingCallbacks = (beat: StoryBeat): string[] =>
  beat.waiting.flatMap((item) => (item.callback ? [item.callback.id] : []));

/** What is in the two queues, callbacks and browser tasks alike. */
export const queued = (beat: StoryBeat): string[] =>
  [...beat.microtasks, ...beat.tasks].map((entry) => entry.id);

/** Every place that holds `id` on this beat. The tests prove it is never more than one. */
export const placesOf = (beat: StoryBeat, id: string): Place[] => [
  ...(waitingCallbacks(beat).includes(id) ? (['waiting'] as const) : []),
  ...(['microtasks', 'tasks'] as const).filter((queue) => beat[queue].some((e) => e.id === id)),
  ...(beat.frames.some((f) => f.id === id) ? (['stack'] as const) : []),
];

/** Where a callback is on this beat, or undefined when it is nowhere. */
export const placeOf = (beat: StoryBeat, id: string): Place | undefined => placesOf(beat, id)[0];

/** The id of the waiting item that holds a callback. */
export const holderOf = (beat: StoryBeat, id: string): string | undefined =>
  beat.waiting.find((item) => item.callback?.id === id)?.id;

/** The id of the top frame. Undefined when the stack is empty. */
export const running = (beat: StoryBeat): string | undefined => beat.frames.at(-1)?.id;

/** True when a frame is on the stack. When it is false, `line` is the line that asked. */
export const codeRuns = (beat: StoryBeat): boolean => beat.frames.length > 0;

/** What to say under the code when none of it is running. */
export function idleNote(beat: StoryBeat): string | undefined {
  if (codeRuns(beat)) return undefined;
  return beat.line === STORY_CODE.split('\n').length
    ? 'No code is running. The script has ended.'
    : `No code is running. Line ${beat.line} asked for this.`;
}

/**
 * The queue entry whose work is on the stack, and the queue it was taken from: the entry of the
 * beat before, as each event here is finished before the next. Undefined when the stack is empty
 * or runs the script. For `onClick-call` it is `click-task`, which calls the listener.
 */
export function runningEntry(
  beat: StoryBeat
): { entry: QueueEntry; from: 'microtasks' | 'tasks'; frameId: string } | undefined {
  const frameId = running(beat);
  const before = STORY_BEATS[STORY_BEATS.indexOf(beat) - 1];
  if (frameId === undefined || !before) return undefined;
  for (const from of ['microtasks', 'tasks'] as const) {
    const entry = before[from][0];
    if (entry) return { entry, from, frameId };
  }
  return undefined;
}

/** The Console as it stands on `beat`: every line so far, and how many of them are new. */
export function consoleAt(beat: StoryBeat): { lines: string[]; fresh: number } {
  const lines = STORY_BEATS.slice(0, STORY_BEATS.indexOf(beat) + 1).flatMap((b) => b.prints ?? []);
  return { lines, fresh: beat.prints === undefined ? 0 : 1 };
}
