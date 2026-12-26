# Memory Leaks: Why Is the Removed Panel Still in Memory?

- Module / section: javascript › Memory Leaks
- Question: I removed this element from the page. Why is it still in memory, and what lets it go?
- Sources: `docs/RESEARCH/JavaScript Execution Flow Report.md` › 6.1 (the collector "periodically reclaims memory"), 6.3 (marking from the roots, frames as roots, unreachable cycles are collected). When this spec was written the report said nothing about leaks, closures as heap objects, listeners or detached nodes. With approval, section 6.4 was added: see "Claims added to the report". Quiz ids it supports: javascript-q05 (a removed button still reachable from a closure), q12 (a removed node with a listener on a global bus), q15 (a closure in the reference path to a removed panel), q24 (detached nodes "retained by the same listener path"). q14 and q28 are about `WeakMap`, which this story does not cover.
- Status: approved by the owner on 2026-12-26, with all recommendations (see "Approved decisions" at the end)
- Ticket: #266

## What this adds to the earlier stories

- **Stack ↔ Heap** shows that a reference keeps an object alive. **Garbage Collection** shows how marking works and that an unreachable cycle is freed.
- This story shows a path **the code does not show**: from the window, through its list of listeners, to a function, to that function's variables, to the node. No variable of the running program names the panel.
- It is the first story to draw a function and its scope as heap objects (`kind: 'function'` and `'scope'`, so far used only by Playground traces).
- Marking is not taught again. Each collection takes one mark beat that shows the result.

## Code

```js
function showPanel() {
  const panel = document.createElement('div');
  const fit = () => {
    if (panel.isConnected) panel.textContent = innerWidth;
    else window.removeEventListener('resize', fit);
  };
  window.addEventListener('resize', fit);
  panel.addEventListener('click', function grow() { panel.classList.add('big'); });
  document.body.append(panel);
}

showPanel();
document.body.lastChild.remove(); // suppose a collection starts here
window.dispatchEvent(new Event('resize')); // as if resized; suppose another starts here
```

14 lines. Why this program:

- **The window outlives the panel.** Its list of listeners holds `fit`, and `fit` uses `panel`. That is the leak.
- **The contrast is in the same program.** `grow` is registered on the panel itself and is never removed. It leaks nothing: when the last outside path goes, panel and `grow` are an unreachable group and are freed together.
- **No variable holds `fit` or the panel after line 12.** The usual fix, returning a cleanup function, would leave a variable that is a second path to the panel, and the listener would no longer be the only cause. Here `fit` removes itself once its panel has left the page (Decision 1).
- **Line 14 stands in for the user resizing the window**, so the program runs without a person.

### Where it runs

| Where | Result (checked) |
|---|---|
| A browser page (Chromium, in an iframe) | Runs. Watched through a `WeakRef` while garbage was allocated to provoke collections: the detached panel survived three of them, and was freed after line 14. A real `resize` before line 14 removes `fit` early, as it should |
| jsdom, under Node | Runs to the end. `fit` is added once and removed once, and the body ends with no child element |
| Node alone | Fails: `ReferenceError: document is not defined` |
| Playground tracer (run inside jsdom) | Completes, but **draws the wrong picture**: see "Playground" |

### DOM or `EventTarget`

`EventTarget` exists in Node and would make the snippet runnable there. **Recommended: the DOM version.** The question is about an element removed from a page, the ticket and quizzes q12, q15 and q24 speak of detached nodes, and `EventTarget` would not repair the trace: the tracer cannot read its listener list either.

The mechanism was also tested in Node with `EventTarget`, `WeakRef` and `--expose-gc` (V8, as in Chromium, so one engine only): an object with a listener on itself was freed; one captured by a listener on a long-lived target was not; after `removeEventListener` it was. The shape of this story (both listeners, self-removal) was kept before the event and freed after it.

## Regions and shots

**Stack** (`frames`), bottom first:

| id | name | slots | beats |
|---|---|---|---|
| `global` | `global` | `window → window`, `showPanel: ƒ` | all |
| `showPanel` | `showPanel()` | `panel → panel`, `fit → fit` | 1 to 3 |
| `fitCall` | `fit()` | `[[scope]] → scope` | 7, 8 |

**Heap** (`objects`), a 3 × 2 grid:

| id | label | kind | slots | cell |
|---|---|---|---|---|
| `window` | window | object | `document.body → body`, `[[listeners]] → fit` or `empty` | col 0, row 0 |
| `body` | body | object | `lastChild → panel` or `null` | col 0, row 1 |
| `fit` | ƒ fit | function | `[[scope]] →` the frame `showPanel`, later `scope` | col 1, row 0 |
| `scope` | scope | scope | `panel → panel`, `fit → fit` | col 2, row 0 |
| `panel` | div | object | `isConnected: true` or `false`, `[[listeners]] → grow` or `empty` | col 1, row 1 |
| `grow` | ƒ grow | function | `[[scope]] →` the frame `showPanel`, later `scope` | col 2, row 1 |

How it stays literal, and where it simplifies:

- `[[listeners]]` is the DOM Standard's event listener list. The double brackets are the tracer's convention for something the program cannot read as a property. Each list holds at most one listener here, so one slot is enough.
- `document.body` shortens window → document → body. `lastChild` and `isConnected` are drawn as slots although the DOM computes them. `lastChild: null` assumes an otherwise empty body.
- Left out: the panel's own links to its parent and document. They point away from the panel, so they cannot keep it alive.
- The scope shows both variables of `showPanel`, as the language describes it. An engine may keep fewer. The path through `panel` is needed either way.
- **The window is a root.** The views draw no tag for `Snapshot.roots`, so the path starts at the `global` frame, which gets the `ROOT` tag, and its `window` slot. `roots` stays absent.

| Shot | Must keep in frame |
|---|---|
| overview | both regions, every object and reference |
| heap | all six cells and the references between them |
| bridge | the stack, `fit`, `grow` and `scope` |
| gc | the stack and all six cells, with room for a state tag on each object |

The shared `stack` shot is not used.

## Beats

Each beat is a full snapshot. "→" is a reference. In the captions, backticks mark code names; the model stores them as plain text.

| # | id | Line | Shot | gcPhase | Focus | Title | Caption |
|---|---|---|---|---|---|---|---|
| 1 | listen-on-window | 7 | overview | none | `window.[[listeners]]`, `fit`, `fit.[[scope]]` | The window holds a function | `showPanel` has made a `div` and a function, `fit`. `addEventListener` puts `fit` in the list of listeners that belongs to the window, so the window now holds a reference to it. `fit` uses `panel`, so it holds a reference to the variables of `showPanel`. |
| 2 | listen-on-panel | 8 | heap | none | `panel.[[listeners]]`, `grow`, `grow.[[scope]]` | The panel holds one too | The panel gets a listener of its own, `grow`. This one is in the panel’s list, not the window’s. `grow` also uses `panel`, so the two can reach each other. Two listeners that use the same panel: remember which list each one is in. |
| 3 | panel-in-page | 9 | heap | none | `body.lastChild`, `panel`, `panel.isConnected` | The panel joins the page | `append` puts the panel in the document: the body now refers to it as its last child. The program can reach the panel in several ways: from the variable `panel`, from the page, and through the listener on the window. |
| 4 | scope-stays | 12 | bridge | none | `scope`, `fit.[[scope]]`, `grow.[[scope]]` | The frame goes, its variables stay | `showPanel` has returned and its frame is gone. Its variables are not: `fit` and `grow` still refer to them, so they live on, drawn here as a scope on the heap. A function together with the variables it can still use is a closure. |
| 5 | panel-removed | 13 | heap | none | `body.lastChild`, `panel`, `panel.isConnected` | Removed from the page | `remove()` takes the panel out of the document. The body no longer refers to it, and nobody can see it. It is now a detached node. `remove()` changed the page and nothing else: the window’s list of listeners is as it was. Is the panel garbage? |
| 6 | still-reached | 13 | gc | mark | `global.window`, `window.[[listeners]]`, `fit.[[scope]]`, `scope.panel`, `panel` | The collector still reaches it | No. Suppose a collection starts here. From the global frame it reaches the window, then `fit`, then the scope, then the panel. Everything is marked, so nothing is freed. The program is finished with the panel, but one forgotten listener keeps it. That is a memory leak. |
| 7 | listener-runs | 4 | overview | none | `fitCall`, `fitCall.[[scope]]`, `scope.panel`, `panel.isConnected` | The listener still runs | The window is resized, so it calls `fit`, and `fit` reads the removed panel. The collector was right to keep it: code that can still run can still use it. This time `fit` finds that the panel is no longer connected to the page. |
| 8 | listener-removed | 5 | overview | none | `window.[[listeners]]`, `fit` | `removeEventListener` cuts one reference | So `fit` takes itself off the window’s list. It passes the same function that was added; a new function with the same code would match nothing. One reference is gone. Nothing has been freed, and `fit` is still running, so its scope is still in use. |
| 9 | no-path-left | 14 | heap | none | `panel.[[listeners]]`, `grow`, `grow.[[scope]]`, `scope.panel` | One listener was never removed | `fit` has returned. Look at `grow`: nobody removed it. It is still in the panel’s list, and through its scope it still refers to the panel. All four objects have a reference arriving. Will `grow` keep the panel alive, as `fit` did? |
| 10 | not-reached | 14 | gc | mark | `global.window`, `window`, `window.document.body`, `body` | The search ends at the window | Suppose another collection starts here. It reaches the window and the body, and there the references end. Four objects get no mark. `grow` is held only by the panel, and the panel only by objects that nothing outside the group refers to. |
| 11 | all-freed | 14 | gc | sweep | `panel`, `fit`, `scope`, `grow` | The panel is freed at last | No. The panel, its scope and both functions are reclaimed together, `grow` included. A listener is a leak when something that lives longer holds it, as the window held `fit`. When this happens is up to the engine: a program can drop the last path, not start the collection. |

What is on screen:

| # | Frames | Heap, what changed |
|---|---|---|
| 1 | `global`, `showPanel` | `window`, `body`, `fit`, `panel`, all `live`. `window.[[listeners]] → fit`. `fit.[[scope]]` points at the frame `showPanel`. `body.lastChild: null`, `isConnected: false` |
| 2 | the same | `grow` appears. `panel.[[listeners]] → grow`; `grow.[[scope]]` points at the frame |
| 3 | the same | `body.lastChild → panel`, `isConnected: true` |
| 4 | `global` | `scope` appears; both `[[scope]]` slots now point at it |
| 5 | `global` | `body.lastChild: null`, `isConnected: false` |
| 6 | `global` (ROOT) | all six `marked`. No reference changed |
| 7 | `global`, `fitCall` | all six `live` again |
| 8 | the same | `window.[[listeners]]: empty` |
| 9 | `global` | nothing changed on the heap |
| 10 | `global` (ROOT) | `window`, `body` `marked`; `fit`, `scope`, `panel`, `grow` `unmarked` |
| 11 | `global` | those four `collected`; `window`, `body` stay `marked` |

11 beats.

Aha beats:

- **#6 `still-reached`** breaks "I removed it from the page, so it is gone".
- **#11 `all-freed`** breaks "every listener you forget to remove is a leak". `grow` was never removed and is freed with the panel.

Beats 5 and 9 ask; beats 6 and 11 answer.

## What the beat model's tests must prove

Besides the usual checks (11 beats, unique ids, valid lines, references, focus keys and cells):

1. **Detached but reachable (beat 6).** `body` has no reference to `panel`, no frame slot refers to `panel`, `fit` or `scope`, and `panel` is in `getReachable`.
2. **The listener is the only cause.** Beat 6 with `window.[[listeners]]` emptied reaches exactly `window` and `body`.
3. **One reference is the whole fix.** Between beats 7 and 8 the only reference that disappears is `window.[[listeners]]`.
4. **Still in use while it runs.** `scope` is reachable on beat 8, through the frame `fitCall`, and not on beat 9.
5. **A listener that never leaks (beats 9 to 11).** `panel.[[listeners]] → grow` is present on beats 2 to 10. On beat 9 each of the four objects has a reference arriving and none is reachable. On beat 11 all four are `collected`.
6. **Marks equal reachability** on beats 6 and 10, and beat 11 collects exactly what beat 10 left `unmarked`.

Test 2, reachability on every beat, every focus key, every arrow's path and the label widths were checked on a scratch copy of these beats with the shared helpers.

## What the views need

**No new field, state or shot.** `StackHeapView2D` already draws function and scope objects, a reference from the heap to a frame, and the `MARKED`, `UNMARKED` and `RECLAIMED` tags. To check on screen:

- Three columns make the drawing 1030 × 480 instead of 800 × 480, so text is smaller at the same page width. Use a fixed 3 × 2 `grid` so the size never changes.
- Beat 3 has the most arrows (9), including two from the heap back to the `showPanel` frame.
- Ids and labels are short on purpose: `ƒ onResize #onResize` would run into the `RECLAIMED` tag.

**2D only (recommended).** The standard allows 3D "only where depth carries meaning". Here almost every reference stays inside the heap, and the path reads left to right in 2D. `StackHeapView3D` could draw it with little code, but six labels, tags and nine arrows would need checking at each shot, for no added meaning.

## Playground

**Do not link this program.** In the tracer it runs without an error, but the picture contradicts the story:

- The window is drawn as nothing and the panel as an empty `HTMLDivElement`. No listener list appears, and `grow` never does.
- From line 12 on, panel, `fit` and scope are tinted **unreachable**, although the window still holds them. A learner would see "garbage" exactly where the story says "leak".

An `EventTarget` version has the same cause: its list is internal, and the tracer reads only an object's own enumerable properties.

**Recommended: a new story example with a `Set` in place of the window's list**, exported from the story module as `PLAYGROUND_CODE` (as the recursion story does), lens Stack & Heap:

```js
const listeners = new Set(); // stands in for the window's list of listeners

function showPanel() {
  const panel = { name: 'panel', open: true };
  const fit = () => {
    if (!panel.open) listeners.delete(fit);
  };
  listeners.add(fit);
  return panel;
}

let panel = showPanel();
panel.open = false;
panel = null; // only the listener leads to the panel now
for (const listener of listeners) listener();
console.log(listeners.size);
```

Traced: 16 steps, completes. The panel, `fit` and the scope stay untinted after line 14 (only the `Set` leads to them) and are tinted at the end. With line 6 deleted, they are never tinted. It also runs in plain Node and prints `0`.

Link text: "a small version of this program opens there, with a `Set` in place of the window's list, because the Playground cannot see a real one. Run it and watch the panel become unreachable at the end. Then delete line 6 and see it stay." A trace never shows the collection itself (ADR 0004).

## What this replaces in the section

In `src/features/javascript/components/sections/MemoryLeaks.tsx`:

- **Goes:** the "Interactive Memory Leak Visualization" card with `MemoryLeaks2D`, and the `isAnimating` state that locks the buttons while it plays. The drawing makes leaked objects grow on a timer and shows a memory figure that nothing measures.
- **Goes:** example 1, "Event Listener Memory Leak". Its listener is on the button itself, and the button is still in the page. Calling it three times does add three handlers, but it does not show a removed element kept alive, and "DOM elements … remain in memory indefinitely" does not follow from it. The story takes its place.
- **Stays, without a picture:** "Global Variable Accumulation", "Detached DOM Nodes" and "Timer and Interval Leaks", with their code. "Detached DOM Nodes" (an array that holds nodes) is a useful second case.
- **Stays:** the overview cards, impact and best practices, apart from the corrections below.
- **Add one line of prose by the story:** `removeEventListener` must get the same function and the same `capture` value. The function half is in beat 8's caption; `capture` is left out of the beats because nothing in the program uses it.

`MemoryLeaks2D.tsx` cannot be deleted: `Visualization.tsx` imports it. `sectionPlaygroundLinks.test.tsx` covers this section's links and must change with it.

### The circular reference text is wrong

It contradicts the approved Garbage Collection story (beat 8), the report's 6.3 and the Garbage Collection section's own Key Insight. Two objects that only refer to each other are collected.

| File | Text |
|---|---|
| `MemoryLeaks.tsx`, example 2 | Title "Circular Reference Memory Leak"; "prevent garbage collection even when no longer needed"; the comment `// Objects still not garbage collected!`; the impact "remain in memory until circular references are broken" |
| `MemoryLeaks.tsx`, lists | "Avoid creating circular references", "Breaking circular references", "Avoid circular references in object design" |
| `MemoryManagement.tsx` | "Circular references" in the list of common causes |
| `Visualization.tsx` | "Circular references block collection", and the demo "Circular Reference", drawn by `MemoryLeaks2D` |

**Recommended:** remove example 2 and the three list items, and put one sentence in their place: "A circular reference is not a leak by itself", with a link to the Garbage Collection story. Correct the text in the other two files in the same PR, and take the "Circular Reference" demo out of `Visualization.tsx`: `MemoryLeaks2D` picks its drawing by position in that list, so the remaining demos must keep their numbers. Its Playground sample, `js-memory-leaks-circular-references`, goes too: its code is sound, but as the "solution" to this example it teaches a fix for something that is not a problem.

Also found, not part of this story: the "Related Topics" links use labels such as `?section=memory-management`, which match no section label and so open the Introduction.

## Deliberately left out

- Other ways to remove a listener: `once`, and an `AbortSignal`.
- `WeakMap`, `WeakRef`, timers, caches and accidental globals.
- Finding leaks with DevTools, and how much memory a leak costs.
- What exactly each engine keeps for a closure.
- Generations, and when a collection starts.

## Claim sources

"Report" is `docs/RESEARCH/JavaScript Execution Flow Report.md`.

| Beat | Claim | Source |
|---|---|---|
| 6, 10 | Marking starts at the roots, the global frame included, and follows references | Report › 6.3 |
| 9 to 11 | Objects that refer to each other are collected when no root reaches them | Report › 6.3, last paragraph |
| 11 | An unmarked object is reclaimed | Report › 6.3, Sweeping |
| 4 | A returned function's frame is popped | Report › 2.2 |
| all | Values and references shown | The program run in jsdom; the listener lists follow the DOM Standard |

## Claims added to the report

The report backed none of these when the spec was written. Its section 6.4 now does, citing the sources below (opened on 2026-12-26). Nothing is left UNSOURCED.

| Beat | Claim | Primary source and what it says |
|---|---|---|
| 1, 2 | An event target has a list of listeners, and each entry holds its function | DOM Standard, [event listener](https://dom.spec.whatwg.org/#concept-event-listener): each `EventTarget` "has an associated event listener list"; a listener has a `callback` |
| 1, 4 | A function keeps a reference to the variables around it, after the outer function has returned | ECMA-262, [function objects](https://tc39.es/ecma262/multipage/ordinary-and-exotic-objects-behaviours.html), Table 26: `[[Environment]]` is "the Environment Record that the function was closed over". MDN, [Closures](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Closures) |
| 5 | `remove()` only takes the element out of its parent | MDN, [Element.remove()](https://developer.mozilla.org/en-US/docs/Web/API/Element/remove): it "removes the element from its parent node" |
| 5, 6 | A removed node stays in memory while something refers to it, and is then called detached | Chrome DevTools, [Fix memory problems](https://developer.chrome.com/docs/devtools/memory-problems): "detached" means "removed from the DOM tree but some JavaScript still references it". MDN, [removeChild()](https://developer.mozilla.org/en-US/docs/Web/API/Node/removeChild) agrees |
| 6 | A forgotten listener on a longer-lived target is a leak | V8, [Tracing from JS to the DOM](https://v8.dev/blog/tracing-js-dom): its example forgets "to unregister an event listener", and "None of the objects referenced by the event listener can be garbage collected" |
| 6, 10 | The window is a root | Chrome DevTools, [Memory terminology](https://developer.chrome.com/docs/devtools/memory-problems/get-started): it lists "Window global object" among the roots. V8, [Trash talk](https://v8.dev/blog/trash-talk): the root set includes "the global object" |
| 8 | Removal needs the same function (and the same `capture`) | DOM Standard, [removeEventListener](https://dom.spec.whatwg.org/#dom-eventtarget-removeeventlistener): it matches type, callback and capture. MDN, [removeEventListener()](https://developer.mozilla.org/en-US/docs/Web/API/EventTarget/removeEventListener): `capture` is the only option checked |
| 11 | A program cannot start a collection | MDN, [Memory management](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Memory_management): "not possible to programmatically trigger garbage collection in JavaScript"; engines may offer it behind flags |
| 11 | A listener on the node itself does not keep the node alive | **No page read says this directly.** It follows from the unreachable-cycle rule, and the Node test above agrees |
| none | What a closure keeps differs from the language's model | Chrome DevTools, [Heap snapshots](https://developer.chrome.com/docs/devtools/memory-problems/heap-snapshots) describes unused closure variables kept in shared V8 contexts. Not stated in any caption |

The MDN Memory management page also says "Circular references are a common cause of memory leaks". That sentence is in its part on reference counting, which it says no modern engine uses.

## Approved decisions

The owner approved all seven recommendations on 2026-12-26.

1. **`fit` removes itself** when its panel has left the page, so the window is the only thing keeping the panel. The section's prose can show the more familiar pattern, a returned cleanup function.
2. **The DOM version, not `EventTarget`.** The snippet does not run in plain Node.
3. **2D only.**
4. **The Playground link opens the `Set` version**, with the sentence that says why.
5. **The circular reference example and its Playground sample are removed.** The same claim is corrected in `MemoryManagement.tsx` and `Visualization.tsx`, and the wrong demo is taken out of `Visualization.tsx`, all in the same PR.
6. **Example 1, "Event Listener Memory Leak", is removed.** The three other examples stay without a picture.
7. **The research report is extended first.** Done: section 6.4.
