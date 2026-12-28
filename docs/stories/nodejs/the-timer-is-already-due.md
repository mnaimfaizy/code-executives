# The Timer Is Already Due

- Module / section: nodejs › Event Loop
- Story id: `the-timer-is-already-due`
- Question: The timer is already due. Why does `setImmediate` still run first?
- Sources: `docs/RESEARCH/Node.js Ecosystem Research Report.md` › "The Strict Phases of the Event Loop" (the phases, the wait in poll, microtasks). Part of it is wrong today, and it doesn't answer the question, see "Prerequisites". Runs of the story's code, Node's and libuv's documentation and their source supply the rest, see "Claim sources". Quiz: supports `nodejs-q03`, `nodejs-q04` and `nodejs-q12`; two new questions, `nodejs-q32` and `nodejs-q33`.
- Status: draft, waiting for the owner's approval
- Ticket: #278

## Decided by the owner

1. The story is about **why `setImmediate` runs first, even when the timer is already due**.
2. **A password hash** (`pbkdf2`) starts the callback. It is slow enough to show the loop asleep in poll and a pool thread at work. The text around the story doesn't give `fs.readFile` as another example.
3. **The browser comparison** is a short table below the story, with a link to the JavaScript Event Loop story. The beats stay on Node only.
4. **A new Node view**, built from shared parts: call stack, callback cards, microtask column, colours, story controls. New are the three phases in a row (poll, check, timers), a marker for where the loop is or that it sleeps, and the thread pool with its job. Pending and close appear only as small names in their places. The Playground and the JavaScript views stay untouched.
5. **2D only.**
6. The story **replaces `EventLoopViz`**, and the old file is deleted in the story's pull request. The phase cards stay as text, corrected.
7. **Two quiz questions**, q32 and q33.
8. **One Node corrections pull request comes first**: all mistakes in the Node pages, the report and the quiz, plus the three JavaScript passages that PR #350 leaves. It waits until PR #350 is merged.

The owner also approved the outline: the 10 beats below, in this order.

**The takeaway**, shown under the story: "Being due doesn't make a timer run. Its phase has to come. After an I/O callback, check comes before timers, so `setImmediate` runs first."

## Prerequisites

The corrections pull request (decision 8) is merged before the story is built. Node lines were checked against `origin/main` at 41308fb. JavaScript lines are from PR #350's branch, `origin/fix/javascript-event-loop-text` at 1f0e71a, and must be checked again when it is merged.

### `src/features/nodejs/components/sections/EventLoop.tsx`

| Line | Current text | New text |
|---|---|---|
| 26-48 | The card "The Restaurant Analogy", with "The waiter never stands idle waiting for food" and "a kitchen team (the libuv thread pool)" | Replace the card with "What the loop does while work is running", see below the table. Open question 1 |
| 56-57 | "Watch the event loop cycle through its 6 phases. Click play to see how callbacks are processed, microtasks get VIP priority, and the libuv thread pool handles I/O operations." | "A simplified animation with 5 of the 6 phases. It doesn't run a real program, and its order isn't exact." (Until the story replaces the tool) |
| 64 | Heading "The 6 Phases of the Event Loop", nothing below it | Keep the heading. Add: "Before the first round, Node runs the timers that are already due, once. Then every round goes through the phases in this order." |
| 68, 75, 82, 89, 96, 103 | "1. Timers", "2. Pending Callbacks", "3. Idle / Prepare", "4. Poll", "5. Check", "6. Close Callbacks" | "1. Pending Callbacks", "2. Idle / Prepare", "3. Poll", "4. Check", "5. Close Callbacks", "6. Timers". The Timers card moves to the end |
| 99 | "setImmediate() is designed to run after the poll phase completes. This makes it execute before any timers in the next loop iteration." | "In a callback of the poll phase, setImmediate() always runs before a timer that you set there. Check comes before timers in the same round. In the main script, the order of the two isn't guaranteed." |
| 104 | "Close event callbacks (e.g., socket.on("close", ...)). " | "Close callbacks of handles such as sockets, e.g. after socket.destroy()." |
| 106 | "If a socket or handle is closed abruptly, the close event is emitted here, allowing cleanup." | "Not every close event comes from this phase. The close event of a file stream, for example, comes through process.nextTick()." |
| 112, 114 | `` `… from-${item.color}-50 …` ``, `` `border-${item.color}-200` ``, `` `text-${item.color}-800` `` | A fixed object with whole class names, see below the table |
| 129-130 | "Fires **immediately** after the current operation completes, before the event loop continues. Has the highest priority of all callbacks." | "Runs as soon as the current callback ends, before the event loop continues. In CommonJS code and inside callbacks, it runs before promise callbacks. At the top level of an ES module, promise callbacks run first." |
| 149-150 | "They execute after nextTick but **before** the event loop moves to the next phase." | "Node empties this queue after every callback, not only between two phases. Inside a callback, it comes after the nextTick queue." |
| 153 | "Execution Order:" | "Order in a CommonJS script or inside a callback:" |
| 167 | "🔧 libuv: The C++ Backbone" | "🔧 libuv: The C Library Behind the Loop" |
| 171 | "… (configurable via UV_THREADPOOL_SIZE up to 1024)." | Add: "Timers use neither the pool nor the operating system's I/O. libuv keeps them in its own list and checks them itself." |
| 189 | "⏱️ Timers (setTimeout, setInterval)" under "Operations Using OS Kernel" | Remove the line |

Lines 155 to 158 (the order as a list) stay. They are right under the new heading.

**New card for lines 26 to 48.** Heading: "What the loop does while work is running". Text:

> "Node runs your JavaScript on one thread. Slow work happens somewhere else. A thread pool reads files and computes password hashes. The operating system watches the network connections. In the meantime, the loop runs other callbacks that are ready.
>
> When nothing is ready, the loop sleeps in the poll phase. It wakes up when a result arrives or a timer is due. But if your own code is slow, the loop can't run anything else until that code ends."

**Lines 112 and 114.** Tailwind can't see class names that are built at runtime. I searched `src`: all 18 names are also written out in other files, so the colours should show today, but only by luck. The page wasn't opened to confirm it. Use:

```ts
const PHASE_CLASSES = {
  indigo: { card: 'from-indigo-50 border-indigo-200', title: 'text-indigo-800' },
  cyan: { card: 'from-cyan-50 border-cyan-200', title: 'text-cyan-800' },
  emerald: { card: 'from-emerald-50 border-emerald-200', title: 'text-emerald-800' },
  amber: { card: 'from-amber-50 border-amber-200', title: 'text-amber-800' },
  pink: { card: 'from-pink-50 border-pink-200', title: 'text-pink-800' },
  red: { card: 'from-red-50 border-red-200', title: 'text-red-800' },
} as const;
```

### Other Node pages

`S/` is `src/features/nodejs/components/sections/`.

| Where | Current text | New text |
|---|---|---|
| `S/Introduction.tsx`, 97-100 | "It's a single waiter (single thread) that never waits around idly. It handles thousands of requests by delegating heavy work (file reading, database queries) to a team of kitchen helpers (libuv thread pool) and picks up results when they're ready." | "It's a single waiter (single thread) that doesn't stand beside one slow request. A team of kitchen helpers (the libuv thread pool) reads files. The operating system watches the network, for example the connection to a database. Node picks up each result when it's ready, and rests when nothing is." |
| `S/RuntimeWars.tsx`, 60-61 | "Ryan Dahl chose V8 + libuv to create an event-driven, non-blocking I/O runtime." | "Ryan Dahl combined V8 with an event loop to create an event-driven, non-blocking I/O runtime. The first versions used the C libraries libev and libeio. libuv came later." |

`EventLoopViz.tsx` has mistakes too. They aren't corrected, because the story deletes the file.

### Quiz, `quiz-banks/nodejs.quiz.json`

| Question, field, line | Current text | New text |
|---|---|---|
| q03, scenario, 69 | "A diagnostics library queues both process.nextTick callbacks and Promise.then reactions from the same synchronous function and wants deterministic ordering." | "Inside an fs.readFile callback, a diagnostics library first calls .then() on a promise that is already fulfilled. Then it calls process.nextTick()." |
| q03, prompt, 70 | "True or false: in Node.js, a process.nextTick callback queued at the same moment as a Promise.then reaction will run first." | "True or false: the process.nextTick callback runs before the promise callback." |
| q03, explanation, 76 | "Node.js processes the nextTick queue before ordinary Promise microtasks, which is why excessive nextTick usage can starve other work." | "When a callback ends, Node.js empties the nextTick queue first and then the promise microtasks. It doesn't matter which was queued first. The top level of an ES module is different: that code already runs as part of the microtask queue, so promise callbacks come first there." |
| q04, scenario, 92 | "You are walking a new platform engineer through the simplified visible phases of the Node.js event loop after the current script has finished executing." | "The main script has finished. Node.js first runs the timers that are already due, once. Then it enters the first round of the event loop." |
| q04, prompt, 93 | "Arrange the event loop phases from earliest to latest for a normal Node.js iteration after the current script has finished." | "Arrange these steps in order, from the timers that run before the first round to the close callbacks of that round." |
| q04, explanation, 108 | "In the simplified view most developers use, timers run first, then pending callbacks, then poll, then check, and finally close callbacks." | "Timers that are already due run once before the loop starts. Then the round goes through pending callbacks, poll, check and close callbacks. Since libuv 1.45, which came with Node.js 20, each round ends with timers, so after close callbacks the timers have their turn again." |

Both ids, types, options, items, answers, tags and references stay valid. The answer of q03 is still "True" (index 0). The order of q04 is still timers, pending, poll, check, close.

### The research report

| Line | Current text | New text |
|---|---|---|
| 29 | "hands it to the kitchen staff (which represents the libuv thread pool and the operating system kernel) … The waiter never sits idle.13" | Only the last sentence changes: "When no result is ready and no table needs anything, the waiter rests until the next bell." |
| 31 | "Because the waiter never waits, a single individual can …" | "Because the waiter never waits beside one meal, a single individual can …" |
| 37 | "The Event Loop traverses the following distinct phases 14:" | "Before the first round, Node.js runs the timers that are already due, once. Then every round of the Event Loop goes through these phases in this order 14:" |
| 39-44 | "1. Timers Phase" to "6. Close Callbacks Phase" | The timers item moves to the end as number 6. The others become 1 to 5. In the close item, "This final phase" becomes "This phase" |
| 46 | "The Microtask queue includes resolved Promises and functions queued via process.nextTick().11 The strict rule of the Event Loop is that whenever it finishes a task at any phase, it will immediately halt and process the entire Microtask queue before transitioning to the next phase.11" | "Callbacks of settled Promises wait in the Microtask queue. Functions given to process.nextTick() wait in a queue of their own.11 After every callback, not only between two phases, Node.js empties the nextTick queue and then the Microtask queue. At the top level of an ES module, Promise callbacks come first." |

**Text the report needs**, new, after line 46:

> **setImmediate and setTimeout.** If a callback of the poll phase calls both `setTimeout(f, 0)` and `setImmediate(g)`, `g` always runs first ([The Node.js Event Loop](https://nodejs.org/en/learn/asynchronous-work/event-loop-timers-and-nexttick)). Check comes after poll, and timers come after check. A timer that is already due doesn't change this: a delay is a minimum, and the callback runs only when the loop reaches the timers phase. In the main script, the order isn't guaranteed. `setTimeout(f, 0)` waits at least 1 ms ([Timers](https://nodejs.org/api/timers.html)), and it depends on the speed of the process whether that time is over when the loop starts.
>
> **The thread pool.** The pool has four threads by default. It serves most of `fs`, asynchronous crypto such as `pbkdf2`, `dns.lookup()` and `zlib` ([UV_THREADPOOL_SIZE](https://nodejs.org/api/cli.html#uv_threadpool_sizesize)). Network sockets don't use it. The operating system watches them, and the loop picks up the results in the poll phase ([libuv, Design overview](https://docs.libuv.org/en/v1.x/design.html)).

### The three JavaScript passages that PR #350 leaves

Lines from `origin/fix/javascript-event-loop-text`. `J/` is `src/features/javascript/components/sections/`.

| Where | Current text | New text |
|---|---|---|
| `J/TaskQueues.tsx`, 209 | "setImmediate (Node.js)" in the list of macrotask sources | Remove the entry |
| `J/TaskQueues.tsx`, 214 | "ONE macrotask per event loop tick, then drain microtasks again." | "In a browser: ONE macrotask per event loop tick, then drain microtasks again. Node.js has phases instead." |
| `J/TaskQueues.tsx`, 380 | "In Node.js, process.nextTick() callbacks run before Promise microtasks, at the end of the current operation — even before the regular microtask queue. This is a Node-specific priority above standard microtasks." | "In Node.js, process.nextTick() has a queue of its own. In CommonJS code and inside callbacks, Node.js empties it before the Promise microtasks. At the top level of an ES module, the Promise callbacks run first." |
| `J/EventLoop.tsx`, 474-475 | "Lower-priority queue. Only **one macrotask** is dequeued per event loop tick — then microtasks are drained again before the next macrotask is picked up." | "Lower-priority queue. In a browser, only **one macrotask** is taken per event loop tick. Then microtasks are drained again before the next macrotask is picked up. Node.js has phases instead, see the Event Loop page of the Node.js module." |
| `J/EventLoop.tsx`, 484 and 487 | "• setImmediate (Node.js)" and "• I/O callbacks (Node.js)" | Remove both entries |

### Found while checking, not in the research

They make the same mistakes. I recommend them for the same pull request.

| Where | Current text | New text |
|---|---|---|
| Node report, 52 | "(representing File I/O and Database Queries)", about the thread pool, in the prompt for an image | "(representing File I/O and Password Hashing)" |
| JavaScript report, 105 (PR #350's branch) | "an underlying C++ library called libuv" (the name is on line 107) | "an underlying C library called libuv" |
| `J/TaskQueues.tsx`, 92 (PR #350's branch) | `'Later. Macrotask: setImmediate()'` | `'Later. Node.js check phase: setImmediate()'` |
| `J/WebAPIs.tsx`, 463 and 481 (PR #350's branch) | "Async version: callback is queued as a macrotask" and "The callback arrives as a macrotask once the OS completes the read." | "Async version: the callback runs later, in the poll phase" and "The callback runs in the poll phase, once a pool thread has finished the read." |

**Looked at and left alone.** "One Macrotask" in `J/EventLoop.tsx` (lines 123 to 125, 265) and `J/TaskQueues.tsx` (259, 936) describes the browser's loop. `S/Introduction.tsx` 250 and 313 say "6 phases", which stays right. Line 21 of the Node report says that libuv starts the pool when the process starts. libuv's source creates it on first use, and Node's documentation says it exists long before user code runs. The two don't settle it, so the line stays.

## Code

```js
const { pbkdf2 } = require('node:crypto');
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
console.log('script end');
```

14 lines, CommonJS. Prints `script end`, `hash`, `promise`, `immediate`, `timeout`.

### Checked on 2026-12-28

Node v26.12.1, Windows 11, one machine. The scripts and logs are in the session's scratchpad, in `r278/spec/`.

| Check | Result |
|---|---|
| This program, unchanged, as a file (`count.cjs`) | The same output in 100 of 100 runs |
| The same text through `node -e` (`dash-e.cjs`) | 100 of 100 |
| A copy that also records the loop count, the idle time, the clock and the caller (`verify/trace.cjs`) | 100 of 100: the loop slept before `onHash`; everything from `hash` to `timeout` was in one round; the timer was due when `onHash` ended and when `onImmediate` ran; no sleep after `onHash` |
| Time between line 7 and the end of line 9 (`early.cjs`) | Under 1 ms in 100 of 100, so the timer isn't due yet on beat 5 |
| The 10 snapshots below against 20 traced runs (`check.cjs`) | All agree |

**Other systems were only read in the source**: libuv has the same order of phases for Unix. No run on Linux or macOS exists.

**What `line` means.** On beats 4 to 9, it is the line that runs or has just run. On beats 2, 3 and 10, the stack is empty and no line runs. As in the approved story for #268, the line is then the one that asked for what happens now, or the last one that ran. A short text under the code says so:

| Beat | Line | Text under the code |
|---|---|---|
| 2 | 14 | "No code is running. The script has ended." |
| 3 | 13 | "No code is running. The loop waits for the hash that line 13 asked for." |
| 10 | 2 | "No code is running. The program has ended." |

## The model

### What is simplified

- **The phases.** In this version, Node runs timers once before the loop. Then each round is pending, idle and prepare, poll, check, close, timers (Source). The drawing shows poll, check and timers as columns, and pending and close as small names. It leaves out idle and prepare, which Node uses only internally, and the timers before the loop. No timer is set at that moment.
- **No promise about older versions.** Until libuv 1.44, timers were the first phase of a round. In a ring, the phases still follow each other in the same order. Neither the story nor the page says that Node 20 changed the output of ordinary programs.
- **0 ms is 1 ms.** The card says `timeout · 0 ms`, as in the code. The caption of beat 6 says 1 ms.
- **The timers column** stands for Node's own timer lists. Behind them, Node has one timer in libuv for all of them.
- **The pool thread** computes only the hash. Node checks the arguments before, on the main thread. Copying the result into a `Buffer` and calling `onHash` also happen on the main thread. The drawing doesn't say which of the four threads has the job.
- **Waking up.** On Windows, libuv first collects the finished work and then calls its callbacks, both between the start of poll and check. The drawing shows one step.
- **The stack.** `main script` is the module's own code. Its frame doesn't list the five functions, and `onHash()` doesn't list `end`, because neither matters here. Node's internal frames aren't drawn.
- **`process.nextTick`** has its own queue before the microtasks. The program doesn't use it, so the drawing leaves it out.

### Where things are drawn

- **The callback of the hash waits in its job**, not in the poll column. In Node, the job object keeps the function (Source, `internal/crypto/pbkdf2.js`), and nothing is ready for poll until the thread is done. So the card in the pool says `pbkdf2` and `then onHash`, and the poll column has no card on any beat. Open question 2.
- **Each callback has one place** until it runs. Its cell is always the first of its column, because no place ever holds two.
- **From a waiting place to the stack**, the story follows the convention of the Event Loop story: the callback keeps its id, its card leaves the column, and a frame with the same id appears on the stack. A small tag on the frame says where it came from: `POLL`, `MICROTASK`, `CHECK` or `TIMERS`. The card doesn't fly to the stack.
- **The timer doesn't move when it is due.** Its card stays in the timers column. The dashed outline becomes solid, and it gets the tag `DUE`. This is the difference from the JavaScript story, where a timer that fires moves into the task queue.
- **The marker** stands in the column of the current phase: `LOOP IS HERE` or `LOOP ASLEEP`. Before the loop starts and after it ends, there is no marker. The panel's title line then says `not started yet` or `ended`.

### Types

The story has its **own types**, in `src/features/nodejs/utils/theTimerIsAlreadyDueStory.ts`. They reuse `StackFrame` and `QueueEntry`, and **`src/shared/snapshot/types.ts` doesn't change**.

Why not optional additions to the shared `Snapshot`: there, `timers` are "still counting down", and a timer joins `tasks` when it fires. In Node, a due timer stays where it is. The same field with a second meaning would mislead every view that reads it. So there is nothing to coordinate with #268, which adds `waiting`, `WaitingItem` and two sources to the same file.

```ts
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
  caption: string;
  line: number;
  shot: ShotId;
  focus: string[];
  frames: StackFrame[];
  loop: { at: 'before' | LoopPhase | 'ended'; asleep: boolean };
  pool: { threads: 4; jobs: PoolJob[] };
  microtasks: LoopEntry[];
  /** Always empty in this story. */
  poll: LoopEntry[];
  check: LoopEntry[];
  timers: LoopEntry[];
}
```

`focus` holds the ids of frames, entries, the job and its callback, and the word `loop` for the marker.

### Files

| File | What happens |
|---|---|
| `src/features/nodejs/utils/theTimerIsAlreadyDueStory.ts` and its test | New |
| `src/features/nodejs/components/visualizations/2d/TheTimerIsAlreadyDue2D.tsx` | New: the view |
| `…/2d/theTimerIsAlreadyDueGeometry.ts` and its test | New: the positions |
| `src/features/nodejs/components/sections/TheTimerIsAlreadyDueStory.tsx` and its test | New: the section shell |
| `src/features/nodejs/components/sections/EventLoop.tsx` | Changed, see "What changes on the page" |
| `src/shared/components/viz/stackheap/StackFrames2D.tsx`, `stackGeometry.ts` | Reused as they are: `StackFrames`, `RegionPanel`, `stackBoxes`, `STACK_CSS` |
| `StoryCodePanel`, `StoryControls`, `useStoryPlayback`, `useStoryViewer`, `usePhoneScreen`, `useReducedMotion`, `storyLayout.ts` | Reused as they are |
| `src/shared/components/viz/eventloop/eventLoopParts.tsx` | New: `EdgeTag`, `RegionEmphasis` and the callback card, moved out of `EventLoopView2D.tsx`, where they are private. Open question 3 |
| `src/shared/components/viz/eventloop/EventLoopView2D.tsx` | Imports these parts. What it draws stays the same |
| `src/shared/components/viz/StoryConsole.tsx` | The console panel. #268 creates it in the JavaScript sections, and this story moves it here. If this story is built first, it creates it here |
| `src/shared/viz/palette.ts` and its test | Two new colour roles, see below |

`EventLoopView2D`, `eventLoopGeometry.ts`, `layout.ts`, their types, the 3D views and the Playground's lens keep their behaviour. Their tests must pass unchanged.

**Colours.** The microtask and the timer keep their roles. The immediate and the pool job get new ones, `immediate` and `poolJob`, in both variants, because the palette's test wants the same keys in both. They aren't added to `QUEUE_ROLES`, because `layout.test.ts` compares that list with the four JavaScript regions. The palette's test covers them through a list of their own.

| Role | Light: fill, stroke, solid | Dark: fill, stroke, solid |
|---|---|---|
| `immediate` | `#dbeafe`, `#2563eb`, `#60a5fa` | `#172554`, `#60a5fa`, `#2563eb` |
| `poolJob` | `#e7e5e4`, `#57534e`, `#a8a29e` | `#292524`, `#a8a29e`, `#78716c` |

By calculation, text on these fills has a contrast of at least 6.0:1, each stroke at least 4.2:1, and no colour repeats one of another entity's.

## Shots

| Shot | Must keep in frame | Used on |
|---|---|---|
| overview | everything | 5, 10 |
| stack-pool | the stack and the thread pool | 1, 2 |
| pool-loop | the thread pool and the event loop | 3, 4 |
| stack-loop | the stack and the event loop | 6, 8, 9 |
| stack-microtasks | the stack and the microtask queue | 7 |

The story is 2D only and always shows the whole drawing. As in the Event Loop story, the shot decides which regions get the heavier outline. `overview` draws them alike.

## Beats

Each beat is the snapshot after its event has had its effect.

| # | id | Line | Shot | Focus | Title | Caption (≤ 60 words) | Prints |
|---|---|---|---|---|---|---|---|
| 1 | hash-starts | 13 | stack-pool | `hash-job`, `onHash` | A pool thread starts to hash | The script calls `pbkdf2`. This is slow work, so Node gives it to the thread pool, and `pbkdf2` returns at once. A pool thread computes the hash while the main thread goes on with the script. The job also keeps `onHash`, the function to call when the hash is ready. |  |
| 2 | script-ends | 14 | stack-pool | `hash-job` | The script ends | The last line prints `script end`, and the script is finished. The stack is empty. The hash is not ready yet, so `onHash` cannot run. Now Node starts the event loop. The loop goes through its phases in a fixed order, round after round. | `script end` |
| 3 | loop-sleeps | 13 | pool-loop | `loop`, `hash-job` | The loop sleeps in poll | No timer is set and no callback is ready. So the loop goes to the poll phase and sleeps there until something happens. It does not check again and again, and the main thread does no work. Only the pool thread is busy. |  |
| 4 | hash-ready | 6 | pool-loop | `onHash`, `loop` | The hash is ready and onHash runs | The pool thread is done and signals the loop. The loop wakes up, still in the poll phase, and Node calls `onHash`. It prints `hash`. This is the phase where callbacks of finished I/O and finished pool work run. | `hash` |
| 5 | three-calls | 9 | overview | `onTimeout`, `onImmediate`, `onPromise` | Three callbacks wait in three places | `onHash` makes three calls. `setTimeout` sets a timer for `onTimeout`. `setImmediate` keeps `onImmediate` for the check phase. The promise is already fulfilled, so `onPromise` joins the microtask queue. None of them can run yet, because `onHash` is still running. |  |
| 6 | timer-is-due | 11 | stack-loop | `onTimeout`, `onHash` | The timer is due, but nothing happens | `onHash` stays busy for about 5 ms. Node treats a delay of 0 ms as 1 ms, so the timer is due now. But nothing interrupts a running function. Being due only means that the timer may run. All three callbacks still wait. |  |
| 7 | promise-runs | 4 | stack-microtasks | `onPromise` | The promise runs before the loop moves | `onHash` ends. Before the loop goes on, Node empties the microtask queue. So `onPromise` runs and prints `promise`. The loop is still in the poll phase. The same happens after every callback, in every phase. | `promise` |
| 8 | check-comes-next | 3 | stack-loop | `onImmediate`, `onTimeout`, `loop` | Check comes next, not timers | The poll phase is over. After poll comes check, so `onImmediate` runs and prints `immediate`. The timer was already due before this, and it still waits. The loop does not ask which callback has waited longest. It follows the order of its phases. | `immediate` |
| 9 | timers-come-last | 2 | stack-loop | `onTimeout`, `loop` | Now the loop reaches timers | The loop reaches the timers phase, the last phase of this round. The timer is due, so `onTimeout` runs and prints `timeout`. Its delay was the shortest possible, but its phase came last. | `timeout` |
| 10 | nothing-left | 2 | overview | `loop` | Nothing is left, so the program exits | `onTimeout` ends. No callback waits, no timer is set, and the pool has no job. So there is nothing to wait for, and the loop does not sleep again. It ends, and the program exits. |  |

10 beats.

### Full snapshots

| # | Stack | Loop is at | Pool | Microtasks | Poll | Check | Timers | Console so far |
|---|---|---|---|---|---|---|---|---|
| 1 | `main script` | not started | job | empty | empty | empty | empty | nothing |
| 2 | empty | not started | job | empty | empty | empty | empty | script end |
| 3 | empty | poll, **asleep** | job | empty | empty | empty | empty | script end |
| 4 | `onHash()` | poll | no job | empty | empty | empty | empty | script end, hash |
| 5 | `onHash()` | poll | no job | `onPromise` | empty | `onImmediate` | `onTimeout`, not due | script end, hash |
| 6 | `onHash()` | poll | no job | `onPromise` | empty | `onImmediate` | `onTimeout`, **due** | script end, hash |
| 7 | `onPromise()` | poll | no job | empty | empty | `onImmediate` | `onTimeout`, **due** | script end, hash, promise |
| 8 | `onImmediate()` | check | no job | empty | empty | empty | `onTimeout`, **due** | script end, hash, promise, immediate |
| 9 | `onTimeout()` | timers | no job | empty | empty | empty | empty | script end, hash, promise, immediate, timeout |
| 10 | empty | ended | no job | empty | empty | empty | empty | script end, hash, promise, immediate, timeout |

- The pool has four threads on every beat. "Job" is `pbkdf2`, then `onHash`.
- "Not due" is the timer with its delay still running. "Due" has the tag `DUE`.
- The poll column has no card on any beat, see "Where things are drawn".

## Aha beats

| Beat | Naive model it breaks | Helper that proves it |
|---|---|---|
| **#3 `loop-sleeps`** | "The loop spins and asks again and again whether something is ready" | `readyCallbacks(beat)` is empty, no timer is set, the stack is empty and the pool has the job. `loop` is `poll`, asleep |
| **#6 `timer-is-due`** | "When the time is over, the timer's callback runs" | `dueTimers(beat)` is `onTimeout`, while `running(beat)` is still `onHash` and `placeOf(beat, 'onTimeout')` is still `timers` |
| **#8 `check-comes-next`** | "The timer has waited longer, or was set first, so it goes first" | On beat 7, `dueTimers` is `onTimeout`, but `nextPhase(beat)` is `check`. On beat 8, `running` is `onImmediate` and `placeOf(beat, 'onTimeout')` is `timers` |

Helpers, all pure:

- `running(beat)`: the id of the top frame. `codeRuns(beat)`: true when there is one.
- `placeOf(beat, id)`: `stack`, `pool`, `microtasks`, `check`, `timers` or undefined.
- `dueTimers(beat)`, `readyCallbacks(beat)`: due timers, immediates and microtasks.
- `nextPhase(beat)`: the first phase after the current one, in the order of a round, that has something to run. A timer counts only when it is due.
- `runningFrom(beat)`: where the running callback waited, found by looking back, as `runningEntry` does in the Event Loop story. It gives the frame's tag. For `pool`, the tag is `POLL`.
- `loopWord(beat)`, `idleNote(beat)`, `consoleAt(beat)`, `isFocused(beat, key)`.

## What the beat model's tests must prove

Besides the usual checks (10 beats, unique ids, valid lines, existing focus keys, titles of at most 8 words and captions of at most 60):

1. One test per aha beat, as in the table above.
2. **One place at a time.** On every beat, each callback is in at most one place. The paths are: `onHash` pool, stack; `onPromise` microtasks, stack; `onImmediate` check, stack; `onTimeout` timers, stack.
3. **The loop only moves forward**: before, poll, check, timers, ended. It sleeps on beat 3 only.
4. **Microtasks first.** The loop never moves to another phase while a microtask waits.
5. **A due timer stays due** and keeps its place until it runs.
6. **`idleNote`** has a text on beats 2, 3 and 10, and none on the others.
7. **The program itself.** The test runs `STORY_CODE` once with `node -e` in a new process. The output must equal the lines that the beats print. In CI, this is also the first run on Linux. jsdom can't replace it, because it has no `setImmediate` phases of its own.

## The 2D view on desktop and on a phone

Two rows. Above stand the stack, the microtask queue and the thread pool. Below, across the full width, stands the event loop with its three columns. On a phone, the thread pool gets a flat row of its own between the two.

| Units | Desktop | Phone |
|---|---|---|
| `viewBox` | 590 × 336 | 410 × 410 |
| Call stack: x, y, width × height | 4, 4, 188 × 138 | 4, 4, 197 × 138 |
| Microtask queue | 201, 4, 188 × 138 | 209, 4, 197 × 138 |
| Thread pool | 398, 4, 188 × 138 | 4, 150, 402 × 66 |
| Event loop | 4, 150, 582 × 182 | 4, 224, 402 × 182 |
| One phase column, and the space between two | 170 × 124, 30 | 123 × 124, 10.5 |
| Card in a phase, width × height | 158 × 46 | 111 × 46 |

- **Text** is 12 units, and frame names are 13. **The tags are 12 units too.** The existing tags use 11, which would be 9.2px at 360px. So `EdgeTag` gets an optional size, and its default stays 11.
- **Captions and notes**: `CALL STACK`, "running now"; `MICROTASK QUEUE`, "all, after each callback"; `THREAD POOL`, "4 threads, 1 at work" or "4 threads, 0 at work"; `EVENT LOOP` with the loop's state on the right.
- **The columns**: `POLL`, "finished work"; `CHECK`, "setImmediate"; `TIMERS`, "setTimeout". A small arrow leads from each column to the next.
- **The small names** stand above the columns: `pending` before poll, and `close` between check and timers. They have no box and no card.
- **In a column**, from top to bottom: the name, the note, the marker, the card.
- **The job's card** says `pbkdf2`, `then onHash`, with the tag `HASHING`.
- **Empty places** say `empty`. The pool says `no job`.

**Checked by calculation** (`layout.log`), all 10 beats in both layouts: no box or text overlaps another, every text fits, and nothing leaves the drawing. The tightest text is `LOOP IS HERE` on a phone, with 98% of its space. The text widths are Helvetica's plus 12%, and 0.61 em for the code font.

**Label size**, with the formulas in `storyLayout.ts`, `inset: 2`, and no fixed height for the viewer box. These sizes are **computed, not rendered**:

| Page width | Layout | 12-unit label | Drawing |
|---|---|---|---|
| 360 | phone | 10.0px | 342 × 342px |
| 375 | phone | 10.4px | 357 × 357px |
| 390 | phone | 10.8px | 372 × 372px |
| 640 | desktop | 10.0px | 492 × 280px |
| 768 | desktop | 12.6px | 620 × 353px |
| 1023 | desktop | 17.7px | 875 × 498px |
| 1024 | desktop | 12.2px | 604 × 344px |
| 1280 | desktop | 17.4px | 860 × 490px |
| 1440 | desktop | 20.7px | 1020 × 581px |
| 1535 | desktop | 22.6px | 1115 × 635px |
| 1536 | desktop | 13.9px | 684 × 389px |
| 1920 | desktop | 13.9px | 684 × 389px |

`storyLayout.ts` has no formula for 640 to 1023px. There, the page has no sidebar and takes 146px from the width: `sm:px-6` in `App.tsx`, `sm:p-6` in `NodeJSPage.tsx`, and the story's own padding and border.

**The story needs the full page width, and the page already gives it.** The Event Loop section uses `SectionLayout` without a sidebar, so its main content is not in the two-thirds column. The story doesn't depend on the prop from #273. Two conditions: nobody adds a sidebar to this section, and the story stands directly in the main content, not inside a `ThemeCard`, whose padding would make it narrower.

Requirements:

1. 12-unit labels are at least 10px at every width in the table.
2. The `viewBox` is the same on all 10 beats.
3. On a phone, the whole drawing shows without scrolling inside it, and the page doesn't scroll sideways. Below `sm`: `usePhoneScreen` and `STORY_PHONE_BLEED`. The code may scroll sideways in its own panel.
4. Code, caption and console use `STORY_SPLIT`: above the drawing, and beside it from 1536px.
5. Motion follows `useReducedMotion`. The marker moves from column to column, and cards and frames fade in.
6. States differ by words and outlines, not by colour alone. Text keeps a contrast of at least 4.5:1.
7. The drawing has `role="img"` and a label with the beat's title, the running function, where the loop is, whether it sleeps, the pool's job, and what waits where.

**Not measured:** text widths in a browser, above all the marker on a phone, and whether the drawing and its caption fit on one phone screen.

## What changes on the page

**`S/EventLoop.tsx`:**

- The card "Interactive Event Loop Visualization" (lines 50 to 60) and the import in line 5 go.
- **The story stands directly below the hero**, before the card about slow work.
- The story's intro: "One program, run once in Node.js. The three columns are phases of the event loop, from left to right. After timers, the next round begins. Watch where each callback waits, and where the loop is."
- Below the story, the takeaway, then the warning and the table.

The warning:

> "Inside an I/O callback, as here, this order is certain. In the main script, the order of `setTimeout(f, 0)` and `setImmediate(g)` isn't guaranteed. The timer needs at least 1 ms. If that time is over when the loop starts, the timer runs first. If not, the immediate runs first."

The table, "The event loop in a browser and in Node.js":

| | Browser | Node.js |
|---|---|---|
| After each callback | All microtasks run | All microtasks run |
| What comes next | One task. The browser chooses between its task queues | The next phase, in a fixed order |
| In one round | One task | All due timers, all waiting immediates, and I/O that is ready |
| `setImmediate` | Doesn't exist | Has its own phase, check |
| When nothing is ready | The loop waits | The loop sleeps in poll. If nothing is left to wait for, the program exits |

The link under it: "See the browser's side in the JavaScript Event Loop story", to `/javascript?section=Event%20Loop%20%26%20Coordination`. The label there is `Event Loop & Coordination`, not `Event Loop`.

The corrected phase cards, the microtask cards and the libuv lists stay below.

**Deleted:** `src/features/nodejs/components/visualizations/2d/EventLoopViz.tsx` (580 lines).

**Not changed:** `Sidebar.tsx`, `moduleNavigation.ts` and the section label. There is no Playground link: the program needs `node:crypto`, and the Playground runs code in the browser.

**Tests:** the section test holds the label sizes above, the phone `viewBox` below `sm`, that the beat stays when the phone turns, and the text under the code. `StoriesOnPhones.test.tsx` covers the JavaScript stories and expects a width of 444, so this story has its own phone test. A page test checks the takeaway, the warning, the table and its link, and that the phase cards are still there.

## Checked: does anything else become wrong or break?

- **Imports and exports.** Only `EventLoop.tsx` (lines 5 and 59) uses the old tool. `src/features/nodejs/index.ts` exports only the page.
- **Tests.** The Node module has no tests today, and no test names the tool.
- **Quiz references.** The label `Event Loop` stays, so all references stay valid. No question describes the tool. The bank goes from 31 to 33 questions. I found no page or test that counts them.
- **Home.** `src/pages/Home.tsx` says "103+" visualizations in line 247 and "96+" in lines 319, 343 and 376. One tool goes and one story comes, so the story changes neither. That the numbers differ is an older problem.
- **README and other documents.** None names the tool.
- **What learners lose:** the speed buttons stay in the story's controls. The tool's animation of pending and close callbacks goes. Those phases stay as text.

## Deliberately left out

- `process.nextTick`, more than one microtask, `await`, and an immediate inside an immediate.
- The same program with `fs.readFile`. q32 asks about it.
- A full thread pool. q33 asks about it.
- What happens in pending, idle, prepare and close.
- Older versions of Node, and what changed with libuv 1.45.
- A question to the learner before beat 8. The Event Loop story has one, and it isn't in the approved outline.
- Speed. The times in the captions are only about 5 ms and 1 ms, and both come from the program.

## Claim sources

**Run (spec)** is a run listed under "Code". **Run**, **Doc**, **Source** and **Inferred** are the labels of the research for this ticket, for Node v26.12.1 and libuv 1.52.1. **Report** is the research report named at the top.

| Beat | Claim | Source |
|---|---|---|
| 1 | The hash runs in the thread pool | Doc: [`crypto.pbkdf2`](https://nodejs.org/api/crypto.html), "uses libuv's threadpool" |
| 1 | `pbkdf2` returns at once, and the script goes on | Run (spec): `script end` comes before `hash` |
| 1 | The job keeps `onHash` | Source: `lib/internal/crypto/pbkdf2.js`, `job.ondone`, printed from the installed version |
| 2 | The hash isn't ready when the script ends | Run (spec): the loop slept afterwards, before `onHash` |
| 2 | The phases have a fixed order | Report, lines 35 to 44. Source: `uv_run`, `win/core.c`, lines 701 to 765, and `unix/core.c`, lines 427 to 492 |
| 3 | The loop sleeps in poll and doesn't spin | Run (spec): the idle time grew by more than 5 ms. Source: with no timer and no immediate, poll waits without a limit. Report, line 42 |
| 3 | Only the pool thread is busy | Inferred from the idle time and the documentation above |
| 4 | The thread signals the loop, and `onHash` runs in poll | Source: `threadpool.c` and `uv_run`. Doc: [Design overview](https://docs.libuv.org/en/v1.x/design.html) |
| 5 | Three places | Source: Node's timer lists, its immediate list, and V8's microtask queue |
| 5 | None has run yet, and the timer isn't due | Run (spec) |
| 6 | About 5 ms, and the timer is due | Run (spec) |
| 6 | 0 ms is treated as 1 ms | Doc: [Timers](https://nodejs.org/api/timers.html), a delay "less than `1`" is set to `1` |
| 6 | Nothing interrupts a running function | Run (spec): the timer is due when `onHash` ends and hasn't run |
| 7 | The promise runs before the loop goes on | Run (spec): `promise` comes before `immediate`, in the same round. Source: `InternalCallbackScope::Close` in `callback.cc` |
| 7 | After every callback, in every phase | Source: `callback.cc` and `internal/timers.js`, since Node 11. Run: 100 of 100 with two timers and with two immediates |
| 8 | Check comes after poll, before timers | Source: `uv_run`. Doc: [The Node.js Event Loop](https://nodejs.org/en/learn/asynchronous-work/event-loop-timers-and-nexttick). Run (spec): `processImmediate` calls it, in the same round |
| 8 | The timer was already due before this | Run (spec) |
| 9 | Timers are the last phase of the round | Source: `uv_run`. JavaScript can't see where a round ends |
| 9 | `onTimeout` runs in the timers phase | Run (spec): `processTimers` calls it |
| 10 | The loop doesn't sleep again and ends | Run (spec): no idle time after `onHash`, and `beforeExit` follows `timeout`. Report, line 35 |
| Page | After an I/O callback, the immediate is always first | Doc: the same guide, "always executed first". Run: `fs.readFile` 200 of 200, and again 100 of 100 for this spec; `fs.stat` with a timer 20 ms overdue 200 of 200 |
| Page | In the main script, the order isn't guaranteed | Doc: the same guide, "non-deterministic". Run: immediate first in 287 of 300, timeout first in 13. Source for the reason |
| Page | Browser: one task, and a choice between queues | Doc: [HTML, event loop processing model](https://html.spec.whatwg.org/multipage/webappapis.html#event-loop-processing-model), "in an implementation-defined manner" |
| Page | Microtasks after each callback in both | Run: Chrome 3 of 3, Node 100 of 100 |
| Page | No `setImmediate` in a browser | Run in Chrome, and not in the HTML Standard |
| Page | What runs in one round of Node | Source |

## Quiz

Two questions for `quiz-banks/nodejs.quiz.json`. The bank has 31 questions and ends at `nodejs-q31`. Both are single-choice, `expert` like the others, and reference `Event Loop`, an exact label in `moduleNavigation.ts`.

**nodejs-q32**

- Scenario: "A script reads a small file with fs.readFile. Inside the callback, it calls setTimeout(onTimeout, 0) first and setImmediate(onImmediate) second."
- Prompt: "Which of the two callbacks runs first?"
- Options:
  1. "onTimeout, because it was set first"
  2. "onTimeout, but only if its delay is already over when the callback ends"
  3. **"onImmediate, always"** (correct, index 2)
  4. "It can change from run to run"
- Explanation: "The callback of fs.readFile runs in the poll phase. After poll comes check, where immediates run, and only then timers. So onImmediate always runs first, even if the timer is already due. In the main script the order isn't guaranteed, but here it is."
- Tags: `event-loop-phases`, `setimmediate`, `timers`, `poll`

**nodejs-q33**

- Scenario: "A server uses the default thread pool. It starts eight crypto.pbkdf2 calls at the same moment. Right after that, it calls fs.stat, and a short message arrives on a TCP socket that is already open. The main thread has nothing else to do."
- Prompt: "What happens to the two callbacks?"
- Options:
  1. "Both wait until all eight hashes are done"
  2. **"The socket callback runs soon, but fs.stat waits for a free pool thread"** (correct, index 1)
  3. "The fs.stat callback runs soon, but the socket waits for a free pool thread"
  4. "Both run soon, because pbkdf2 and fs.stat are asynchronous"
- Explanation: "The pool has four threads by default. The eight hashes fill all four, and four more hashes wait in line. fs.stat needs a pool thread too, so it waits behind them. Sockets don't use the pool. The operating system watches them, and the loop, which isn't blocked, runs the socket callback in the poll phase."
- Tags: `libuv`, `threadpool`, `sockets`, `latency`
- Run again for this spec, 10 times: the socket answered after 2 to 3 ms, the first hash was done after 182 to 284 ms, and `fs.stat` after 413 to 538 ms, always after the first four hashes.

## UNSOURCED

- **Linux, macOS and other versions of Node.** Only v26.12.1 on Windows was run. For Unix, only the source was read.
- Until the corrections pull request adds the proposed text, beats 1, 4, 6, 8 and 9 are outside the report. They rest on the runs, the documentation and the sources above.
- That the loop takes check before timers *because* of the phase order can't be measured from JavaScript. The runs show the result, and the source shows the reason.
- How common the wrong ideas under "Aha beats" are. They aren't measured.
- How browsers other than Chrome behave. The table rests on the HTML Standard.

## Open questions

1. **Should the restaurant card on the Event Loop page go?** It says that the waiter never stands idle, and the story shows the loop asleep. **Recommendation: replace it with the literal text above.** The Introduction keeps its waiter, corrected. If the card should stay, its sentence becomes: "The waiter doesn't stand beside one dish. When no dish is ready and no table needs anything, the waiter rests until the next bell."
2. **Is it right that the poll column never holds a card?** The outline gives each phase its waiting callbacks. But `onHash` waits in its job until the hash is ready, and then it runs at once. **Recommendation: yes.** The marker stands in poll on beats 3 to 7, so the column still has its part.
3. **May the story move three drawing parts and the console panel into shared files?** The parts are private in `EventLoopView2D.tsx`, which the Playground also uses. **Recommendation: yes, after #268 is merged**, because #268 changes the same file. What the Playground and the JavaScript views draw doesn't change, and their tests stay as they are. The alternative is a second copy of the card in the Node module.
