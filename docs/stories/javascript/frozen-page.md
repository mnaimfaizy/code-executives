# Why Cancel comes too late

- Module: javascript › Visualization (gallery), scenario id `frozen-page`
- Workflow: you build a product search with a Cancel button, a reviewer finds with the full product list that Cancel comes too late, and you split the work so that a click can run in between.
- Invisible effects it reveals: a click that waits in the task queue while code runs; a text the code has set but the browser has not drawn; an `await` that empties the stack and still gives a click no turn.
- Concepts touched: Event Loop & Coordination, Task Queues & Priority, Web APIs & Platform
- Sources: `docs/RESEARCH/JavaScript Execution Flow Report.md` › 4.1 (one stack, a long task makes the page unresponsive), 5.1 and 5.3 (microtasks before the next task). The HTML Standard, ECMA-262, the Long Tasks API and measurements supply the rest, see "Claim sources".
- Quiz ids it supports: javascript-q16 (heavy work off the main thread), q29 (chained promise callbacks cause input lag). Also q23 (a chain of microtasks keeps later tasks waiting) and, in part, q03 (microtasks run before a paint). The other questions about queues ask about order only, which the Event Loop story covers.
- Status: approved by the owner on 2026-12-27
- Ticket: #264

## Decided by the owner

1. **Separate from #268** ("Where a Callback Waits"). That story comes first and explains where a click listener waits.
2. **The slow part is a calculation.** The search scores 10,000 products and shows only the best 20 rows. With a plain list of 10,000 rows, filter and sort took 3 ms and layout 90 ms, so splitting the loop would not help.
3. **One choice point:** `await null` or `setTimeout` between the pieces. A Web Worker gets one sentence in an ending.
4. **Cast: you and a reviewer.** One browser tab is drawn at a time, with a name tag that says whose browser it is. The drawing is the Event Loop story's stack, queues and timers, plus a small picture of the page.
5. **The reviewer clicks Cancel.** The click is either too late or really stops the search. Clicks, not typing.
6. **2D only.**
7. **No new quiz questions.**
8. The JavaScript Visualization page gets the **scenario gallery** that the Git page has.
9. The **text corrections pull request** comes first, see "Prerequisites".

### A departure from the scenario rules

The scenario contract gives each member of the cast a region, and the Git scenario always draws all of them. This one draws **one tab at a time**: yours or Alex's. The reasons:

- Each tab has its own stack and queues, and they never affect each other. While Alex tests, nothing happens in yours.
- Two sets of four regions would not be readable on a phone.

The name tag keeps the rule that matters: the picture is a person's copy of the system, not the person. When the tab changes, the name tag must change in both its words and its colour.

## Prerequisites

1. **The text corrections pull request.** It must be merged before this scenario is built, because these statements would contradict it. Line numbers are from `main` at 41308fb.

   | Where | Line | It says | The scenario shows |
   |---|---|---|---|
   | Report | 148 | Promise work before a repaint is "crucial for building responsive" applications | The order is right, the benefit is the reverse: `await-null` |
   | Report | 113 | The "entire application" freezes | Clicks wait and the page does not update; some movement can go on |
   | Report | 125, 131, 135 | The callback itself is queued, in one queue | A task that delivers the click is queued |
   | `TaskQueues.tsx` | 211, 373 | Event callbacks are macrotasks | As above |
   | `TaskQueues.tsx` | 54 to 57, 217 to 239, 366 | A fixed order for timers and drawing | Drawing **may** happen between two pieces |
   | `WebAPIs.tsx` | 267, 510 | A timer always runs after a chance to draw | As above |

2. **Story #268.** It adds the queue source `user interaction`, which this scenario uses.

## Code

The code panel shows the version the beat runs. Each is 20 lines or fewer. `field`, `message`, `searchButton` and `cancelButton` are the page's elements, and `products` is the loaded list.

**Version `loop`** (18 lines, main beats 1 to 6):

```js
let cancelled = false;
function search() {
  cancelled = false;
  message.textContent = 'Searching…';
  const query = field.value;
  const scored = [];
  for (const product of products) {
    if (cancelled) return;
    scored.push(scoreProduct(product, query));
  }
  showBest(scored);
}
function cancel() {
  cancelled = true;
  message.textContent = 'Cancelled';
}
searchButton.addEventListener('click', search);
cancelButton.addEventListener('click', cancel);
```

**Version `await-null`** (20 lines, path `await-null`):

```js
let cancelled = false;
async function search() {
  cancelled = false;
  message.textContent = 'Searching…';
  const query = field.value;
  const scored = [];
  for (let i = 0; i < products.length; i += 100) {
    for (const product of products.slice(i, i + 100))
      scored.push(scoreProduct(product, query));
    await null;
    if (cancelled) return;
  }
  showBest(scored);
}
function cancel() {
  cancelled = true;
  message.textContent = 'Cancelled';
}
searchButton.addEventListener('click', search);
cancelButton.addEventListener('click', cancel);
```

**Version `set-timeout`** is the same but for line 10:

```js
    await new Promise((resolve) => setTimeout(resolve, 0));
```

**Version `split`** (main beat 7) is the unfinished draft. Line 10 is the comment `// a pause goes here`.

The versions come from one template in the model, so only line 10 can differ. The two helpers are not in the panel. A line under it says what they do: "`scoreProduct` compares every word of the search with every word of the product. `showBest` sorts the products and shows the best 20."

### The scoring function

This is what was measured. It is a plain fuzzy match based on edit distance, with no artificial delay. The search was `wirless hedphones cancelling`; a product has a name of 4 words and a description of 80 to 119 words.

```js
// Fuzzy score: every word of the query against every word of the name and the description.
function editDistance(a, b) {
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      const change = previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1);
      current[j] = Math.min(change, previous[j] + 1, current[j - 1] + 1);
    }
    previous = current;
  }
  return previous[b.length];
}
function bestMatch(word, text) {
  let best = 0;
  for (const other of text.toLowerCase().split(' ')) {
    best = Math.max(best, 1 - editDistance(word, other) / Math.max(word.length, other.length));
  }
  return best;
}
function scoreProduct(product, query) {
  let score = 0;
  for (const word of query.toLowerCase().split(' ')) {
    score += 3 * bestMatch(word, product.name) + bestMatch(word, product.description);
  }
  return { product, score };
}
```

## Measurements

Made on 2026-12-27 with the code above, on **one fast computer**. Clicks were trusted and sent through each browser's driver; Cancel was clicked 600 ms after Search. Headless Chrome 149.0.7827.55 ran with `--disable-frame-rate-limit`. The three browsers are not the current releases.

**Chrome, 10,000 products:**

| | `loop` | `await-null` | `set-timeout` |
|---|---|---|---|
| Full search, 5 runs | 1439 to 1464 ms | 1413 to 1469 ms | 1896 to 1918 ms |
| Long tasks during it | 1, the whole search | 1, the whole search | none |
| Cancel ran after the click, 6 runs | 830 to 858 ms | 833 to 863 ms | 0 to 9 ms |
| Cancel ran | after the search ended, 6 of 6 | after the search ended, 6 of 6 | between two pieces, 6 of 6 |
| Products scored when the click was made, 5 runs | 4,065 to 4,180 | 4,056 to 4,150 | 3,172 to 3,232 |
| Products scored in the end, all runs | 10,000 | 10,000 | 3,200 or 3,300, so 32 or 33 pieces |
| The page after Cancel | 20 results and "Cancelled" | 20 results and "Cancelled" | no results, "Cancelled" |
| "Searching…" was drawn | never | never | yes, after 17 to 18 ms |

**200 products:** 31 to 52 ms in all three versions, 5 runs each.

**How "was drawn" was found out**, in two ways that agree:

- `requestAnimationFrame` callbacks that ran while the text was "Searching…": 0 in every `loop` and `await-null` run, 32 or more in every `set-timeout` run. Without a rendering update there is nothing drawn.
- A trace of one more run per version, made twice (once with an earlier draft of the code, see below). `loop` and `await-null` had no `Paint` event before the search ended, and the only screenshot after it showed the results and "Cancelled" together. `set-timeout` had a `Paint` event at 17 to 18 ms, and its screenshot shows "Searching…".

**Other browsers** (Playwright builds, 5 runs per version with Cancel, 2 without):

| | Firefox 144.0.2 | WebKit 26.0 |
|---|---|---|
| `loop` and `await-null` | Cancel after the search, 10 of 10 | Cancel after the search, 10 of 10 |
| `set-timeout` | stopped, 5 of 5, at 2,700 or 2,800 products | stopped, 5 of 5, at 5,800 to 6,900 products |
| Full search, `loop` / `set-timeout` | about 1.57 / 2.13 s | about 1.1 / 0.95 s |

The behaviour is the same in all three. The **extra time is not**: WebKit had none. The outcome therefore says "in this browser".

### Why pieces of 100

A long task is one of more than 50 ms.

| Products per piece | One piece | Long tasks | Full search |
|---|---|---|---|
| 50 | about 7 ms | none | about 2.5 s |
| **100** | **about 14 ms** | **none** | **about 1.9 s** |
| 200 | about 29 ms | 0 or 1 per run, of 52 to 55 ms | about 1.7 s |
| 500 | about 72 ms | all 20 pieces | about 1.5 s |

A piece of 100 leaves room for a computer about 3.5 times slower. With Chrome's CPU slowed down four times, every piece of 100 took 56 to 62 ms and was just over the limit, while pieces of 50 stayed under it. A click then waits about 60 ms, not 1.4 s. See approved decision 2.

"One piece" is the full `loop` time divided by the number of pieces. The other sizes were measured in 3 runs each and the slowed-down cases in 1 run each, with an earlier draft of the same code that differed only in small details and took the same total time.

## Cast

| id | Name tag | Role | Their copy (region) |
|---|---|---|---|
| you | You | developer | your browser tab, tagged "Your browser" |
| alex | Alex | reviewer | Alex's browser tab, tagged "Alex's browser" |

Texts about Alex use the name, or "they".

## Regions and entities

| Region | Field | Holds |
|---|---|---|
| The page | `page` (this scenario only) | The search field, the Search and Cancel buttons, the status text, the results, and the name tag |
| Call stack | `frames` | At most two frames |
| Microtask queue | `microtasks` | `search`, on one beat |
| Task queue | `tasks` | The click on Cancel, on three beats |
| Timers | `timers` | `resolve`, on two beats |

**`timers`, not `waiting`.** The approved spec for #268 has a `waiting` area that replaces `timers`. This scenario keeps `timers`:

- Its one new idea is which queue the next piece joins. For that it needs the Event Loop story's picture, and the only thing outside the queues is one timer.
- `waiting` would also draw the two buttons with their listeners and the promise on nearly every beat. #268 has already explained those, and on a phone the page picture needs the room.

The cost: between two pieces of `set-timeout`, the rest of `search` is in no region, because it waits on the promise. The caption of `timer-search` says so.

### Entities

| id | Where | Label or name | Source | Cell |
|---|---|---|---|---|
| `search` | stack, microtasks | `search()` as a frame, `search` as an entry | `await` | bottom frame; microtask row 0 |
| `scoreProduct` | stack | `scoreProduct()` | | second frame |
| `cancel` | stack | `cancel()` | | bottom frame |
| `cancel-click` | tasks | `deliver the click` | `user interaction` | task row 0 |
| `resolve` | timers | `resolve`, 0 ms | `timeout` | timer row 0 |

- `search` keeps its id when it leaves the stack and joins the microtask queue, as `main` does in the Event Loop story.
- The `cancel-click` task is not the callback, so it has its own id, as in #268. The frame is `cancel`.
- No queue ever holds more than one entry. Queue rows are the index, as in the Event Loop story. The parts of the page never move.
- Slots: `search` has `query` (`'wirless…'`) and `scored` (a count such as `4,100 products`). The two loop variables are not drawn. `scoreProduct` and `cancel` have none. The array behind `scored` is on the heap, which is not drawn: `objects` is always empty.
- On every beat in **your** tab the stack is empty. So a frame or an entry always belongs to Alex's tab, and its id needs no prefix.

### Types

The shared snapshot needs nothing beyond #268's `user interaction` in `QueueSource`. The rest is for this scenario only, in `src/features/javascript/utils/frozenPageScenario.ts`:

```ts
export type CodeVersion = 'loop' | 'split' | 'await-null' | 'set-timeout';

/** The small picture of one browser tab. It shows what is on the screen, not what code has set. */
export interface PagePicture {
  /** Whose browser this is: the name tag. */
  owner: 'you' | 'alex';
  /** How many products are loaded. */
  products: 200 | 10000;
  /** The status text on the screen. */
  message: string;
  /** A status text the code has set and the browser has not drawn yet. */
  unpainted?: string;
  /** Rows on the screen. */
  results: 0 | 20;
}

/** What has run since the last click on Search, in order. */
export interface RanItem {
  id: 'search' | 'cancel' | 'stop';
  label: string;
}

export interface ScenarioBeat extends Snapshot {
  // id, title, caption, shot, focus, actor, time, command?, output?, action?, choice?, outcome?
  objects: [];
  microtasks: QueueEntry[];
  tasks: QueueEntry[];
  timers: QueueEntry[];
  page: PagePicture;
  /** The value of the variable on line 1. */
  cancelled: boolean;
  ran: RanItem[];
  code: { version: CodeVersion; line?: number };
}
```

- `cancelled` is a top-level variable, and no frame holds it once the script has ended. It is drawn beside line 1 of the code: `now: false` or `now: true`.
- `code.line` is the line that runs. It is absent when no code runs, and the panel then says `No code is running.` On `split-the-work` line 10 is marked as the open place, not as running.

## Shots

| Shot | Must keep in frame |
|---|---|
| overview | the page and all four regions |
| page | the page, with its name tag |
| page-stack | the page and the stack |
| page-timers | the page and the timers |
| stack-tasks | the stack and the task queue |
| queues | the microtask queue and the task queue, side by side or one above the other |
| timers-tasks | the stack, the task queue and the timers |

In 2D everything always shows, so a shot only decides which regions get the heavier outline.

## Paths

```
main (7) ──► choice "What goes between the pieces?"
                 ├─► await-null  (5) ──► ending: Cancel is still too late
                 └─► set-timeout (5) ──► ending: Cancel stops the search
```

17 beats in total. The times are clock times in the story; a search takes 1 to 2 seconds of them.

### main (7 beats)

| # | id | Time | Actor | Command or action | Shot | Focus | Title | Caption (≤ 60 words) |
|---|---|---|---|---|---|---|---|---|
| 1 | small-list | Mon 10:02:00 | you | Clicked Search with 200 products loaded | page | `page.results` | A search of 200 products | You built a product search that forgives typing mistakes. It compares your words with every word of every product and shows the best 20. Your test list has 200 products, and the results are there at once. There is a Cancel button too, but the search ends before you could click it. |
| 2 | open-pr | Mon 10:20:00 | you | `gh pr create --fill` → `https://github.com/acme/shop/pull/12` | page | `code` | You open a pull request | You open a pull request and ask Alex to review it. The loop checks `cancelled` before every product, so Cancel looks finished. But you have only seen this code with 200 products, and it has never had to stop. Nothing on your screen hints at a problem. |
| 3 | one-long-task | Mon 14:05:00 | alex | Loaded 10,000 products and clicked Search | page-stack | `search`, `scoreProduct`, `page.unpainted` | One long task starts | This is Alex's browser, with 10,000 products. The click on Search runs `search()`, which will score every product in one task. The code has already set the text to Searching…, but the page still says Ready. The browser cannot draw the change while this task runs. |
| 4 | cancel-waits | Mon 14:05:01 | alex | Clicked Cancel while the search was running | stack-tasks | `cancel-click`, `search`, `cancelled` | Cancel waits in the task queue | Alex clicks Cancel. The browser queues a task that will deliver the click, but a task cannot interrupt another one. The loop keeps checking `cancelled`, and it stays false: the only code that can change it is waiting for this loop to end. The page still says Ready. |
| 5 | too-late | Mon 14:05:02 | alex | Watched the page update | overview | `page.message`, `page.results`, `ran`, `cancelled` | Cancel runs after the search has ended | The search ends after 1.4 seconds in this run. Only now can the event loop take the waiting task, so `cancel()` runs. It sets `cancelled` to true, but no loop is left to check it. The page updates at last and shows 20 results and Cancelled together. |
| 6 | same-on-your-side | Mon 14:30:00 | you | Read Alex's review, then repeated the test with 10,000 products → `Alex: Cancel does nothing, and I never saw "Searching…".` | overview | `page.message`, `page.results`, `ran` | You see it too, with the full list | Alex reports that Cancel does nothing and that Searching… never appears. You load 10,000 products and see the same. The click was not lost and the button is not broken. The code was the same in the morning too: 200 products were simply done before anyone could notice. |
| 7 | split-the-work | Mon 14:45:00 | you | Split the loop into pieces of 100 products | overview | `code.pause` | You split the work into pieces | You cut the loop into 100 pieces of 100 products. One piece takes about 14 milliseconds here. After each piece the code should pause, so that a click can run, and then check `cancelled`. Two kinds of pause look equally short. What goes between the pieces? |

Choice point at beat 7: "What goes between the pieces?"

- `await-null`: "`await null`: pause without waiting for anything" → path `await-null`
- `set-timeout`: "`setTimeout`: wait for a 0 ms timer" → path `set-timeout`

Both are defensible. `await null` is short, costs no time, and really does empty the stack. The timer is clumsy and slower.

### await-null (5 beats)

| # | id | Time | Actor | Command or action | Shot | Focus | Title | Caption (≤ 60 words) |
|---|---|---|---|---|---|---|---|---|
| 1 | null-pushed | Mon 15:00:00 | you | `git commit -am "Pause with await null"`, then `git push` | page | `code.pause` | You add await null | After each piece you write `await null`. There is nothing to wait for, so the pause should cost almost no time, and `search` lets go of the stack 100 times. You try it with your 200 products. It works as before, so you push it and ask Alex to look again. |
| 2 | null-search | Mon 15:20:00 | alex | Loaded 10,000 products and clicked Search | page-stack | `search`, `scoreProduct`, `page.unpainted` | Alex searches again | Alex loads the new version with 10,000 products and clicks Search. The first piece of 100 products runs. The code has set the text to Searching…, and the page still says Ready. That is no surprise yet, because the first piece has not ended. |
| 3 | null-cancel-waits | Mon 15:20:01 | alex | Clicked Cancel while piece 41 was running | stack-tasks | `cancel-click`, `search`, `page.message` | Cancel waits for this piece | Piece 41 is running when Alex clicks Cancel. The click waits in the task queue, which is normal: no pause can interrupt a piece. But 40 pauses are already over, and the page still says Ready. In all that time the browser never got to draw. |
| 4 | null-next-piece-first | Mon 15:20:01 | alex | Waited for Cancel to work | queues | `search`, `cancel-click` | The next piece is always first | Piece 41 ends and the stack is empty, but the click does not run. `await null` has put the rest of `search` in the microtask queue. The event loop empties that queue before it takes a task. So piece 42 goes first, and so does every piece after it. |
| 5 | null-too-late | Mon 15:20:02 | alex | Watched the page update | overview | `page.message`, `page.results`, `ran`, `cancelled` | Cancel is too late again | All 100 pieces have run, still in 1.4 seconds, and only then `cancel()`. Alex sees the 20 results and the word Cancelled, just as before. For the event loop nothing has changed: one task and the microtasks after it held the page the whole time. |

Outcome (ending beat): `await null` split the code, but it gave nothing else a turn: every piece ran as a microtask, before the click and before the page could update. It cost nothing in speed, and Cancel still came too late.

### set-timeout (5 beats)

| # | id | Time | Actor | Command or action | Shot | Focus | Title | Caption (≤ 60 words) |
|---|---|---|---|---|---|---|---|---|
| 1 | timer-pushed | Mon 15:00:00 | you | `git commit -am "Pause with setTimeout"`, then `git push` | page | `code.pause` | You add a timer between the pieces | After each piece you wait for a promise that a 0 ms timer resolves. It looks clumsy, and 100 timers may cost some time. You try it with your 200 products. It works as before, so you push it and ask Alex to look again. |
| 2 | timer-search | Mon 15:20:00 | alex | Loaded 10,000 products and clicked Search | page-timers | `resolve`, `page.message` | A timer leaves a gap | Alex clicks Search and the first piece ends. The rest of `search` is in no queue. It waits for a promise, and the timer holds `resolve`, the function that settles it. No code is running, so the browser may draw the page. In this run it does: Searching… appears. |
| 3 | timer-cancel-queued | Mon 15:20:01 | alex | Clicked Cancel while piece 32 was running | stack-tasks | `cancel-click`, `search` | Cancel waits, but only for one piece | Alex clicks Cancel while piece 32 is running. The click waits in the task queue, as it did before. Splitting the work does not let a click interrupt a piece. It only makes the wait short: a piece takes about 14 milliseconds here. |
| 4 | timer-click-runs | Mon 15:20:01 | alex | Waited for Cancel to work | timers-tasks | `cancel`, `resolve`, `cancelled` | The click can run between two pieces | Piece 32 ends. The microtask queue is empty, because `search` waits for a timer. So the event loop can take a task, and in this run it takes the click: `cancel()` sets `cancelled` to true. If the timer were ready too, the browser could choose either one first. |
| 5 | timer-stops | Mon 15:20:01 | alex | Watched the search stop | overview | `page.message`, `page.results`, `ran`, `cancelled` | The next piece sees it and stops | The timer ends and `resolve` lets `search` continue. The next line checks `cancelled`, finds true and returns. In this run 3,200 of the 10,000 products were scored. No results appear, and the page says Cancelled. Alex approves the pull request. |

Outcome (ending beat): Cancel works, but with the timers a full search takes about 1.9 seconds instead of 1.4 in this browser; with `scheduler.yield()` it stayed at about 1.4, but Safari does not have it. A Web Worker is another way out, because it would score the products away from the page's own thread.

### Full snapshots

Each beat is the state **after** its event. "Clear" in the unpainted column means that the screen shows what the code has set. `cancelled` is false unless it says true.

| Beat | Tab, products | On the screen | Unpainted | Stack | Micro | Tasks | Timers | Has run | Code, line |
|---|---|---|---|---|---|---|---|---|---|
| small-list | you, 200 | `Best 20 of 200`, 20 rows | clear | empty | | | | `search()` | loop |
| open-pr | you, 200 | the same | clear | empty | | | | `search()` | loop |
| one-long-task | alex, 10,000 | `Ready`, 0 rows | `Searching…` | `search` (`scored` = `0 products`), `scoreProduct` | | | | | loop, 9 |
| cancel-waits | alex, 10,000 | `Ready`, 0 rows | `Searching…` | `search` (`4,100 products`), `scoreProduct` | | `cancel-click` | | | loop, 9 |
| too-late | alex, 10,000 | `Cancelled`, 20 rows | clear | empty; `cancelled` true | | | | `search()`, `cancel()` | loop |
| same-on-your-side | you, 10,000 | `Cancelled`, 20 rows | clear | empty; `cancelled` true | | | | `search()`, `cancel()` | loop |
| split-the-work | you, 10,000, reloaded | `Ready`, 0 rows | clear | empty | | | | | split, 10 marked |
| null-pushed | you, 200 | `Best 20 of 200`, 20 rows | clear | empty | | | | `search()` | await-null |
| null-search | alex, 10,000 | `Ready`, 0 rows | `Searching…` | `search` (`0 products`), `scoreProduct` | | | | | await-null, 9 |
| null-cancel-waits | alex, 10,000 | `Ready`, 0 rows | `Searching…` | `search` (`4,060 products`), `scoreProduct` | | `cancel-click` | | `pieces 1 to 40` | await-null, 9 |
| null-next-piece-first | alex, 10,000 | `Ready`, 0 rows | `Searching…` | empty | `search` | `cancel-click` | | `pieces 1 to 41` | await-null |
| null-too-late | alex, 10,000 | `Cancelled`, 20 rows | clear | empty; `cancelled` true | | | | `pieces 1 to 100`, `cancel()` | await-null |
| timer-pushed | you, 200 | `Best 20 of 200`, 20 rows | clear | empty | | | | `search()` | set-timeout |
| timer-search | alex, 10,000 | `Searching…`, 0 rows | clear | empty | | | `resolve` | `piece 1` | set-timeout |
| timer-cancel-queued | alex, 10,000 | `Searching…`, 0 rows | clear | `search` (`3,170 products`), `scoreProduct` | | `cancel-click` | | `pieces 1 to 31` | set-timeout, 9 |
| timer-click-runs | alex, 10,000 | `Searching…`, 0 rows | `Cancelled` | `cancel`; `cancelled` true | | | `resolve` | `pieces 1 to 32` | set-timeout, 17 |
| timer-stops | alex, 10,000 | `Cancelled`, 0 rows | clear | empty; `cancelled` true | | | | `pieces 1 to 32`, `cancel()`, `search() stops` | set-timeout |

- The search items, "`search()`", "`piece 1`" and "`pieces 1 to …`", are one item with the id `search`. Its label changes, its id does not.
- `too-late` and the two endings are drawn after the last code has ended and the page has updated, because that is what Alex sees. The `cancel()` frame is therefore not shown there; "Has run" keeps the order.
- **Frame tags**, as in the Event Loop story: `TASK` on `one-long-task`, `cancel-waits`, `null-search` and `timer-click-runs`. `MICROTASK` on `null-cancel-waits` and `timer-cancel-queued`, because every later piece resumes through the microtask queue. With a timer, that happens after the timer's task has called `resolve`.
- On `timer-click-runs` the timer is still counting. That is one possible order, and the caption says that the browser could also choose otherwise.

## Aha beats

| Beat | Naive model it breaks | Helper that proves it |
|---|---|---|
| main#5 `too-late` | "Cancel is broken, or my click was lost." | `ranBefore(beat, 'search', 'cancel')` is true, `queued(beat)` is empty, and `page.results` is 20 while `cancelled` is true. On `cancel-waits`, `queued(beat)` is `cancel-click` and `cancelled` is false. |
| await-null#4 `null-next-piece-first` | "`await` gives everything else a turn." | `frames` is empty and `nextToRun(beat)` is `search`, although `cancel-click` waits in `tasks`. |
| set-timeout#4 `timer-click-runs` | "A 0 ms timer is just a slower `await null`." | `microtasks` is empty, `running(beat)` is `cancel`, and `resolve` is still in `timers`, so a click ran between two pieces. |

Helpers, all pure:

- `nextToRun(beat)`: the id the standard fixes as next. The top frame if there is one, otherwise the first microtask, otherwise the only task. With several tasks it returns undefined, because the browser chooses.
- `queued(beat)`: the ids in both queues. `running(beat)`: the id of the top frame.
- `runningEntry(beat)`: the entry behind the frame tag, for the `running` prop of the 2D view.
- `ranBefore(beat, a, b)`: whether `a` is before `b` in `ran`.
- `screenIsBehind(beat)`: true when `unpainted` is set.
- `codeFor(version)`: the listing. `isFocused(beat, key)`.
- `routeFor(picks)` and `getTranscript(route)`, as in the Git scenario.

**Focus keys:** the ids of frames and entries, `cancelled`, `ran`, `code`, `code.pause`, `page.message`, `page.unpainted`, `page.results`.

## What the tests must prove

**Shape:** paths `main`, `await-null` and `set-timeout` with 7, 5 and 5 beats; unique ids; one choice, on the last beat of `main`; both options lead to an existing path whose `from` points back; both endings have an outcome. Titles have at most 8 words, captions at most 60.

**For both routes:**

1. `time` never goes backwards, every `actor` is in the cast, and every focus key exists on its beat.
2. `actor` equals `page.owner` on every beat.
3. No id is in two regions at once. No queue holds more than one entry.
4. While the page shows `Ready`, `unpainted` is `Searching…` on every beat with work on the stack or in a queue.
5. `cancelled` is true only on beats where `cancel` is on the stack or in `ran`.
6. The stack is empty on every beat in your tab.
7. `objects` is empty and `waiting` is absent on every beat.

**Route main + await-null:** aha 1 and 2. From `null-search` to `null-next-piece-first`, `screenIsBehind` is true. On the ending, `results` is 20 and `ran` is `search`, then `cancel`.

**Route main + set-timeout:** aha 1 and 3. `Searching…` is on the screen from `timer-search` to `timer-click-runs`. On the ending, `results` is 0, `ran` is `search`, `cancel`, `stop`, and the count is below 10,000.

**The code itself:** the listings have at most 20 lines, and `await-null`, `set-timeout` and `split` differ on line 10 only. The test runs each listing with stub elements, 1,000 products and a cheap `scoreProduct`, and queues a click on Cancel before the search starts. The status texts must be, in order:

| Version | Status texts | Products scored |
|---|---|---|
| `loop` | Searching…, Best 20, Cancelled | 1,000 |
| `await-null` | Searching…, Best 20, Cancelled | 1,000 |
| `set-timeout` | Searching…, Cancelled | fewer than 1,000 |

This was tried in Node on 2026-12-27 and gives these results, with 100 products scored in the last row. It cannot show drawing or real clicks; those claims rest on the standard and the browser measurements. No test checks a time in milliseconds.

**The page:** `?section=Visualization&scenario=frozen-page` opens the scenario, an unknown id shows the gallery, and the older visualizations on the page still work.

## The view on desktop and on a phone

The picture has two parts, one above the other: a new small drawing of the page, and the shared `EventLoopView2D`, unchanged. The page comes first, because it is what the cast sees.

**The page drawing** shows, from top to bottom: the name tag and the number of products; the search field with Search and Cancel; the status text; the results as 20 thin bars with the words `20 results` or `no results`. When `unpainted` is set, a dashed line under the status text says `set by the code, not drawn yet: Searching…`.

**Desktop:**

1. The page drawing is **818 units wide**, like the Event Loop drawing, and at most **150 units high**. The Event Loop drawing is 334 units high. Together with a 12-unit gap they are at most **496 units**.
2. `labelPx(1280, { view, inset: 18 })` is at least 10 for both. At 1024px it is 8.86, the same exception the Event Loop story has.
3. Code, caption and transcript stand above or below, never beside, so the drawing keeps the section's full width.

**Phone** (`usePhoneScreen`, below 640px, with `STORY_PHONE_BLEED`):

1. Both drawings are **444 units wide**. The page drawing is at most **190 units high**. The Event Loop drawing keeps its two-by-two arrangement and is 380 units high, which follows from its present geometry with two frames, three slot rows and one entry per queue.
2. With a 12-unit gap they are at most **582 units**, so at most 372 × 488px on a 390px-wide phone. **The page and all four regions show at once without scrolling** when the drawing is scrolled into view. This assumes 560px of visible height and has not been measured on a real phone.
3. `labelPx(390, { view, inset: 2 })` is **at least 10** and `labelPx(360, …)` at least 9. No text is below 12 units, except the existing tags at 11.
4. The two option buttons at the choice stand one above the other, and each is at least 44px high.
5. The code panel does not make the page scroll sideways. Line 10 of `set-timeout` is the longest, so the panel itself scrolls.

**Both:**

- Both drawings keep their size on all 17 beats. The Event Loop drawing gets the `extent` of all paths.
- The name tag has words and a colour. A change of tab is a short fade, not a slide, because nothing moves between the two browsers.
- States differ by word and outline, not by colour alone. Grey text has a contrast of at least 4.5:1.
- The shared view puts a `NEXT` tag on the first entry of **each** queue, so on `null-next-piece-first` both `search` and the click have one. It means "first in its queue", as on beat 8 of the Event Loop story. The numbers of the regions and the caption say which queue goes first.
- The buttons in the picture are drawings. They must not look or act like the scenario's own controls, and they are hidden from the keyboard.
- "Has run" is a line of text under the drawing. The transcript, choice, outcome and "try the other path" work as in the Git scenario.
- Motion follows `useReducedMotion`. There is no 2D/3D toggle.
- The section test for phones (`StoriesOnPhones.test.tsx`) gets a row for this scenario.

## What changes on the Visualization page

`src/features/javascript/components/sections/Visualization.tsx` gets a `ScenarioGallery` with this one entry above its hero, as on the Git page. Everything else on the page stays. `ScenarioGallery` needs no change.

Summary for the card: "Your product search works with 200 products. With 10,000, the reviewer's click on Cancel comes too late. Find out where the click waits, and choose how to let it through."

## Deliberately left out

- **"Everything freezes."** Clicks wait and the page does not update, but scrolling and some animations can go on. The captions name only what this page shows.
- **Any promise about order between tasks.** The standard lets the browser choose between task queues, and lets it skip drawing between timers. The captions say "can", "may" and "in this run".
- **The 4 ms rule for nested timers.** The outcome only gives the measured times. By the standard's text, a timer started after an `await` should not fall under the rule; Chrome and Firefox added the wait, WebKit did not.
- **A second search while one is running.** `cancelled` is one shared variable. With `set-timeout`, a new click on Search sets it to false again, and an old search can go on. Real code would disable the button or give each search its own `AbortController`.
- **Pieces by time instead of by count**, for example "pause when 10 ms have passed". It is the better choice across fast and slow devices, but needs more code.
- How to use `scheduler.yield()` and Web Workers. In Chrome, `scheduler.yield()` in place of the timer took 1445 to 1471 ms for the full search.
- A faster scoring function or a search on the server. Either may be the right answer in a real project.
- INP, layout, and long lists of rows (decision 2).

## Claim sources

"Report" is `docs/RESEARCH/JavaScript Execution Flow Report.md`. The standards were read on 2026-12-27.

| Beat | Claim | Source |
|---|---|---|
| main 3, 4 | One stack; a long run of code makes the page unresponsive | Report › 4.1 |
| main 3 | More than 50 ms is a long task, and the microtasks after a task count with it | [Long Tasks API](https://wicg.github.io/longtasks/#long-task): "An event loop task plus the perform a microtask checkpoint that follows immediately afterwards" |
| main 3, 5 | The page cannot be drawn while a task runs | HTML, [processing model](https://html.spec.whatwg.org/multipage/webappapis.html#event-loop-processing-model): updating the rendering is itself a task on the same loop. Measured: no paint before the end |
| main 4 | A user's click is delivered by a task | HTML, [user interaction task source](https://html.spec.whatwg.org/multipage/webappapis.html#user-interaction-task-source): click events "must be fired using tasks" |
| main 5 | Cancel runs after the search; the click is kept | Measured in three browsers |
| main 5, await-null 5 | Results and "Cancelled" appear together | Measured in Chrome (trace, 2 runs per version). The standard does not promise it |
| await-null 1, 4 | `await null` empties the stack, and the rest of the function continues as a microtask | ECMA-262, [Await](https://tc39.es/ecma262/#await); Report › 5.3; the Event Loop story, beats 6 and 10 |
| await-null 4 | Every microtask runs before the next task, including new ones | HTML, [perform a microtask checkpoint](https://html.spec.whatwg.org/multipage/webappapis.html#perform-a-microtask-checkpoint): "While the event loop's microtask queue is not empty"; Report › 5.3 |
| set-timeout 2 | The timer's task calls `resolve` | HTML, [timer initialization steps](https://html.spec.whatwg.org/multipage/timers-and-user-prompts.html#timer-initialisation-steps) |
| set-timeout 2 | The browser **may** draw between two pieces | HTML, processing model: a browser "might wish to coalesce timer callbacks together, with no intermediate rendering updates". Measured: drawn |
| set-timeout 4 | The browser chooses between a click and a timer | HTML, processing model: a task queue is "chosen in an implementation-defined manner" |
| set-timeout 5 | The next piece sees `cancelled` and stops | Measured in three browsers |
| outcome | 1.9 s with timers, about 1.4 s with one loop or `scheduler.yield()` | Measured in Chrome |
| outcome | `scheduler.yield()` continues in a new task and is not in Safari | [Prioritized Task Scheduling](https://wicg.github.io/scheduling-apis/); [browser-compat-data](https://github.com/mdn/browser-compat-data/blob/main/api/Scheduler.json): Chrome 129, Firefox 142, Safari no |
| outcome | A Web Worker runs code on another thread | MDN, [Using Web Workers](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers): calculations "without blocking the user interface thread" |
| decision 2 | Rows cost more than the filter in a plain list | Measured in Chrome 149, median of 7 runs, one list on this computer |

## Claims to add to the report

The report explains the order of the queues, but not what it means for clicks and drawing. Proposed text for the end of 5.3, after the corrections pull request has replaced the sentence about responsive applications:

> A page can only react to a click, or draw a change, when the event loop gets to that work. While one task runs, a click waits in a task queue and the page is not redrawn.52 A task that takes more than 50 milliseconds, counted together with the microtasks that follow it, is called a **long task**.56 Splitting long work into pieces helps only if the pieces are separate tasks. With `await null` between them, each next piece is a microtask, and the event loop empties the microtask queue before it takes another task, so a click still waits for all of them.52 With a timer between them, the browser can take the click first and may redraw the page, but the standard promises neither.52 `scheduler.yield()` is made for this purpose and continues in a new task, but it is not available in every browser.57 A Web Worker moves the calculation to another thread.58

> 56\. Long Tasks API, "Terminology", accessed December 27, 2026, https://wicg.github.io/longtasks/
>
> 57\. Scheduler: yield() method - Web APIs | MDN, accessed December 27, 2026, https://developer.mozilla.org/en-US/docs/Web/API/Scheduler/yield
>
> 58\. Using Web Workers - Web APIs | MDN, accessed December 27, 2026, https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers

Source 52 is the HTML Standard, which the approved spec for #268 adds. The report's last entry today is 48, #267 takes 49 to 51 and #268 takes 52 to 55. The numbers must be checked when this is added.

## UNSOURCED

- Until the paragraph above is in the report, the claims whose only source is a standard or a measurement are outside the report.
- **The cause of the extra time** with timers was not isolated. Measured is only that 100 pauses added about 0.46 s in Chrome, and none in WebKit.
- **The timer still counting while Cancel runs** (`timer-click-runs`) was not observed. Measured is that Cancel ran between two pieces.
- All times come from one fast computer and from browser builds that are not the current releases. How long a click waits with a real mouse was not measured.
- The Git and GitHub commands and the pull request's address are examples, not output from a real run.

## Approved decisions

The owner approved these with the spec on 2026-12-27.

1. **The title is "Why Cancel comes too late".** The list is not the cause: the page shows only 20 rows, and the calculation is what takes the time. The id and the address stay `frozen-page`.
2. **Pieces of 100 products.** They are never a long task on the computer that was measured, but are slightly over 50 ms on one four times slower. Pieces of 50 stay under it there, but the full search takes about 2.5 s instead of 1.9 s. The numbers are easy to follow (100 pieces of 100), and the wait stays short in both cases.
3. **The corrections pull request also adds the report paragraph**, as for #268, because it rewrites the same part of 5.3.
