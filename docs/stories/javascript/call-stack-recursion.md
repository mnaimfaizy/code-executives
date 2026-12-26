# Recursion: What Happens to Each Call While It Waits?

- Module / section: javascript › Call Stack & Execution
- Question: When a function calls itself, where does each unfinished call wait, and what happens if the calls never stop?
- Sources: `docs/RESEARCH/JavaScript Execution Flow Report.md` › 2.2 (the call stack is LIFO; a call pushes an entry, completing pops it; only the function on top is executing) and the paragraphs on synchronous execution (each call is pushed and "must be fully completed before the next one can be processed"). When this spec was written the report did not mention recursion, what a frame holds, or stack overflow. With approval, two paragraphs were added at the end of its 2.2: see "Claims added to the report". Quiz ids it supports: javascript-q08 (a recursive function exhausts the stack while heap memory is free), q27 (the call stack runs frames last in, first out).
- Status: approved by the owner on 2026-12-26, with all recommendations (see "Approved decisions" at the end)
- Ticket: #265

The other questions that reference this section are not about this story: q01 and q18 (`let` in loops), q10 (`await`), q25 (`eval`).

## How this differs from the Stack ↔ Heap story

`stackHeapStory.ts` answers "who keeps an object alive?". It has two different functions, at most three frames, and its subject is the references from frames to objects.

This story is about the frames themselves:

- **Several frames of one function are on the stack at once**, each with its own `n` and `rest`.
- **A waiting frame is visible as waiting**: its `rest` has no value until the call above it returns.
- **The stack runs out.** Stack ↔ Heap never asks how deep the stack can go.

There is no reference in any beat, and no object on the heap.

## Code

```js
function factorial(n) {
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
console.log(result, overflowed);
```

15 lines, run on 2026-12-26 with Node 26.12.1. It prints `6 true`.

Without the `try`, `factorial(0)` ends the program in Node with `RangeError: Maximum call stack size exceeded`. Name and message belong to the engine, not to the language:

| Engine | Error | Frames of `factorial` reached | How known |
|---|---|---|---|
| Node 26.12.1, default stack | `RangeError: Maximum call stack size exceeded` | 8,869 | measured |
| Node 26.12.1, `--stack-size=500` / `2000` | the same | 4,444 / 18,158 | measured |
| Chrome 160, headless | the same | 8,841 | measured |
| JavaScriptCore (`jsc` on this Mac) | `RangeError: Maximum call stack size exceeded.` | 39,924 | measured |
| Firefox | `InternalError: too much recursion` | not measured | MDN, "too much recursion" |

These come from one machine and a probe function of the same shape. They are here to show that the limit varies. **No beat states a number.**

Why this program:

- **One function, both outcomes.** The unbounded version is not a second function with the base case removed. It is the same `factorial`, called with a number that never meets `n === 1`: 0, -1, -2 and so on. This is also a bug people really write.
- **`const rest` gives the waiting a place.** In `return n * factorial(n - 1)` the pending multiplication has no name, so no slot could show it. See the next section.
- **`catch` without a variable** creates no slot holding an error object, so the story stays with frames, and the snapshot does not depend on the engine's error name.
- **`overflowed`** makes the outcome visible in a frame as well as in the output.

## Frames and slots

The existing `StackFrame` and `Slot` shapes express everything here except the frames not drawn (see "Drawing thousands of frames"). No field is added.

- **Waiting**: `{ name: 'rest', value: 'uninit' }`. This is the value the Stack ↔ Heap story and the Playground tracer already use for a variable that is declared but has no value yet.
- **A returned value**: it appears in the caller's `rest` on the beat after the frame above is popped.
- **What the shapes cannot express**: a value in transit (`return 1` before it lands), and "paused at line 3" as a property of a frame. The story does not draw either. `rest: uninit` shows the pause, and the caption says it.

Frame names follow the tracer, which writes the argument into the name.

| Frame id | Name | Slots |
|---|---|---|
| `global` | `global` | `factorial: ƒ`, `result`, `overflowed` |
| `fact3` | `factorial(3)` | `n: 3`, `rest` |
| `fact2` | `factorial(2)` | `n: 2`, `rest` |
| `fact1` | `factorial(1)` | `n: 1`, `rest` |
| `run0` | `factorial(0)` | `n: 0`, `rest` |
| `run1` | `factorial(-1)` | `n: -1`, `rest` |
| `more` | `… thousands more` | `n: -2, -3, -4, …` (one slot) |

An id is never reused: `fact*` frames belong to `factorial(3)`, `run*` frames to `factorial(0)`. `objects` is `[]` on every beat.

**Line rule.** `line` is the line the top frame is executing. Every frame below it is paused at the call it made: line 3 for a `factorial` frame, line 7 or 11 for `global`.

## Regions and shots

| Shot | Must keep in frame |
|---|---|
| overview | the whole stack and the empty heap region |
| stack | the global frame and every `factorial` frame, with their slots |

These are two of the shared `StackHeapShot` ids. In 2D everything always fits, so the shot only records the emphasis.

## Beats

Frames are listed bottom first. `global` is written `global(result, overflowed)`; its `factorial: ƒ` slot never changes. A `factorial` frame is written `id(n, rest)`.

| # | id | Line | Shot | Focus | Frames (complete) | Title | Caption (≤ 60 words) |
|---|---|---|---|---|---|---|---|
| 1 | start | 7 | overview | `global.result` | `global(uninit, uninit)` | One frame, one call to make | The program is about to run line 7. Only the global frame is on the call stack, and `result` has no value yet: it needs the answer of `factorial(3)`. The heap stays empty, because this program creates no objects or arrays. |
| 2 | first-call | 2 | stack | `fact3`, `fact3.n` | `global(uninit, uninit)`, `fact3(3, uninit)` | A call pushes a frame | Calling `factorial(3)` pushes a frame on top of the stack. The frame holds this call's own variables: `n` is 3, and `rest` has no value yet. `n` is not 1, so the function goes on to line 3. |
| 3 | own-n | 2 | stack | `fact3.n`, `fact2`, `fact2.n` | `global(uninit, uninit)`, `fact3(3, uninit)`, `fact2(2, uninit)` | Same function, second frame, its own `n` | Line 3 called `factorial(2)`. The first call is not finished, so its frame stays, paused at line 3. The new call gets a frame of its own. There is one function in the code, but two frames on the stack, and `n` is 3 in one and 2 in the other. |
| 4 | base-case | 2 | stack | `fact1`, `fact1.n` | `global(uninit, uninit)`, `fact3(3, uninit)`, `fact2(2, uninit)`, `fact1(1, uninit)` | The base case makes no call | In the third frame `n` is 1, so line 2 returns 1 without calling again. This is the base case, and the deepest point of the run. Look at `rest` in the two frames below: both are still waiting, and nothing has been multiplied yet. |
| 5 | first-return | 3 | stack | `fact2`, `fact2.rest` | `global(uninit, uninit)`, `fact3(3, uninit)`, `fact2(2, 1)` | A frame leaves, its caller continues | `factorial(1)` has returned, so its frame is popped. `factorial(2)` is on top again and continues exactly where it paused, in the middle of line 3. The returned 1 becomes the value of its `rest`. |
| 6 | multiply-on-the-way-back | 4 | stack | `fact3`, `fact3.n`, `fact3.rest` | `global(uninit, uninit)`, `fact3(3, 2)` | The multiplying happens on the way back | `factorial(2)` multiplied 2 by 1, returned 2 and is gone. Now `factorial(3)` has its `rest` and multiplies 3 by 2. The calls went down to 1 without multiplying anything: all the work waited in the frames, and it is done in reverse order, last call first. |
| 7 | result | 7 | overview | `global.result` | `global(6, uninit)` | Back to one frame | `factorial(3)` returned 6, and line 7 stores it in `result`. Three frames were pushed and three were popped, so the stack is as deep as it was at the start. A recursion that reaches its base case always gives its frames back. |
| 8 | missed-base-case | 2 | stack | `run0`, `run0.n` | `global(6, false)`, `run0(0, uninit)` | The same function, starting at 0 | Line 11 calls `factorial(0)`. The code is the same, and so is the test: is `n` equal to 1? It is 0, so the function goes on to line 3 and calls itself with a smaller number. Which call will be the last one? |
| 9 | moving-away | 2 | stack | `run0.n`, `run1`, `run1.n` | `global(6, false)`, `run0(0, uninit)`, `run1(-1, uninit)` | `n` moves away from 1 | The next frame has `n` equal to -1, and the one after it will have -2. Every call moves further from 1, so no call ever reaches the base case. No frame can finish, because each one waits for the frame above it. |
| 10 | stack-full | 3 | stack | `more` | `global(6, false)`, `run0(0, uninit)`, `run1(-1, uninit)`, `more` | The stack has a limit | Thousands of frames are now waiting; the top box stands for those not drawn. Each frame takes memory, and the stack has a fixed amount. The next call does not fit, so the engine throws an error instead of pushing it. The heap is still empty: only the stack is full. |
| 11 | unwound-by-error | 13 | overview | `global.overflowed` | `global(6, true)` | The error clears the stack | The error passes down through every waiting frame. None of them catches it, so each is popped without returning a value: no `rest` was ever filled. The `catch` in the global code stops it, and the program continues. V8 calls this error a `RangeError`; its name and the limit differ between engines. |

11 beats.

Aha beats:

- **#3 `own-n`** breaks "there is one `n`, and it counts down". Each call has its own.
- **#6 `multiply-on-the-way-back`** breaks "it multiplies as it goes down: 3, then 3 × 2, then 3 × 2 × 1".
- **#10 `stack-full`** breaks "endless recursion is an endless loop" and "it ran out of memory". It ends by itself, and what ran out is the stack. This is quiz q08.

Beat 8 asks the learner to predict; beat 10 answers.

Beat 10 is the moment just before the failed push: the top frame is at line 3, making the call. Where exactly the engine notices is its own affair. Node's stack trace for this program named line 2 as the top position.

## What the beat model's tests must prove

Besides the usual checks (11 beats, unique ids, valid lines, every focus key exists):

1. **Own `n` (beat 3).** `fact3` in beat 3 equals `fact3` in beat 2, slot for slot, while `fact2` has a different `n`.
2. **Work on the way back (beat 6).** On beats 2 to 4 the stack grows by one frame a beat and every `rest` is `uninit`. On beats 5 and 6 it shrinks by one a beat, and the top frame's `rest` equals the product computed by the frame that left. `n * rest` on beat 6 equals `result` on beat 7.
3. **Only the stack is full (beat 10).** `objects` is empty on every beat. On beats 8 to 10 no frame has `n` equal to 1 and every drawn `rest` is `uninit`.
4. **Popped without returning (beat 11).** Beat 11 has the same frames as beat 7, and `result` is still 6.
5. **The same as a real run.** Beats 1 to 9 equal these steps of `traceSync(STORY_CODE)`, frames and lines, once ids are renamed (0-based step index, checked with the current tracer): 0, 2, 4, 6, 8, 11, 12, 15, 17. Beats 10 and 11 are authored, because a trace never gets there (see "Playground").

## Drawing thousands of frames

What the views do today:

- **2D** (`stackGeometry.ts`, `StackFrames2D.tsx`): draws every frame it is given and has no limit. The drawing keeps its 800 × 480 size for up to four boxes of this story and grows to 530 for five, which rescales the whole picture. The most boxes on a beat here is four, so the size never changes.
- **3D** (`viz3d/stackheap/layout.ts`): also draws every frame. A stack of more than three counts as dense and gets smaller cards. The Playground lens treats five boxes as the most that stays readable.
- **Neither view has an elision marker.** The Playground lens makes one before the view sees it: `trimFrames` in `stackHeapLensModel.ts` replaces the middle frames with an ordinary `StackFrame` named `… N more frames`.

**The gap:** a box that stands for thousands of frames looks exactly like one frame. Only its text says otherwise, and `StackFrame` has no field that could tell the views.

Options:

- **A. A placeholder frame, as the lens does (recommended).** The `more` frame above. No view or type change, and learners meet the same box in the Playground. It says "thousands", never a count.
- **B. A real elision marker.** An optional field on `StackFrame`, and both views draw a stacked or dashed box. It is clearer and would improve the lens too, but it changes a shared type and two views for one beat.
- **C. Many thin frames.** Looks dramatic, but the labels are unreadable and any count drawn would be arbitrary.

The placeholder sits on **top** of `run0` and `run1`, not in the middle as in the lens. So the frames of beat 9 do not move, and no top frame needs an `n`, which would be one engine's number.

## 2D or 3D, and the empty heap

**Decided: 2D only.** The 3D standard allows 3D "only where depth carries meaning". A stack of frames has one direction, up, and 2D shows it fully. In Stack ↔ Heap, 3D earns its place through references that cross from one region to the other; this story has none. The ticket's body also allows it ("otherwise the spec says '2D only'").

**Neither view can hide the heap.** `StackHeapView2D` always draws the HEAP panel, from x = 310 of 800, and `StackHeapView3D` always draws the heap floor and its label. Options:

- **A. Keep the empty heap (recommended).** It needs no change, matches what the Playground shows for this program, and gives beat 10 its evidence: the stack is full while the heap beside it is empty (q08). The cost is that more than half of the picture stays empty.
- **B. Add a prop to hide the heap** and narrow the drawing. The frames become larger, but the shared view and its layout change, and beat 10 loses the contrast.

"Empty" follows the convention of the earlier stories: functions are drawn as the value `ƒ` in the global frame, although in an engine they are heap objects. The error thrown on beat 10 is an object too; nothing refers to it after the `catch`, and the story does not draw it.

## Playground

What a learner sees there, checked by running the tracer, the lens model and the loop guard in Node, not in a browser:

**This whole program, Trace on.** Everything up to beat 9 works as in the story. Then the run stops at the step limit, which is **2,000 steps** for JavaScript (`DEFAULT_MAX_STEPS`; 1,000 is Python's limit). At that point 994 frames are on the stack, far from an overflow. The lens draws `global`, `… 990 more frames` and the top three. The Console says "Stopped after 2,000 steps. The steps recorded so far are kept." Lines 13 and 15 never run, so `6 true` is not printed. **The overflow cannot be reached with Trace on.**

**This whole program, Trace off.** The overflow really happens and is caught, and `6 true` is printed. There are no steps, so the lens has nothing to draw.

Options for the link:

- **A. Open the bounded part (recommended).** Lines 1 to 7 plus `console.log(result);`. It runs to its end in 14 steps with at most four frames, and it matches beats 1 to 7. The learner then makes the overflow. With `factorial(3)` changed to `factorial(0)`, Trace on stops at 2,000 steps with 1,001 frames, and Trace off shows the engine's own error.
- **B. Open the whole program.** This is closest to the ticket, but the first run ends in a warning, and the story's last beats never appear.

Link text for A: "the first half of this program opens there with the Stack & Heap lens. Run it and watch `rest` fill in as the frames pop. Then change `factorial(3)` to `factorial(0)`: with Trace on, the run stops at its step limit; with Trace off, it runs until the engine reports the overflow."

The example should be a story example in `utils/examples.ts`, with its code taken from `STORY_CODE` so the two cannot drift apart.

## What this replaces in the section

In `src/features/javascript/components/sections/CallStack.tsx`, the "2D Visualization: Call Stack" block goes: the `CallStack2D` canvas, the editor with its JS and DSL modes, the output panel, the runner state and the use of `src/utils/instrument.ts`. The hero, "Role in JavaScript Engine", "Call Stack Management" and the Key Insight box stay.

What cannot be deleted with it:

- **`CallStack2D`** is also imported by `src/features/javascript/components/sections/Visualization.tsx`.
- **`src/utils/instrument.ts`** is also imported by `src/features/javascript/components/sections/MemoryHeap.tsx`.

The old editor's program is also a Playground example, `js-call-stack` (`callStackSample`), and `sectionPlaygroundLinks.test.tsx` expects the section to show that code beside its link. See decision 5.

## Deliberately left out

- Tail calls. `return n * rest` is not one. MDN's "JavaScript execution model" page says engines are required to reuse the frame for a tail call in strict mode, and that only Safari does.
- Rewriting the recursion as a loop, and other ways to avoid an overflow.
- Why `factorial(0)` should return 1, and how to fix the base case.
- The other contents of a frame: `this`, the scope chain, the return address.
- Error objects and stack traces.
- Asynchronous code (the Event Loop story; quiz q10).
- How large a frame is and how to change the stack size.

## Claim sources

"Report" is `docs/RESEARCH/JavaScript Execution Flow Report.md`.

| Beat | Claim | Source |
|---|---|---|
| 2, 3, 4 | A call pushes an entry on top of the stack | Report › 2.2 |
| 3 | An unfinished call stays on the stack while the call it made runs | Report › 2.2 (popped only "when the function completes its execution") |
| 5, 7 | A completed call is popped | Report › 2.2 |
| 6 | The last call finishes first | Report › 2.2 (LIFO) |
| 1 | Objects and arrays live on the heap | Report › 2.2 |
| 2 to 9, 11 | The values of `n`, `rest`, `result` and `overflowed` | Running the program; the tracer's steps for beats 1 to 9 |

## Claims added to the report

The report did not back these claims when the spec was written. The two paragraphs added at the end of its 2.2 now do, citing the primary sources below (opened and read on 2026-12-26). Nothing is left UNSOURCED.

| Beat | Claim | Primary source and what it says |
|---|---|---|
| 2, 3 | A frame holds its call's own variables | MDN, [JavaScript execution model](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Execution_model): each function "needs to keep track of its own variable environments and where to return to"; a frame tracks its bindings |
| 1 to 4 | A `const` exists before it has a value (`uninit`) | ECMA-262, [Let, Const, and Using Declarations](https://tc39.es/ecma262/#sec-let-and-const-declarations): the variable gets its value "when the LexicalBinding is evaluated, not when the variable is created" |
| 4 | A recursion ends at a base case | MDN, [too much recursion](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Errors/Too_much_recursion): "Once a condition is met, the function stops calling itself. This is called a base case" |
| 5 | The caller continues where it paused, and the call becomes the returned value | MDN, execution model: when `foo` returns, its frame is popped and the call expression "resolves to the return value". ECMA-262, [Execution Contexts](https://tc39.es/ecma262/#sec-execution-contexts) (9.4): a suspended context continues "at the point where it had previously been suspended" |
| 10 | The stack has limited space, and running out throws an error | MDN glossary, [Call stack](https://developer.mozilla.org/en-US/docs/Glossary/Call_stack): "If the stack takes up more space than it was assigned, a 'stack overflow' error is thrown" |
| 11 | An error pops each frame that does not catch it | ECMA-262, [[[Call]]](https://tc39.es/ecma262/#sec-ecmascript-function-objects-call-thisargument-argumentslist) (10.2.1): the callee's context is removed from the stack before a throw completion is passed on. MDN, [throw](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/throw): control passes "to the first catch block in the call stack" |
| 11 | The error's name differs between engines | MDN, too much recursion: "InternalError in Firefox; RangeError in Chrome and Safari" |
| 10, 11 | The depth differs between engines and settings, and is in the thousands | Measured (see "Code"). No page read gives a number. ECMA-262 has no mention of a call depth limit or a stack overflow (searched for both terms) |

## Approved decisions

The owner approved all six recommendations on 2026-12-26.

1. **2D only.** Depth carries no meaning here, so there is no 3D view.
2. **The empty heap region stays.** It needs no view change and supports beat 10.
3. **The frames not drawn on beat 10** are a placeholder frame, as the Playground lens has (option A). A real elision marker could follow as its own ticket.
4. **The Playground link opens the bounded part**, with the overflow as the change to try.
5. **The old `js-call-stack` example** (`main → foo → baz, then bar`) is removed together with the editor, and its test is updated. The new story example covers the same ground.
6. **The research report's 2.2 is extended first**, as was done for the Garbage Collection story. Done.
