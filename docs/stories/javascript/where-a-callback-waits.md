# Where a Callback Waits

- Module / section: javascript › Web APIs & Platform
- Story id: `where-a-callback-waits`
- Question: You hand a function to `setTimeout`, `fetch` or `addEventListener`. Where is it until it runs?
- Sources: `docs/RESEARCH/JavaScript Execution Flow Report.md` › 3.2 (Web APIs belong to the browser), 4.3 (slow work is handed to them), 5.1 and 5.3 (the empty stack, microtasks before the next task). The report's account of **where the callback is** is wrong today, see "Prerequisite". The HTML, DOM and Fetch standards and ECMA-262 supply the rest, see "Claim sources". Quiz ids it supports: javascript-q07 (which work is a microtask), q11 and q31 (a click, a promise reaction, a timer), q27 (the host provides timers, networking and the DOM), plus two new questions (see "Quiz").
- Status: approved by the owner on 2026-12-27, with all recommendations (see "Approved decisions" at the end)
- Ticket: #268

The Event Loop story asks which **queued** callback runs next. This story ends where that one starts: it shows where a callback is before it reaches a queue, and that a click listener never enters one.

## Decided by the owner

1. This story and #264 (a frozen-page scenario) stay **separate**. This one is about the time before a queue. The timer is only a familiar start.
2. **`fetch` is shown exactly.** The browser holds the request, and `onResponse` is a reaction on the pending promise. When the response headers arrive, a networking task is queued. It fulfils the promise, and then `onResponse` joins the microtask queue. There is no `response.json()`.
3. Events come **one at a time**, each finished before the next, so the story claims no order between ready tasks.
4. One area, **"Waiting, not in a queue"**, replaces the event loop drawing's timers area. It holds the timer with its callback, the request, the promise with `onResponse`, and the button with `onClick`, each labelled with who keeps it. The stack and both queues look as in the Event Loop story. The addition to the shared snapshot is optional, so the Playground and the existing stories do not change.
5. **2D only**: no 3D view and no toggle.
6. The story goes on the Web APIs page after "API Call Lifecycle" and **replaces the page's interactive tool**. Text and code examples stay. The Task Queues page links to the story.
7. The **wrong statements** on both pages and in the research report are corrected first, in their own pull request.
8. The quiz gets **two new questions**. Existing ids stay.
9. **No Playground link.**

## Prerequisite

The correction pull request (decision 7) must be merged before the story is built. These statements would contradict the story on its own page or in its source. Line numbers are from `main` at 41308fb.

| Where | Line | It says | The story shows |
|---|---|---|---|
| `WebAPIs.tsx` | 222 | Every finished call pushes its callback onto the task queue | Beats 8 and 9: a `fetch` reaction joins the microtask queue, after a task |
| `WebAPIs.tsx` | 405, 417 | `.then` callbacks become microtasks when the response arrives | A task comes first and fulfils the promise |
| `TaskQueues.tsx` | 211, 373 | DOM event callbacks are macrotasks | Beats 11 and 12: the task delivers the event, and the listener is never queued |
| Report | 125, 131, 135 | The callback itself is placed in a queue, clicks included | As above |
| Report | 167 | Promise callbacks move "from the Web APIs" to the microtask queue | Beats 3 and 9: they move from the promise |

The pull request also covers statements this story does not touch, such as rendering order and the 4 ms clamp. Its own description lists them all.

## Code

```js
function onTimeout() { console.log('timeout'); }
function onResponse() { console.log('response'); }
function onClick() { console.log('click'); }
const button = document.querySelector('button');
setTimeout(onTimeout, 100);
fetch('/api/user').then(onResponse);
button.addEventListener('click', onClick);
console.log('script end');
```

8 lines. It needs a page with a `<button>` and a server that answers `/api/user`.

**Checked on 2026-12-27** in headless Chrome 149.0.7827.55, with a local server that sent the response headers after 400 ms and trusted clicks sent through the browser's debugging protocol:

| Check | Result |
|---|---|
| Order, 5 of 5 runs | `script end` (0 to 1 ms), `timeout` (101 to 103 ms), `response` (403 ms), `click` |
| Second click | `click` printed again, in every run |
| Listener list, read before and after the first click | The same single `click` listener both times, `once` false |
| Stack inside `onTimeout`, `onResponse` and `onClick` | One frame each, with no script frame below it |
| Body finished 500 ms after the headers (1 run) | `onResponse` still ran at 403 ms, so it did not wait for the body |
| Server answers with status 500 (1 run) | `onResponse` ran as before |

`timeout` comes before `response` only because this server needs 400 ms. The captions say "in this run".

## Regions and entities

| Region | Snapshot field | Holds |
|---|---|---|
| Call stack | `frames` | At most one frame in this story |
| Microtask queue | `microtasks` | `onResponse`, on beat 9 |
| Task queue | `tasks` | One task, on beats 6, 8 and 11 |
| **Waiting, not in a queue** | `waiting` (new) | Four fixed places, below |

`objects` is always empty, as in the Event Loop story. `timers` is absent, because this area replaces it.

The drawing has one task queue. A browser may have several, and the section's intro says so (see "What this replaces").

### The waiting area

| Item id | Kind | Label | Callback it holds | Keeper line | Cell | State words |
|---|---|---|---|---|---|---|
| `timer` | timer | `timer, 100 ms` | `onTimeout` | `kept by the browser` | 0,0 | counting, then ended |
| `request` | request | `request /api/user` | none | `kept by the browser` | 0,1 | in flight, then answered |
| `promise` | promise | `promise` | `onResponse` | `kept by the promise` | 0,2 | pending, then fulfilled |
| `button` | element | `button` | `onClick` | `kept by the button` | 0,3 | listening |

- The keeper line names who keeps the **callback**. The request has none, so there the line names who keeps the request, and the card says `no callback here`.
- `request` links to `promise` (`settles`), because the browser's fetch code holds the promise it will fulfil. That is why the two stand together. The order is the order of the code.
- **Why "kept by the button" and not "by the browser":** in the DOM standard each event target has its own event listener list, and the listener is in the button's. The browser made the button, but the list belongs to that one element. The timer is different: the standard keeps it in a map that belongs to the window, and the page has no object for it, only a number.
- **An item's last change stays for one beat.** On the beat where an item has done its part, it is drawn once more with `state: 'done'`, without a callback and without a keeper line. On the next beat it is gone. The rule applies to the timer (beat 6), the request (beat 8) and the promise (beat 9). The button never gets there.
- The request leaves although its body may still be arriving. The program never reads the body, and nothing waits for it.

### The optional type addition

For `src/shared/snapshot/types.ts`. No existing field changes.

```ts
/**
 * Where a queued callback came from: [existing text]. `networking` and `user interaction` are
 * story only: a task of the browser's own steps, which is not a callback.
 */
export type QueueSource =
  | 'promise' | 'await' | 'queueMicrotask' | 'timeout' | 'interval'
  | 'networking' | 'user interaction';

/**
 * Story only: something outside every queue that a callback is waiting for. `done` = it has done
 * its part and is drawn for the last time.
 */
export interface WaitingItem {
  id: string;
  kind: 'timer' | 'request' | 'promise' | 'element';
  label: string;
  state: 'waiting' | 'done';
  /** The callback it holds. Absent when it holds none, or no longer does. */
  callback?: { id: string; label: string };
  /** Who keeps the callback, or the item itself when it never holds one. */
  keptBy: string;
  /** The id of the promise a request will settle. */
  settles?: string;
  cell: Cell;
}

// In Snapshot:
  /**
   * Story only: what callbacks wait for before they reach a queue. Not a queue. It takes the
   * place of `timers`, which is then absent. Absent in every trace.
   */
  waiting?: WaitingItem[];
```

- The comment above `microtasks`, `tasks` and `timers` says the three are "present together". It needs "except when `waiting` replaces `timers`".
- The two new sources are only ever **added** to the union. The tracer never emits them, and nothing on `main` switches over every source (searched on 2026-12-27).
- `EVENT_LOOP_REGIONS` and `QUEUE_REGIONS` stay as they are, because the 3D view and the Playground's lens read them. The 2D view draws the waiting area only when `waiting` is present.

### Ids: what moves and what does not

| Callback | Where its id is, beat by beat |
|---|---|
| `onTimeout` | in `timer` (2 to 5), in `tasks` (6), on the stack (7) |
| `onResponse` | in `promise` (3 to 8), in `microtasks` (9), on the stack (10) |
| `onClick` | in `button` (4 to 12), never anywhere else |

Three points follow from this:

1. **The timer's task keeps the callback's id and name.** Strictly, the queue holds a task whose steps call `onTimeout`. The Event Loop story draws that task as `onTimeout`, and so does this one: calling it is the task's work, and the callback has left the timer. The caption says "a task that will call `onTimeout`".
2. **The other two tasks are not callbacks**, so they get ids and labels of their own, which say what the task does:

   | Entry id | Label | Source |
   |---|---|---|
   | `response-task` | `fulfil the promise` | `networking` |
   | `click-task` | `deliver the click` | `user interaction` |

   A function's name is drawn in the code font. These labels use the normal font, because no such name exists in the code. The view derives this from the source.
3. **The frame of `onClick` has the id `onClick-call`.** On beat 12 the listener is on the button and one call of it is on the stack. They are two things, so they have two ids. The frame's name is still `onClick()`.

### Frames

| Frame id | Name | Slots |
|---|---|---|
| `global` | `global` | `onTimeout`, `onResponse`, `onClick`, each `ƒ`, and `button` with the value `<button>` |
| `onTimeout` | `onTimeout()` | none |
| `onResponse` | `onResponse()` | none |
| `onClick-call` | `onClick()` | none |

`onResponse` is given the response and `onClick` the event. Neither function names a parameter, so there is no slot.

**No frame for the networking task.** On beat 9 the browser runs its own steps, and no function from the code is called. The snapshot is taken after those steps, when the stack is empty again. So the stack says `empty`, and the caption explains why. An invented frame would suggest a function the learner could find.

## Shots

| Shot | Must keep in frame | Used on |
|---|---|---|
| overview | all four regions | 1, 5, 12 |
| waiting | the waiting area and the stack | 2, 3, 4 |
| waiting-tasks | the waiting area and the task queue | 6, 8, 11 |
| waiting-microtasks | the waiting area, the task queue and the microtask queue | 9 |
| stack-queues | the stack and both queues | 7, 10 |

In 2D all four regions always show, so a shot only decides which regions get the heavier outline. `overview` draws them alike.

## Beats

Each beat is the snapshot **after** its event has had its effect. "Prints" is what the Console gains on that beat; the snapshot does not hold it.

| # | id | Line | Shot | Focus | Title | Caption (≤ 60 words) | Prints |
|---|---|---|---|---|---|---|---|
| 1 | nothing-waits | 4 | overview | `global` | The script starts and nothing waits | The script has its three functions and has found the page's button. No function has been called yet. The task queue and the microtask queue are empty. So is the area for things that wait outside a queue. The next three lines will fill it. | |
| 2 | timer-holds | 5 | waiting | `timer`, `onTimeout` | The browser keeps a timer | `setTimeout` gives `onTimeout` to the browser and returns at once. The browser now keeps a timer, and the timer holds the callback. `onTimeout` is not in a queue. A queue is for work that is ready, and this timer has 100 ms to go. | |
| 3 | promise-holds | 6 | waiting | `request`, `promise`, `onResponse`, `request.settles` | The promise holds onResponse | `fetch` starts a request, which the browser keeps, and returns a promise at once. The promise is pending: it has no result yet. `.then(onResponse)` puts `onResponse` on that promise. So the browser has the request, but the promise has the callback. | |
| 4 | button-holds | 7 | waiting | `button`, `onClick` | The button holds onClick | `addEventListener` adds `onClick` to the button's own list of listeners. This is a third place to wait. There is no timer and no request here, and nothing says when a click will come, or if one ever will. | |
| 5 | script-ends | 8 | overview | `onTimeout`, `onResponse`, `onClick` | Three callbacks wait, both queues are empty | The script prints `script end` and ends, so the stack is empty. Three callbacks are waiting, but the event loop can take none of them: nothing from this program is in a queue. Waiting for something to happen is not the same as waiting in a queue. | `script end` |
| 6 | timer-ends | 5 | waiting-tasks | `timer`, `onTimeout` | The timer ends and queues a task | In this run the timer ends first. The browser puts a task in the task queue, and that task will call `onTimeout`. Only now is the callback in a queue. The 100 ms were a minimum: the browser may wait longer, and the task still has to wait for its turn. | |
| 7 | timeout-runs | 1 | stack-queues | `onTimeout` | onTimeout runs | The stack and the microtask queue are empty, so the event loop takes the task. `onTimeout` gets a frame and prints `timeout`. The timer is gone, because `setTimeout` calls its callback only once. The other two callbacks have not moved. | `timeout` |
| 8 | response-arrives | 6 | waiting-tasks | `response-task`, `request`, `onResponse` | A task is queued, but not onResponse | The response has started to arrive: its status and headers are here. The browser queues a task, but read what the task does. It fulfils the promise. It does not call `onResponse`, which is still on the promise and still in no queue. | |
| 9 | promise-fulfilled | 6 | waiting-microtasks | `promise`, `onResponse` | The promise is fulfilled, onResponse is queued | The event loop has run the task. Its steps belong to the browser, not to this code, so no function got a frame. The promise now has its result, the response. That puts `onResponse` in a queue at last, and it is the microtask queue. | |
| 10 | response-runs | 2 | stack-queues | `onResponse` | onResponse runs | The stack is empty, so the microtask runs before any other task. `onResponse` gets a frame and prints `response`. The response took two steps to get here: a task that fulfilled the promise, then a microtask that called the function. | `response` |
| 11 | click-arrives | 7 | waiting-tasks | `click-task`, `button`, `onClick` | A click queues a task, not onClick | Someone clicks the button. The browser queues a task that will deliver the click to the button. This task is not `onClick` either. The listener is still in the button's list, where line 7 put it, and it does not move. | |
| 12 | click-runs | 3 | overview | `onClick-call`, `button`, `onClick` | onClick runs and stays on the button | The task delivers the click. The browser finds `onClick` in the button's list and calls it, and it prints `click`. The frame is one call. The listener itself never left the button and was never in a queue. A second click would queue a new task and call `onClick` again. | `click` |

12 beats.

### Which line, when no code runs

A beat must point at a line, but on beats 5, 6, 8, 9 and 11 no line is running. The rule:

- A callback's frame is on the stack (7, 10, 12): the line of its function.
- No code runs (6, 8, 9, 11): the line that **asked** for what is happening now.
- Beat 5: line 8, which has just finished.

The page must not suggest that such a line is running. When the stack is empty, a short text under the code says `No code is running. Line 6 asked for this.` (on beat 5: `No code is running. The script has ended.`). It is derived from the empty stack, see "Helpers". The owner approved this: approved decision 2.

### Full snapshots

"Timer", "request", "promise" and "button" stand for the item in state `waiting` with everything the table above gives it.

| # | Stack | Microtasks | Tasks | Waiting |
|---|---|---|---|---|
| 1 | `global` | | | empty |
| 2 | `global` | | | timer |
| 3 | `global` | | | timer, request, promise |
| 4 | `global` | | | timer, request, promise, button |
| 5 | empty | | | timer, request, promise, button |
| 6 | empty | | `onTimeout` (timeout, 100 ms) | timer **done**, request, promise, button |
| 7 | `onTimeout` | | | request, promise, button |
| 8 | empty | | `response-task` | request **done**, promise, button |
| 9 | empty | `onResponse` (promise) | | promise **done**, button |
| 10 | `onResponse` | | | button |
| 11 | empty | | `click-task` | button |
| 12 | `onClick-call` | | | button |

- `global` has all four slots on every beat where it is drawn.
- The button exists on the page from the start. It enters the waiting area on beat 4, when it holds a callback.
- As in the Event Loop story, the frame of a queued piece of work has a small tag: `TASK` on beats 7 and 12, `MICROTASK` on beat 10. On beat 12 the running entry is `click-task`, and the frame is `onClick-call`.

## Aha beats

| Beat | Naive model it breaks | Helper that proves it |
|---|---|---|
| **#5 `script-ends`** | "A callback I hand over goes straight into a queue." | `waitingCallbacks(beat)` is `onTimeout`, `onResponse`, `onClick`, while `queued(beat)` and `frames` are empty. |
| **#8 `response-arrives`** | "When the response arrives, my `.then` callback is put in the task queue." | `queued(beat)` is only `response-task`, `isBrowserTask` is true for it, and `placeOf(beat, 'onResponse')` is still `waiting`, with `promise` as its holder. On beat 9 the task is gone and `placeOf` is `microtasks`. |
| **#12 `click-runs`** | "The listener is taken out of a queue and used up." | `running(beat)` is `onClick-call`, while `holderOf(beat, 'onClick')` is `button`, as on beats 4 to 11. On no beat is `onClick` in either queue. |

Helpers, all pure:

- `waitingCallbacks(beat)`: the ids of the callbacks held in the waiting area.
- `queued(beat)`: the ids in both queues.
- `placeOf(beat, callbackId)`: `waiting`, `microtasks`, `tasks`, `stack` or undefined. `holderOf(beat, callbackId)`: the waiting item that holds it.
- `isBrowserTask(entry)`: true for the sources `networking` and `user interaction`.
- `running(beat)` and `runningEntry(beat)`: as in the Event Loop story. For `onClick-call` the entry is `click-task`.
- `codeRuns(beat)`: true when a frame is on the stack.
- `consoleAt(beat)`: the lines printed so far.
- `isFocused(beat, key)`. Focus keys are the ids of frames, entries, waiting items and callbacks, and the link `request.settles`.

## What the beat model's tests must prove

Besides the usual checks (12 beats, unique ids, valid lines, every focus key and `settles` target exists on its beat, no two waiting items share a cell, titles of at most 8 words and captions of at most 60):

1. One test per aha beat, as in the table above.
2. **One place at a time.** On every beat each callback id is in at most one of the four regions. The full path of each id equals the table "Ids".
3. **The listener stays.** From beat 4 to 12, `holderOf(beat, 'onClick')` is `button`, and the button item is the same on all nine beats.
4. **One event at a time.** On every beat, the stack and the two queues together hold at most one thing. This is what keeps the story from claiming an order.
5. **Done once.** An item in state `done` holds no callback and is absent on the next beat.
6. **Stable places.** An item keeps its cell, label and keeper on every beat.
7. **No clash with the old area.** `timers` is absent on every beat, and `waiting` is present on every beat.
8. **The program itself.** The Playground's tracer cannot run this code, so there is no trace to compare with. Instead the test runs `STORY_CODE` with a `<button>` in jsdom, a fake timer and a `fetch` whose promise the test fulfils. The Console must gain each beat's lines at the matching moment, and a second click must print `click` again. The fake `fetch` cannot show the networking task. That claim rests on the Fetch standard and the browser measurement.

Existing tests must pass unchanged, above all those of the Event Loop story, the shared 2D and 3D views and the Playground's lens.

## The 2D view on desktop and on a phone

The shared `EventLoopView2D` draws the story. When `waiting` is present, the new area takes the place of the timers, in the same column. Everything else keeps its place, so a learner who knows the Event Loop story finds the stack and the queues where they were.

**A waiting card** has three lines, at 12 units: the label, the callback in the code font (or `no callback here`), and the keeper line. Its state word is a tag on the top edge. The longest line, `kept by the browser`, has 19 characters and fits the present card width of 156 units, which holds about 21.

**Desktop:**

1. The drawing is **818 units wide**, as the Event Loop story's is, and at most **410 units high**. The size is the same on all 12 beats.
2. It takes the section's full width at every size, with the code below it. `labelPx(1280, { view, inset: 18 })` is at least 10. At 1024px it is 8.86, the same exception the Event Loop story has.
3. The height is reachable: 58 units for the caption, four cards of 62 units at a distance of 78, and 36 units of margin come to 406.

**Phone** (`usePhoneScreen`, below 640px, with `STORY_PHONE_BLEED`):

1. The same two-by-two arrangement as the Event Loop story: stack and microtask queue above, task queue and waiting area below.
2. The portrait `viewBox` is **444 units wide** and **at most 600 units high**, the same on all 12 beats.
3. `labelPx(390, { view, inset: 2 })` is **at least 10**, and `labelPx(360, …)` at least 9. The waiting cards use 12 units, and only their tags use 11, as the existing tags do.
4. The drawing is therefore at most 372 × 503px on a 390px-wide phone, so **all four regions show at once without scrolling** when the drawing is scrolled into view. This assumes 560px of visible height and has not been measured on a real phone.
5. The height is reachable: 204 units for the stack with its four slots, 370 for the waiting area, and 16 of margins and gap come to 590.

As in the other stories, the code, caption, Console and controls stand above or below the drawing on a phone.

**Both:**

- The area's name takes the two lines every region already has: the caption `WAITING` and the note `not in a queue`. On one line it would be wider than the 172-unit column. It has no number, because the event loop takes nothing from it. Its cards have a dashed outline, as timers have today, and no `NEXT` tag.
- The link from request to promise is a short arrow between their cards.
- On beats 6 and 9 the callback's name moves from its card to the queue. On beat 12 it must stay visibly on the button while the frame is on the stack.
- States differ by word and outline, not by colour alone. A `done` card uses grey text with a contrast of at least 4.5:1, not a low opacity.
- Motion follows `useReducedMotion`.
- The Console panel is the Event Loop story's. The section test for phones (`StoriesOnPhones.test.tsx`) gets a row for this story.

## What this replaces in the section

In `src/features/javascript/components/sections/WebAPIs.tsx`, the "2D Visualization: Web APIs" block goes, with everything only it uses: the `WebAPIs2D` canvas, `WEB_APIS`, `ENVIRONMENT_COLORS`, `DEFAULT_JS`, `DEFAULT_DSL`, the instruction types, `ensureCompiled`, the environment buttons and the runner state.

Reason: the tool does not run anything. In its JavaScript mode, `ensureCompiled` tests the text against a list of patterns such as `/fetch\(/` and logs the name with the fixed result `executed`. A `fetch(` inside a comment counts too.

**The story stands directly after the "How Web APIs Work" card**, whose last part is "API Call Lifecycle", and before "API Categories in Depth". It gets a short intro:

> One program, run once in a browser. Its events come one at a time here. In a real page several can be ready together, a browser may have more than one task queue, and no fixed order between a timer, a response and a click is promised.

Everything else stays: the hero, "How Web APIs Work", the categories, the runtime comparison, "API Usage Scenarios" with its existing Playground link for the timer example, and "Common Gotchas". The shared `Editor`, `OutputPanel`, `TwoDLayout` and `useRunner` stay, because other sections import them.

**The Task Queues page** (`TaskQueues.tsx`) gets one link after "The Processing Rules", to `/javascript?section=Web%20APIs%20%26%20Platform`. Suggested text: "Where is a callback before it reaches a queue? See the story on the Web APIs page."

## No Playground link

Checked in `src/features/playground` on 2026-12-27:

- The sandbox blocks the network: reading `fetch` throws "fetch is blocked in the sandbox for security" (`components/execution/sandboxRuntime.ts`, line 45).
- The tracer replaces only `setTimeout`, `setInterval`, `clearTimeout`, `clearInterval`, `queueMicrotask`, `Promise`, `Date` and `performance` (`GLOBALS` in `tracer/instrument.ts`). It has no code for `addEventListener` or for events.

So the program would stop at line 6, and its click could not be traced.

## Deliberately left out

- Which of several ready tasks runs first (decision 3). The standard leaves the choice between task queues to the browser.
- `response.json()`, the second promise and the body (decision 2).
- A failed request. A network error rejects the promise, but a status such as 500 still fulfils it.
- `button.click()` and `dispatchEvent()` in code. They call the listeners at once, without a task. Beat 11 therefore says "someone clicks".
- Several listeners on one element, bubbling, `once` and `removeEventListener`.
- Memory: a callback that waits is also kept alive. The Memory Leaks story covers it.
- The 4 ms clamp and nested timers, rendering between tasks, and `async`/`await`.
- Node.js, whose timers and I/O have other rules.

## Claim sources

"Report" is `docs/RESEARCH/JavaScript Execution Flow Report.md`. The standards were opened and read on 2026-12-27.

| Beat | Claim | Source |
|---|---|---|
| 2, 3 | Timers and requests are handled by the browser, outside the stack | Report › 3.2, 4.3 |
| 2 | The browser keeps the timer and its callback; `setTimeout` returns at once | HTML, [timer initialization steps](https://html.spec.whatwg.org/multipage/timers-and-user-prompts.html#timer-initialisation-steps) and [run steps after a timeout](https://html.spec.whatwg.org/multipage/timers-and-user-prompts.html#run-steps-after-a-timeout): an entry in the window's map of active timers, with the wait "in parallel" |
| 3 | `fetch` returns a promise at once, and its own steps hold that promise | Fetch, [fetch() method](https://fetch.spec.whatwg.org/#dom-global-fetch): "Let p be a new promise", then "Return p"; the later steps "Resolve p with responseObject" |
| 3 | `.then` on a pending promise puts the callback on the promise | ECMA-262, [PerformPromiseThen](https://tc39.es/ecma262/#sec-performpromisethen): appends the reaction to the promise's `[[PromiseFulfillReactions]]` |
| 4, 11 | The listener is in the button's own list | DOM, [event listener list](https://dom.spec.whatwg.org/#eventtarget-event-listener-list) and [add an event listener](https://dom.spec.whatwg.org/#add-an-event-listener) |
| 5, 7 | Work is taken from a queue only when the stack is empty | Report › 5.1 |
| 6 | When the wait ends, a task is queued, and its steps call the handler | HTML, timer initialization steps: the completion step "queues a global task on the timer task source" |
| 6 | 100 ms is a minimum | HTML, run steps after a timeout: "Optionally, wait a further implementation-defined length of time" |
| 7 | The callback is called once | HTML, timer initialization steps: without `repeat`, the timer's id is removed after the call |
| 8 | The headers are enough; the body is not needed | Fetch, HTTP-network fetch: "Wait until all the HTTP response headers are transmitted". Measured, see "Code" |
| 8 | A task is queued, and it fulfils the promise | Fetch, [fetch response handover](https://fetch.spec.whatwg.org/#fetch-finale) and [queue a fetch task](https://fetch.spec.whatwg.org/#queue-a-fetch-task): a task on the networking task source, which runs the steps that resolve p |
| 9 | Fulfilling the promise queues `onResponse` as a microtask | ECMA-262, [FulfillPromise](https://tc39.es/ecma262/#sec-fulfillpromise) and [TriggerPromiseReactions](https://tc39.es/ecma262/#sec-triggerpromisereactions); HTML, [HostEnqueuePromiseJob](https://html.spec.whatwg.org/multipage/webappapis.html#hostenqueuepromisejob): "Queue a microtask" |
| 10 | Microtasks run before the next task | Report › 5.3; HTML, [perform a microtask checkpoint](https://html.spec.whatwg.org/multipage/webappapis.html#perform-a-microtask-checkpoint) |
| 11 | A user's click is sent from a task of its own kind | HTML, [user interaction task source](https://html.spec.whatwg.org/multipage/webappapis.html#user-interaction-task-source): such events "must be fired using tasks" |
| 12 | The browser looks up the listener and calls it; the listener stays | DOM, [inner invoke](https://dom.spec.whatwg.org/#concept-event-listener-inner-invoke): a listener is removed only if its `once` is true. Measured: the same listener after the click, and it fires again |
| intro | There can be several task queues, and the browser chooses | HTML, [task queues](https://html.spec.whatwg.org/multipage/webappapis.html#task-queue) and the [processing model](https://html.spec.whatwg.org/multipage/webappapis.html#event-loop-processing-model) |

## Claims to add to the report

The prerequisite removes what is wrong. The report may still not say **where** a callback waits, which beats 2 to 4, 8, 9, 11 and 12 need. If so, the correction pull request adds this at the end of 4.3 (approved decision 3), and drop any sentence the correction already contains:

> Until it is ready to run, a callback is not in any queue. Where it waits depends on the API. The browser keeps a timer together with its callback, and when the time is over it queues a task that calls the callback.52 With `fetch()`, the browser keeps the request, but the callback given to `.then()` is stored on the pending promise.53 When the response headers have arrived, the browser queues a task that fulfils the promise, and only then does the callback join the microtask queue.53,54 An event listener is stored in its element's own list of event listeners. A user's click queues a task that delivers the event. That task finds the listener and calls it, but the listener itself is never queued and stays in the list for the next click, unless it is removed or was added with `once`.52,55

> 52\. HTML Standard, "Timers", "Generic task sources" and "HostEnqueuePromiseJob", accessed December 27, 2026, https://html.spec.whatwg.org/multipage/
>
> 53\. ECMAScript Language Specification (ECMA-262), "PerformPromiseThen" and "TriggerPromiseReactions", accessed December 27, 2026, https://tc39.es/ecma262/
>
> 54\. Fetch Standard, "Fetching" and "Fetch method", accessed December 27, 2026, https://fetch.spec.whatwg.org/
>
> 55\. DOM Standard, "Interface EventTarget" and "Dispatching events", accessed December 27, 2026, https://dom.spec.whatwg.org/

The report's last entry is 48, and the approved spec for #267 takes 49 to 51. The numbers must be checked when this is added, because the correction pull request may bring entries of its own.

## Quiz

Two questions for `quiz-banks/javascript.quiz.json`, described here and worded later by the quiz specialist. The bank on `main` ends at `javascript-q36`. The approved spec for #267, which is not merged, reserves **q37 and q38**, so these take **q39 and q40**. Both reference `Web APIs & Platform` and `Task Queues & Priority`.

- **javascript-q39: where is a click listener before the click?** Gives a page that has added a listener and has been idle since, and asks where the listener is. Correct: in the element's own list of listeners, in no queue. Wrong answers: in the task queue, in the microtask queue, on the call stack.
- **javascript-q40: what happens when a `fetch` response arrives?** Gives a pending `fetch` with one `.then` callback and asks what is queued first. Correct: a task that fulfils the promise, after which the callback joins the microtask queue. Wrong answers: the callback joins the task queue; the callback joins the microtask queue with no task before it; the callback runs at once and interrupts the running code. It must say that the callback is on the promise `fetch` returned, and must not use `response.json()`.

Neither question may use the story's function names or its URL.

## UNSOURCED

- Until the paragraph above is in the report, every claim whose source is only a standard is outside the report.
- "Kept by" follows the standards' lists and maps. How a browser stores these things in memory was not checked, and no caption makes a claim about it.
- The behaviour was measured in one browser, Chrome 149. The captions rest on the standards, not on that run.

## Approved decisions

Approved by the owner on 2026-12-27, together with the proposed wording for the report and the two quiz questions as described:

1. **The waiting area may be 1 × 4**, beyond the contract's 4 × 3, for this story only.
2. **The page says when no code is running**, with the short text described under "Which line, when no code runs". The Event Loop story does not change.
3. **The correction pull request adds the report paragraph**, because it rewrites the same part of 4.3. The story then cites the report from its first commit.
