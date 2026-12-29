/**
 * The timer is already due: why `setImmediate` still runs first. Rendered in 2D only.
 * Spec: docs/stories/nodejs/the-timer-is-already-due.md
 *
 * One program, run once in Node.js. Every beat is a full snapshot, taken after the beat's event has
 * had its effect: the call stack, the microtask queue, the thread pool, and the three phases of the
 * event loop that matter here. A callback keeps one id wherever it waits and when it runs.
 *
 * The types are the story's own. In the shared snapshot a timer that fires joins `tasks`; in Node a
 * due timer stays where it is until its phase comes.
 */
import type { QueueEntry, StackFrame } from '../../../shared/snapshot';

export type ShotId = 'overview' | 'stack-pool' | 'pool-loop' | 'stack-microtasks' | 'stack-loop';

/** The phases with a column, in the order of a round. */
export const LOOP_PHASES = ['poll', 'check', 'timers'] as const;
export type LoopPhase = (typeof LOOP_PHASES)[number];

export interface LoopEntry extends Omit<QueueEntry, 'source'> {
  source: 'promise' | 'immediate' | 'timeout';
  /** Timers only: the delay is over. The timer stays in its place. */
  due?: boolean;
}

export interface PoolJob {
  id: string;
  label: string;
  /** The function Node calls when the job is done. */
  callback: { id: string; label: string };
}

export interface StoryBeat {
  id: string;
  title: string;
  /** `code` in backticks is drawn as code. */
  caption: string;
  /** 1-based line in STORY_CODE: the one that runs, or the one that asked for what happens now. */
  line: number;
  shot: ShotId;
  /** Ids of frames, entries, the job and its callback, and `loop` for the marker. */
  focus: string[];
  /** What the Console gains on this beat. */
  prints?: string;
  /** Bottom of the stack first. */
  frames: StackFrame[];
  loop: { at: 'before' | LoopPhase | 'ended'; asleep: boolean };
  pool: { threads: 4; jobs: PoolJob[] };
  microtasks: LoopEntry[];
  /** Always empty in this story: `onHash` waits in its job, and runs at once when it is ready. */
  poll: LoopEntry[];
  check: LoopEntry[];
  timers: LoopEntry[];
}

export const STORY_CODE = `const { pbkdf2 } = require('node:crypto');
function onTimeout() { console.log('timeout'); }
function onImmediate() { console.log('immediate'); }
function onPromise() { console.log('promise'); }
function onHash() {
  console.log('hash');
  setTimeout(onTimeout, 0);
  setImmediate(onImmediate);
  Promise.resolve().then(onPromise);
  const end = Date.now() + 5;
  while (Date.now() < end);
}
pbkdf2('pw', 'salt', 100000, 64, 'sha512', onHash);
console.log('script end');`;

const frame = (id: string, name = `${id}()`): StackFrame => ({ id, name, slots: [] });
const mainScript = frame('main', 'main script');

const hashJob: PoolJob = {
  id: 'hash-job',
  label: 'pbkdf2',
  callback: { id: 'onHash', label: 'onHash' },
};
const working: StoryBeat['pool'] = { threads: 4, jobs: [hashJob] };
const idle: StoryBeat['pool'] = { threads: 4, jobs: [] };

const promiseEntry: LoopEntry = { id: 'onPromise', label: 'onPromise', source: 'promise' };
const immediateEntry: LoopEntry = { id: 'onImmediate', label: 'onImmediate', source: 'immediate' };
const timerEntry: LoopEntry = { id: 'onTimeout', label: 'onTimeout', source: 'timeout', delay: 0 };
const dueTimer: LoopEntry = { ...timerEntry, due: true };

export const STORY_BEATS: StoryBeat[] = [
  {
    id: 'hash-starts',
    title: 'A pool thread starts to hash',
    caption:
      'The script calls `pbkdf2`. This is slow work, so Node gives it to the thread pool, and `pbkdf2` returns at once. A pool thread computes the hash while the main thread goes on with the script. The job also keeps `onHash`, the function to call when the hash is ready.',
    line: 13,
    shot: 'stack-pool',
    focus: ['hash-job', 'onHash'],
    frames: [mainScript],
    loop: { at: 'before', asleep: false },
    pool: working,
    microtasks: [],
    poll: [],
    check: [],
    timers: [],
  },
  {
    id: 'script-ends',
    title: 'The script ends',
    caption:
      'The last line prints `script end`, and the script is finished. The stack is empty. The hash is not ready yet, so `onHash` cannot run. Now Node starts the event loop. The loop goes through its phases in a fixed order, round after round.',
    line: 14,
    shot: 'stack-pool',
    focus: ['hash-job'],
    prints: 'script end',
    frames: [],
    loop: { at: 'before', asleep: false },
    pool: working,
    microtasks: [],
    poll: [],
    check: [],
    timers: [],
  },
  {
    id: 'loop-sleeps',
    title: 'The loop sleeps in poll',
    caption:
      'No timer is set and no callback is ready. So the loop goes to the poll phase and sleeps there until something happens. It does not check again and again, and the main thread does no work. Only the pool thread is busy.',
    line: 13,
    shot: 'pool-loop',
    focus: ['loop', 'hash-job'],
    frames: [],
    loop: { at: 'poll', asleep: true },
    pool: working,
    microtasks: [],
    poll: [],
    check: [],
    timers: [],
  },
  {
    id: 'hash-ready',
    title: 'The hash is ready and onHash runs',
    caption:
      'The pool thread is done and signals the loop. The loop wakes up, still in the poll phase, and Node calls `onHash`. It prints `hash`. This is the phase where callbacks of finished I/O and finished pool work run.',
    line: 6,
    shot: 'pool-loop',
    focus: ['onHash', 'loop'],
    prints: 'hash',
    frames: [frame('onHash')],
    loop: { at: 'poll', asleep: false },
    pool: idle,
    microtasks: [],
    poll: [],
    check: [],
    timers: [],
  },
  {
    id: 'three-calls',
    title: 'Three callbacks wait in three places',
    caption:
      '`onHash` makes three calls. `setTimeout` sets a timer for `onTimeout`. `setImmediate` keeps `onImmediate` for the check phase. The promise is already fulfilled, so `onPromise` joins the microtask queue. None of them can run yet, because `onHash` is still running.',
    line: 9,
    shot: 'overview',
    focus: ['onTimeout', 'onImmediate', 'onPromise'],
    frames: [frame('onHash')],
    loop: { at: 'poll', asleep: false },
    pool: idle,
    microtasks: [promiseEntry],
    poll: [],
    check: [immediateEntry],
    timers: [timerEntry],
  },
  {
    id: 'timer-is-due',
    title: 'The timer is due, but nothing happens',
    caption:
      '`onHash` stays busy for about 5 ms. Node treats a delay of 0 ms as 1 ms, so the timer is due now. But nothing interrupts a running function. Being due only means that the timer may run. All three callbacks still wait.',
    line: 11,
    shot: 'stack-loop',
    focus: ['onTimeout', 'onHash'],
    frames: [frame('onHash')],
    loop: { at: 'poll', asleep: false },
    pool: idle,
    microtasks: [promiseEntry],
    poll: [],
    check: [immediateEntry],
    timers: [dueTimer],
  },
  {
    id: 'promise-runs',
    title: 'The promise runs before the loop moves',
    caption:
      '`onHash` ends. Before the loop goes on, Node empties the microtask queue. So `onPromise` runs and prints `promise`. The loop is still in the poll phase. The same happens after every callback, in every phase.',
    line: 4,
    shot: 'stack-microtasks',
    focus: ['onPromise'],
    prints: 'promise',
    frames: [frame('onPromise')],
    loop: { at: 'poll', asleep: false },
    pool: idle,
    microtasks: [],
    poll: [],
    check: [immediateEntry],
    timers: [dueTimer],
  },
  {
    id: 'check-comes-next',
    title: 'Check comes next, not timers',
    caption:
      'The poll phase is over. After poll comes check, so `onImmediate` runs and prints `immediate`. The timer was already due before this, and it still waits. The loop does not ask which callback has waited longest. It follows the order of its phases.',
    line: 3,
    shot: 'stack-loop',
    focus: ['onImmediate', 'onTimeout', 'loop'],
    prints: 'immediate',
    frames: [frame('onImmediate')],
    loop: { at: 'check', asleep: false },
    pool: idle,
    microtasks: [],
    poll: [],
    check: [],
    timers: [dueTimer],
  },
  {
    id: 'timers-come-last',
    title: 'Now the loop reaches timers',
    caption:
      'The loop reaches the timers phase, the last phase of this round. The timer is due, so `onTimeout` runs and prints `timeout`. Its delay was the shortest possible, but its phase came last.',
    line: 2,
    shot: 'stack-loop',
    focus: ['onTimeout', 'loop'],
    prints: 'timeout',
    frames: [frame('onTimeout')],
    loop: { at: 'timers', asleep: false },
    pool: idle,
    microtasks: [],
    poll: [],
    check: [],
    timers: [],
  },
  {
    id: 'nothing-left',
    title: 'Nothing is left, so the program exits',
    caption:
      '`onTimeout` ends. No callback waits, no timer is set, and the pool has no job. So there is nothing to wait for, and the loop does not sleep again. It ends, and the program exits.',
    line: 2,
    shot: 'overview',
    focus: ['loop'],
    frames: [],
    loop: { at: 'ended', asleep: false },
    pool: idle,
    microtasks: [],
    poll: [],
    check: [],
    timers: [],
  },
];

/** The places a callback waits or runs in. */
export type Place = 'stack' | 'pool' | 'microtasks' | LoopPhase;

/** Id of the function that runs, if one does. */
export const running = (beat: StoryBeat): string | undefined =>
  beat.frames[beat.frames.length - 1]?.id;

export const codeRuns = (beat: StoryBeat): boolean => running(beat) !== undefined;

export function placeOf(beat: StoryBeat, id: string): Place | undefined {
  const has = (items: readonly { id: string }[]) => items.some((item) => item.id === id);
  if (has(beat.frames)) return 'stack';
  if (has(beat.pool.jobs.map((job) => job.callback))) return 'pool';
  return (['microtasks', ...LOOP_PHASES] as const).find((place) => has(beat[place]));
}

/** Ids of the timers whose delay is over. */
export const dueTimers = (beat: StoryBeat): string[] =>
  beat.timers.filter((t) => t.due).map((t) => t.id);

/** Ids of every callback that only waits for its turn: microtasks, immediates and due timers. */
export const readyCallbacks = (beat: StoryBeat): string[] => [
  ...[...beat.microtasks, ...beat.poll, ...beat.check].map((e) => e.id),
  ...dueTimers(beat),
];

/** The first phase after the current one, in the order of a round, that has something to run. */
export function nextPhase(beat: StoryBeat): LoopPhase | undefined {
  const { at } = beat.loop;
  if (at === 'ended') return undefined;
  const from = at === 'before' ? 0 : LOOP_PHASES.indexOf(at) + 1;
  return [...LOOP_PHASES.slice(from), ...LOOP_PHASES.slice(0, from)].find((phase) =>
    phase === 'timers' ? dueTimers(beat).length > 0 : beat[phase].length > 0
  );
}

/** Where the running callback waited before it ran. Undefined for the script and an empty stack. */
export function runningFrom(beat: StoryBeat): Exclude<Place, 'stack'> | undefined {
  const id = running(beat);
  if (id === undefined) return undefined;
  for (let i = STORY_BEATS.indexOf(beat) - 1; i >= 0; i--) {
    const place = placeOf(STORY_BEATS[i], id);
    if (place !== 'stack') return place;
  }
  return undefined;
}

/** Where the loop is, in a few words. */
export function loopWord({ loop }: StoryBeat): string {
  if (loop.at === 'before') return 'not started yet';
  if (loop.at === 'ended') return 'ended';
  return loop.asleep ? `asleep in ${loop.at}` : `in ${loop.at}`;
}

/** What stands under the code while no line runs. */
export function idleNote(beat: StoryBeat): string | undefined {
  if (codeRuns(beat)) return undefined;
  if (beat.loop.at === 'before') return 'No code is running. The script has ended.';
  if (beat.loop.at === 'ended') return 'No code is running. The program has ended.';
  return `No code is running. The loop waits for the hash that line ${beat.line} asked for.`;
}

/** The Console as it stands on `beat`: every line so far, and how many of them are new. */
export function consoleAt(beat: StoryBeat): { lines: string[]; fresh: number } {
  const lines = STORY_BEATS.slice(0, STORY_BEATS.indexOf(beat) + 1).flatMap((b) => b.prints ?? []);
  return { lines, fresh: beat.prints === undefined ? 0 : 1 };
}

export const isFocused = (beat: StoryBeat, key: string): boolean => beat.focus.includes(key);
