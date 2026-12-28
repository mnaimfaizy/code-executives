# Which Row Is Which?

- Module / section: react › Reconciliation
- Story id: `which-row-is-which`
- Question: When a list changes its order, how does React know which row is which?
- Sources: `docs/RESEARCH/React.js Deep Dive and Ecosystem.md` › 6.1 "The Reconciliation Process", 6.2 "The Diffing Algorithm" (keys identify children and preserve state), 7.2 "State". The report says nothing about fibers that hold state, index keys or which rows move, see "Prerequisites". A run of the story's code, React's documentation and React's source supply the rest, see "Claim sources". Quiz: supports `react-q06` and `react-q19`; two new questions, `react-q32` and `react-q33`.
- Status: draft, waiting for the owner's approval
- Ticket: #277

## Decided by the owner

1. The story is about **which row is which**. A row moves to the front, and the key decides which row keeps its like.
2. **Index key first**, which shows the bug. Then the same move runs again with an id.
3. **Three rows: A, B, C.** C has 1 like and moves to the front.
4. **Three layers are drawn**: the new elements (name, key), React's fibers (key, likes) and the page (the `<li>` rows). Links show each match and the `<li>` that each fiber owns. A short ordered list shows the DOM operations.
5. **2D and 3D.** In 3D, each layer has its own depth. 2D is the default.
6. The story **replaces `ReconciliationVisualization`** on the Reconciliation page, and the old file is deleted in the story's pull request. `VirtualDOMDiffing` stays.
7. **Two quiz questions**, q32 and q33.
8. **One React corrections pull request comes first**: all mistakes in the React pages, the report and the quiz explanations.

The owner also approved the outline: the 11 beats below, in this order.

**The takeaway**, shown under the story: "A key tells React which row is which. State stays with the key, not with the text on the screen. So use an id that belongs to the item."

## Prerequisites

The corrections pull request (decision 8) is merged before the story is built. Every line was checked against `origin/main` at 41308fb.

### `src/features/react/components/sections/Reconciliation.tsx`

| Line | Current text | New text |
|---|---|---|
| 28-32 | "Reconciliation is the name React gives to the entire process of syncing the Virtual DOM with the real DOM. … creating a new Virtual DOM tree. This new tree is then compared to the previous one, and based on the differences, React creates a minimal "list of updates" that must be applied to the real DOM." | "When a component's state or props change, React calls the component again and gets new elements. Reconciliation is the step that compares these elements with the fibers React kept from the last render. A fiber holds a component's state and a link to its DOM nodes. React marks what to insert, move, update or delete, and then changes the DOM in the commit." |
| 35-36 | "This process allows React to update the user interface with a minimum number of operations, a significant performance gain over direct DOM manipulation." | "React changes the DOM only where the results differ. This avoids rebuilding the whole page. It is not always the smallest possible number of operations." |
| 40-41 | "Transform declarative UI descriptions into efficient, minimal DOM operations that maintain optimal performance." | "Turn a description of the UI into DOM operations, and leave the parts that did not change alone." |
| 50 | "The Diffing Algorithm: Finding Minimal Changes" | "The Diffing Algorithm: Finding What Changed" |
| 54-56 | "… to find the differences between the two Virtual DOM trees. It operates on two key assumptions:" | "The core of reconciliation is the "diffing algorithm". It is a heuristic: it uses simple rules instead of searching for the fewest possible changes. It rests on two assumptions, about types (1 and 2) and about keys (3):" |
| 95-96 | "… or moved, preventing unnecessary re-creation of DOM nodes." | "For lists of elements, React uses keys to identify which items have been added, removed, or moved. Without keys, React uses the position, so a row can get the state of another item. A key that changes on every render makes React create every row again." |
| 118-120 | "Enables "incremental rendering" by breaking work into smaller chunks that can be paused and resumed, allowing the browser to handle other tasks like user input or animations." | "Enables "incremental rendering". For work that is not urgent, such as a transition, React can pause rendering and resume it later, so the browser can handle user input in between. The DOM changes in the commit are not split up." |
| 138 | "Pause/resume capability" | "Can pause non-urgent rendering" |
| 151-152 | "Experience React's concurrent rendering engine. Watch how Fiber processes updates incrementally, …" | "This picture shows a small fiber tree before an update. It has no controls." |
| 156-157 | "**Demo:** When counter state changes from 0 to 1, …" | Remove. The tool never leaves its first state |
| 175-176 | "**Predictable Performance:** Consistent update patterns regardless of UI complexity" | "**Predictable Rules:** The same rules for types and keys apply everywhere" |
| 220 | "Compare old vs new tree structures" | "Compare new elements with the current fibers" |
| 233-234 | "Minimal Updates", "Only changed DOM elements updated" | "Targeted Updates", "The DOM changes only where results differ" |

Lines 149 to 158 then go with the story's pull request. The new text covers the time in between.

### `src/features/react/components/sections/VirtualDOM.tsx`

| Line | Current text | New text |
|---|---|---|
| 35 | "simple JavaScript objects that represent a DOM element" | "simple JavaScript objects that describe a DOM element or a component" |
| 76 | "Expensive - triggers layout recalculation" | "Can make the browser recalculate the layout" |
| 79 | "Cheap - in-memory object manipulation" | "Creates objects in memory. React must still update the DOM afterwards" |
| 94 | "Slow for frequent updates" | "Depends on how much changes" |
| 97 | "Fast diffing and minimal updates" | "Adds a comparison, and avoids DOM changes where nothing differs" |
| 134-135 | "React compares the new Virtual DOM with the previous version, identifying the minimal set of changes needed." | "React compares the new elements with the tree it kept from the last render, and marks what has to change. This is reconciliation." |
| 145 | "Reconciliation" | "Commit" |
| 147-148 | "React updates only the changed parts of the real DOM, minimizing expensive browser operations." | "React applies the marked changes to the real DOM." |
| 169 | "how React identifies minimal changes" | "how React finds what changed" |
| 242 | "Minimal changes calculation" | "Finds where the results differ" |

### Other React files

`S/` is `src/features/react/components/sections/`, `V/` is `src/features/react/components/visualizations/2d/`.

| Where | Current text | New text |
|---|---|---|
| `S/Introduction.tsx`, 63-64 | "React's Virtual DOM and reconciliation algorithm enable lightning-fast UI updates by minimizing expensive real DOM manipulations." | "You describe the UI for each state. React compares it with what it kept from the last render, and changes the DOM only where the results differ." |
| `S/Introduction.tsx`, 77 | "enables efficient UI updates through intelligent diffing and minimal DOM manipulation" | "lets React compare two renders and change the DOM only where they differ" |
| `S/Introduction.tsx`, 94 | "Minimal DOM updates" | "DOM updates only where results differ" |
| `V/VirtualDOMDiffing.tsx`, 261 | "Differences between trees (minimal changes needed)" | "Differences between the two renders" |
| `V/VirtualDOMDiffing.tsx`, 278 | "Finding minimal changes" | "Finding what changed" |
| `V/VirtualDOMDiffing.tsx`, 234-241 | Legend entries "Added" and "Removed", which never occur | Remove both entries |
| `V/ReactConceptMapVisualization.tsx`, 129 | "React's reimplementation of reconciliation for better performance" | "React's reconciliation engine since version 16, built for incremental rendering" |
| `V/ReconciliationVisualization.tsx`, 244-249 | Separate "Render phase" and "Reconcile phase" | No change. This text never shows, and the story deletes the file |

### Quiz explanations, `quiz-banks/react.quiz.json`

| Question, line | Current text | New text |
|---|---|---|
| q04, 105 | "… React processes the update and renders a new tree, reconciliation compares it to the previous tree, and the commit phase applies the minimal DOM changes." | "The click handler triggers a state update. React processes the update and calls the components. While it renders, it compares the new elements with the tree it kept from the last render. The commit phase then applies the DOM changes it found." |
| q04, 96 and 102 | "React compares the new element tree with the previous one" | No change. An acceptable simplification, and the order stays right |
| q05, 142 | "Calling the component is part of rendering, actual browser DOM mutations happen in the commit phase, comparison is reconciliation, …" | "Calling the component is part of the render phase. The comparison is called reconciliation, and it happens during the render phase, not after it. Changes to the browser DOM happen in the commit phase. Queued updates are part of scheduling and batching." The answers stay valid |
| q15, 414 | "React renders a new element tree in memory, compares it to the previous one, and commits only the required changes to the real DOM." | "React calls the components, compares the new elements with the tree it kept from the last render, and changes the real DOM only where the results differ." The old text was an acceptable simplification |

### The research report

| Line | Current text | New text |
|---|---|---|
| 101 | "calculates the "minimal set of changes to be applied to the DOM," and performs only those specific updates" | "finds where the two differ, and changes the DOM only there" |
| 118 | "Any change causes the entire DOM tree to be updated, which is a slow and laborious operation." | "A change updates only the nodes it touches. The browser may then have to recalculate the layout of other parts of the page." |
| 118 | "Updates are quick and effective because they are tailored to only the modified nodes." | "An update creates new objects in memory. React must still change the real DOM afterwards." |
| 125 | "React creates a minimal "list of updates" that must be applied to the real DOM.26 This process is what allows React to update the user interface with a minimum number of operations, a significant performance gain over direct DOM manipulation.25" | "React creates a "list of updates" that must be applied to the real DOM.26 React changes the DOM only where the results differ. This is not always the smallest possible number of operations." |
| 127 | "The Diffing Algorithm: Finding the Minimal Changes" | "The Diffing Algorithm: Finding What Changed" |
| 135 | "… preventing unnecessary re-creation of DOM nodes and preserving the element's state.6" | "… so that the item keeps its DOM nodes and its state.6" |

**Text the report needs**, new, after line 135:

> **Fibers.** React does not keep state in the elements. For each component it keeps an internal object, a fiber, with the component's state and links to its DOM nodes ([Virtual DOM and Internals](https://legacy.reactjs.org/docs/faq-internals.html)). New elements are compared with the fibers from the last render.
>
> **Index keys.** If a list has no keys, React uses the index. When the order changes, an index names a different item, so a row can get the state of another item ([Rendering Lists](https://react.dev/learn/rendering-lists)). An id that belongs to the item avoids this.
>
> **Which rows move.** React does not look for the fewest moves. In React 19.3, moving the last of three rows to the front moves the other two rows. The general problem of finding the fewest changes between two trees is too slow to solve on each render, so React uses simple rules ([Reconciliation](https://legacy.reactjs.org/docs/reconciliation.html)).

### Found while checking, not in the research

These lines make the same mistakes. See open question 3.

| Where | Current text | New text |
|---|---|---|
| `S/VirtualDOM.tsx`, 235 | "Fast object manipulation vs slow DOM updates" | "The comparison works on objects in memory" |
| `S/DOMFundamentals.tsx`, 150-152 | "a library designed to solve the fundamental inefficiency of direct DOM manipulation through declarative programming and intelligent diffing algorithms" | "a library that lets you describe the UI for each state, and that updates the DOM for you" |
| Report, 101 | "This process is far more efficient than the traditional method of re-rendering the entire DOM.6" | "This avoids rebuilding the whole page.6" |

**Outside the React module**, a text search for these claims found no mistake that the story contradicts.

## Code

```jsx
const START = [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }];
function Row({ name }) {
  const [likes, setLikes] = useState(0);
  const like = () => setLikes(likes + 1);
  return <li>{name} <button onClick={like}>{likes}</button></li>;
}
function App() {
  const [rows, setRows] = useState(START);
  const moveLast = () => setRows([rows[2], rows[0], rows[1]]);
  return (
    <>
      <button onClick={moveLast}>Move last to front</button>
      <ul>
        {rows.map((row, index) => (
          <Row key={index} name={row.name} />
        ))}
      </ul>
    </>
  );
}
```

20 lines. The first line of `START` has the most characters, 87. In part 2, only line 15 is different:

```jsx
          <Row key={row.id} name={row.name} />
```

**How `STORY_CODE` shows two keys.** `STORY_CODE` holds the version above. `codeFor(beat)` replaces `key={index}` with `key={row.id}` in part 2, and the panel shows the result. This departs from the beat model's "one snippet", and it is the better choice:

- Both versions have 20 lines, so `line` means the same line on every beat.
- The learner sees real code for the part that is running, with one difference.
- Two full lists in one snippet would need more than 20 lines, or a helper that hides the point.
- `index` stays in line 14 in part 2, where nothing uses it, so that the only difference is the key.

A label above the panel says `Part 1: key={index}` or `Part 2: key={row.id}`. `StoryCodePanel` needs no change.

**Layout of the code.** The approved outline had 18 longer lines and no `START`. Here, `START` is defined in line 1, `like` has a line of its own, and `<Row … />` stands alone. So the key is visible on a phone without scrolling the panel, by calculation: line 15 needs 26 characters up to the end of the key in part 1, and 27 in part 2. About 40 fit at 360px. The longer lines, such as 1, 5, 9 and 12, scroll sideways inside the panel. `useState` is imported from `react`; the panel leaves that out.

**What `line` means here.** Matching, marking and changing the page happen inside React, not on a line of this code. For those beats, `line` marks the code that they are about.

| Line | Beats |
|---|---|
| 3, the likes | 1, 4 |
| 5, the text in the `<li>` | 5 |
| 9, the new order | 2, 7 |
| 13, the `<ul>` whose rows move | 10, 11 |
| 15, the key | 3, 6, 8, 9 |

### Checked on 2026-12-28

Scripts and logs are in the session's scratchpad, in `r277/spec/`.

- **The code above** ran with both keys in jsdom, React 19.3.0, twice in development and twice in production (`run.cjs`). All four runs gave the same steps, and the same steps as the approved outline.
- **Version.** The lockfile has 19.3.1. The one commit between the two versions does not touch this code (Source).
- **In Chrome 159**, an earlier example with the same rows and the same move gave the same operations and the same likes.
- **Every beat** agrees with those four runs (`check.cjs`): elements, fibers, page, operations, rendered likes and marks.
- **The marks of beat 9** were seen in the run as well: when the first `Row` renders, the fibers a and b already have React's `Placement` flag, and c does not. *Why* they are marked comes from the source.

## The model

### What is simplified

- **Order of the work.** Matching, marking and calling `Row` all happen inside React's render, before the commit. They are not separate phases. For this one list, React takes each new element in turn, matches it and decides whether it moves. After all three, it calls `Row` for C, A and B. Beats 3, 4, 8 and 9 present this one step at a time. No caption calls them phases. Beat 9 says "while React matches".
- **The render of the rows** has its own beat in part 1, because it is the aha there. In part 2 it happens between beats 9 and 10. The caption of beat 10 says so.
- **Not two trees of elements.** React compares the new elements with its fibers. So on beats 1 and 6 the first column is empty and says `none yet`. The elements from the first render existed, but React does not compare with them.
- **One fiber per row.** React keeps up to two versions of each fiber. A matched fiber's second version has the same key, the same state and the same `<li>`. The drawing shows one.
- **The link to the `<li>`** goes through one more fiber: the fiber of `Row` has a child fiber for the `<li>`, and that one holds the DOM node.
- **Type and key.** React also compares the type. Here, every element is a `Row`.
- **Text.** The name and the space after it are two text nodes. Only the name changes.

### Where things are drawn

The beat model says that an entity never changes its cell. This story keeps the rule for elements and fibers and **departs from it for `<li>` rows that React moves**.

- **Elements** are new on each render. Each has its row in the new order.
- **Fibers never change place.** After part 2, React's own list of fibers has the order c, a, b. The drawing keeps a, b, c, because the fiber's identity is the point and its order is not. The page says so in one sentence.
- **The page column has five places.** At the start, the rows stand in places 1 to 3. On beat 10, A goes to place 4 and B to place 5. **C stays in place 3.** Places 1 and 2 are then empty.

Why five places: in a column with three places, all three rows would slide, and the learner would see C travel to the front. That is the opposite of beat 11. With five places, exactly the rows that React moves are the rows that move on the screen. On a real page the gap closes, and the page says so.

Precedents: in the Event Loop story, a queue entry has no fixed cell, because its place in the queue is the point. The approved hash table story (#274) lets entries change place on the beats that are about it. The rule's way to draw a move, as a copy, would be wrong here: the DOM moves the same `<li>` and makes no copy.

A test keeps the departure narrow: a row's `place` changes only if an operation of that beat moves it.

**Part 2 is a new list**, with new ids for everything (`id.li.1`, not `index.li.1`). So the views fade part 1 out and part 2 in, and nothing seems to travel back.

### Types

The shared snapshot holds stacks, heaps and queues, so it does not fit. The story has its own types in `src/features/react/utils/whichRowIsWhichStory.ts`:

```ts
export type ShotId = 'overview' | 'match' | 'page';
export type Part = 'index' | 'id';
/** How far this render is. An order of presentation, not React's phases. */
export type Stage = 'start' | 'elements' | 'matched' | 'marked' | 'rendered' | 'committed';

export interface RowElement { id: string; name: string; key: string; row: number }
export interface RowFiber { id: string; key: string; likes: number; li: string; row: number; mark?: 'move' | 'stays' }
/** `place` is 0 to 4. The order of the places is the order on the page. */
export interface PageRow { id: string; name: string; likes: number; place: number }
export type DomOperation =
  | { kind: 'text'; li: string; from: string; to: string }
  | { kind: 'move'; li: string; to: 'end' };

export interface StoryBeat {
  id: string;
  title: string;
  caption: string;
  line: number;
  shot: ShotId;
  focus: string[];
  part: Part;
  phase: Stage;
  elements: RowElement[];
  fibers: RowFiber[];
  page: PageRow[];
  operations: DomOperation[];
}
```

Ids are `<part>.element.C`, `<part>.fiber.c` (or `.0`) and `<part>.li.1`. `focus` holds such an id, or an id and a field such as `index.fiber.2.likes`.

## Shots

| Shot | Must keep in frame | Used on |
|---|---|---|
| overview | all three layers, all five places on the page, all links | 2, 4, 7, 11 |
| match | the three elements, the three fibers and the links between them | 3, 8, 9 |
| page | the three fibers, all five places on the page and the links between them | 1, 5, 6, 10 |

The 2D view always shows the whole drawing. There, `focus` sets the emphasis.

## Beats

The ids in "Focus" are shown without their part.

| # | id | Line | Shot | Focus | Title | Caption (≤ 60 words) |
|---|---|---|---|---|---|---|
| 1 | one-like | 3 | page | `fiber.2.likes`, `li.3` | C has one like | The page shows three rows, and C has one like. React keeps a fiber for each row. The fiber holds the key, the likes and a link to the `<li>` on the page. The code uses `key={index}`, so the keys are 0, 1 and 2. |
| 2 | new-order | 9 | overview | `element.C`, `element.A`, `element.B` | The click gives a new order | A click on "Move last to front" makes React call `App` again. It returns three new elements: C, A, B. The key is the index, so C now has key 0. An element here has a name and a key, but no likes. The page has not changed yet. |
| 3 | same-places | 15 | match | `element.C.key`, `fiber.0.key` | React matches by key | React looks for a fiber for each new element. It compares keys, not names. Key 0 was on row A. Now it is on the element for C, so C gets the fiber that A had. Each key finds a fiber in the same place, so the links run straight across. |
| 4 | like-on-b | 3 | overview | `fiber.0.likes`, `fiber.2.likes` | The like now belongs to B | React calls `Row` for each element, and `useState` returns the likes from its fiber. So C gets 0 likes, and B gets 1. The like did not follow C. It stayed with key 2, and key 2 now belongs to B. The page has not changed yet. |
| 5 | three-texts | 5 | page | `li.1.name`, `li.2.name`, `li.3.name` | Three new texts, no row moves | Now React changes the page. It writes a new name into each `<li>`: C, A, B. The numbers stay as they are, and no `<li>` moves. The names are in the right order, but the like is on the wrong row. |
| 6 | start-again | 15 | page | `fiber.a.key`, `fiber.b.key`, `fiber.c.key` | Start again, with an id | The list starts again, and C has one like. One thing in the code is different: `key={row.id}`. The id belongs to the item, not to its place in the list. So the keys are now a, b and c. |
| 7 | keys-follow | 9 | overview | `element.C.key`, `element.A.key`, `element.B.key` | The same click, but keys follow | The same click gives the same new order: C, A, B. But this time each key came along with its item. C still has key c, A has key a, and B has key b. The page has not changed yet. |
| 8 | own-fiber | 15 | match | `element.C.key`, `fiber.c.key`, `fiber.c.likes` | C finds its own fiber | React matches by key again. C is now first, but key c belongs to the third fiber, the one with 1 like. So the links cross. Each element finds the fiber of its own row, wherever that fiber is. A, B and C will all keep their own likes. |
| 9 | mark-moves | 15 | match | `fiber.a.mark`, `fiber.b.mark`, `fiber.c.mark` | Which rows must move? | While React matches, it also marks the rows that must move. It goes through the new order, starting with C. C can stay. A and B were before C in the old list, and now they belong after it. So React marks A and B. |
| 10 | two-moves | 13 | page | `li.1`, `li.2` | A and B move to the end | React has called `Row` for each element, and C got 1 like. Now React changes the page. It moves A to the end, and then B. No text changes. The page shows C with 1 like, then A and B with 0. |
| 11 | c-never-moved | 13 | overview | `element.C`, `fiber.c`, `li.3` | C itself never moved | The click put C first, but React did not touch the `<li>` of C. It moved the other two. Moving only C would also work: one move, not two. React does not look for the fewest moves. But the like is still on C. |

11 beats. Part 1 is beats 1 to 5, part 2 is beats 6 to 11.

### Full snapshots

`li1` is the `<li>` that shows A at the start, `li2` B and `li3` C. In the run, `li1` to `li3` are the same three DOM nodes from start to end in each part.

| # | Phase | New elements (name, key) | Fibers (key, likes, `<li>`) | Matches (element → fiber) | Also on the fiber | Page (`<li>`, name, likes), first row first | Changes to the page |
|---|---|---|---|---|---|---|---|
| 1 | start | none | 0: 0, li1; 1: 0, li2; 2: 1, li3 | none |  | li1 A 0, li2 B 0, li3 C 1 | none |
| 2 | elements | C 0, A 1, B 2 | 0: 0, li1; 1: 0, li2; 2: 1, li3 | none |  | li1 A 0, li2 B 0, li3 C 1 | none |
| 3 | matched | C 0, A 1, B 2 | 0: 0, li1; 1: 0, li2; 2: 1, li3 | C → 0, A → 1, B → 2 |  | li1 A 0, li2 B 0, li3 C 1 | none |
| 4 | rendered | C 0, A 1, B 2 | 0: 0, li1; 1: 0, li2; 2: 1, li3 | C → 0, A → 1, B → 2 | 0 renders C, 1 renders A, 2 renders B | li1 A 0, li2 B 0, li3 C 1 | none |
| 5 | committed | C 0, A 1, B 2 | 0: 0, li1; 1: 0, li2; 2: 1, li3 | C → 0, A → 1, B → 2 | 0 renders C, 1 renders A, 2 renders B | li1 C 0, li2 A 0, li3 B 1 | 1. text A becomes C; 2. text B becomes A; 3. text C becomes B |
| 6 | start | none | a: 0, li1; b: 0, li2; c: 1, li3 | none |  | li1 A 0, li2 B 0, li3 C 1 | none |
| 7 | elements | C c, A a, B b | a: 0, li1; b: 0, li2; c: 1, li3 | none |  | li1 A 0, li2 B 0, li3 C 1 | none |
| 8 | matched | C c, A a, B b | a: 0, li1; b: 0, li2; c: 1, li3 | C → c, A → a, B → b |  | li1 A 0, li2 B 0, li3 C 1 | none |
| 9 | marked | C c, A a, B b | a: 0, li1; b: 0, li2; c: 1, li3 | C → c, A → a, B → b | a move, b move, c stays | li1 A 0, li2 B 0, li3 C 1 | none |
| 10 | committed | C c, A a, B b | a: 0, li1; b: 0, li2; c: 1, li3 | C → c, A → a, B → b | a renders A, b renders B, c renders C | li3 C 1, li1 A 0, li2 B 0 | 1. move `<li>` A to the end; 2. move `<li>` B to the end |
| 11 | committed | C c, A a, B b | a: 0, li1; b: 0, li2; c: 1, li3 | C → c, A → a, B → b | a renders A, b renders B, c renders C | li3 C 1, li1 A 0, li2 B 0 | 1. move `<li>` A to the end; 2. move `<li>` B to the end |

- "0: 0, li1" means key 0, 0 likes, linked to `li1`.
- "Moves to the end" is `appendChild` in the run, and a new text is a write to `nodeValue`.
- **Between the two moves** of beat 10, the page is B 0, C 1, A 0. The views animate the two moves one after the other. The texts of beat 5 also change one after the other.

## Aha beats

| Beat | Naive model it breaks | Helper that proves it |
|---|---|---|
| **#4 `like-on-b`**, seen on the page on #5 | "The like belongs to the row I liked, so it goes where C goes" | `likesFor(beat, 'C')` is 0 and `likesFor(beat, 'B')` is 1, although `fibers` is the same as on beat 1 |
| **#8 `own-fiber`** | "Moving a row moves its state to a new place" | `matchOf(beat, 'C')` is the fiber `c`, with 1 like. It is third in the old list, and the element is first in the new one |
| **#11 `c-never-moved`** | "The row I moved is the row React moves" and "React finds the fewest moves" | `movedRows(beat)` is A and B. `fewestMoves(['A','B','C'], ['C','A','B'])` is 1 |

Helpers, all pure:

- `codeFor(beat)`: the code of the beat's part.
- `matchOf(beat, name)`: the fiber with the element's key.
- `likesFor(beat, name)`: the likes of that fiber.
- `marksFor(oldKeys, newKeys)`: React's rule. A matched row moves if its old index is lower than the highest old index of the rows that stayed before it.
- `applyOperations(page, operations)`, `pageOrder(beat)`, `movedRows(beat)`, `isFocused(beat, key)`.
- `fewestMoves(from, to)`: rows minus the longest run of rows that are already in the right order.

## What the beat model's tests must prove

Besides the usual checks (11 beats, unique ids, valid lines, existing focus keys, titles of at most 8 words and captions of at most 60):

1. One test per aha beat, as in the table above.
2. **The code differs in one line.** `codeFor` gives 20 lines in both parts, and only line 15 differs.
3. **Keys come from the code's rule**: the index in part 1, the lower-case name in part 2.
4. **State stays with the key.** Within a part, every fiber keeps its key, likes, `<li>` and row on all beats.
5. **The page before the commit** is the same on every beat of a part.
6. **The operations are true.** `applyOperations` on the page before gives the page after. Its names in order are C, A, B in both parts. Each row on the page shows the likes of the fiber that links to it.
7. **Marks.** `marksFor` gives the marks of beat 9, and no mark in part 1. The marked rows are the rows that beat 10 moves.
8. **Places.** Two rows never share a place. A row's place changes only if an operation moves it. C has the same place on beats 6 to 11.
9. **The run.** The story's code runs with React in jsdom, for both keys. The likes and the order on the page equal beats 5 and 10.

## The 2D view on desktop and on a phone

A new view, `WhichRowIsWhich2D.tsx`, with its positions in `whichRowIsWhichGeometry.ts`. Both layouts are the same picture: three columns, with the new elements on the left, the fibers in the middle and the page on the right. Rows run from top to bottom, as they do on the page.

| Units | Desktop | Phone |
|---|---|---|
| `viewBox` | 590 × 374 | 410 × 374 |
| Elements: x, width × height | 6, 140 × 42 | 4, 98 × 42 |
| Fibers: x, width × height | 222, 140 × 58 | 150, 106 × 58 |
| Page column: x, width | 438, 146 | 302, 104 |
| One `<li>`, width × height | 136 × 34 | 94 × 34 |
| Space for links between columns | 76 | 46 |
| Height of one place, five places | 66 | 66 |

- **Text** is 12 units, nothing smaller, in the code font.
- **Headings**: `new elements`, `fibers`, `page: <ul>`.
- **An element** has two lines: `key 0` and `name C`.
- **A fiber** has `key 0` and `likes 0`. Its third line is empty, or shows `move` or `stays` on beat 9, or `renders C` once the rows have rendered. The third line is derived or belongs to one render. It is not state.
- **An `<li>`** shows the name on the left and the like button with its number on the right, as in the code.
- **Links** from element to fiber appear on the beat with the match. Links from fiber to `<li>` are always there. The two kinds have different line styles, not only colours. Links cross at most four times, twice on each side, on beats 10 and 11. The crossing is the point there.
- **Empty places** on the page column have a faint dashed outline and no text.
- **Operations** stand at the bottom left, under the elements and the fibers, where the first two columns are free: `changes to the page`, then `none yet` or a numbered list, for example `1. text A becomes C` or `1. move <li> A to the end`.

**Checked by calculation** (`layout2d.log`), 11 drawings per layout: no box or text overlaps another, every text fits its box, nothing leaves the drawing, and no link runs over a box or a text. The fullest text is `renders C`, with 69% of the space on a phone. Rows on their way to a new place were not checked. They must be drawn on top.

**Label size**, with the formulas in `storyLayout.ts`, `inset: 2`, and no fixed height for the viewer box. These sizes are **computed, not rendered**:

| Page width | Layout | 12-unit label | Drawing |
|---|---|---|---|
| 360 | phone | 10.0px | 342 × 312px |
| 375 | phone | 10.4px | 357 × 326px |
| 390 | phone | 10.9px | 372 × 339px |
| 640 | desktop | 10.0px | 492 × 312px |
| 768 | desktop | 12.6px | 620 × 393px |
| 1023 | desktop | 17.8px | 875 × 555px |
| 1024 | desktop | 12.3px | 604 × 383px |
| 1280 | desktop | 17.5px | 860 × 545px |
| 1440 | desktop | 20.7px | 1020 × 647px |
| 1536 | desktop | 13.9px | 684 × 433px |
| 1920 | desktop | 13.9px | 684 × 433px |

`storyLayout.ts` has no formula for 640 to 1023px. There, the page has no sidebar and takes 146px from the width: `sm:px-6` in `App.tsx`, `sm:p-6` in `ReactPage.tsx`, and the story's own padding and border.

**The story needs the full page width.** In the page's main column, two thirds wide from 1024px up, labels would be about 7.6px at 1024.

Requirements:

1. 12-unit labels are at least 10px at every width in the table.
2. The `viewBox` is the same on all 11 beats.
3. On a phone, the whole drawing shows without scrolling inside it, and the page does not scroll sideways. Below `sm`: `usePhoneScreen` and `STORY_PHONE_BLEED`.
4. Motion follows `useReducedMotion`. Without motion, the rows change place at once.
5. The drawing has `role="img"` and a label with the part, the matches, the likes, the order on the page and the operations. Text keeps a contrast of at least 4.5:1, also outside the focus.

**Not measured:** text widths in a browser, and whether the drawing and its caption fit on one phone screen.

## The 3D view

Built after the 2D view, as `WhichRowIsWhich3D.tsx` with its positions in a three-free layout file. It renders the same `StoryBeat`.

**Why depth carries meaning.** Depth is the layer. The new elements stand in front, the fibers behind them, and the page at the back. A link crosses from one kind of thing to another: from a description to React's memory, and from there to the page. The 2D view shows the same facts in three columns, so 3D is an option and not needed to understand the story.

**Layers**, in world units (x to the right, y up, z to the viewer). Rows run from top to bottom, 1.6 apart. The top row is at y = 6.4, the fifth at y = 0.

| Layer | x | z | Block (width × height × depth) |
|---|---|---|---|
| `ELEMENTS` | -2.3 | 2 | 1.5 × 0.9 × 0.24 |
| `FIBERS` | 0 | 0 | 1.7 × 1.3 × 0.24 |
| `PAGE` | 2.3 | -2 | 1.4 × 0.7 × 0.24 |

**Camera.** The isometric preset uses the direction `[6, 3.5, 11]`, through the `directions` prop of `StoryCamera`. It looks from the right and only a little from above, so the three layers stand side by side. The kit's default top preset looks straight down and would put all rows of a layer on top of each other. So the story also overrides it with `[4, 9, 9]`. The front preset stays as it is.

**What each shot does:**

| Beats | Shot | What the learner sees |
|---|---|---|
| 1, 6 | page | Three fibers and three rows, one link each. The front layer is empty |
| 2, 7 | overview | Three elements enter in front, without links |
| 3 | match | Three straight links |
| 4 | overview | `renders C` on the fiber with 0 likes, `renders B` on the one with 1. The page at the back has not changed |
| 5 | page | Three names change. No block moves |
| 8, 9 | match | The links cross. On beat 9, `move`, `move` and `stays` |
| 10 | page | A and then B leave their places and go to the end. Their links follow |
| 11 | overview | One path in focus: element C, fiber c, the `<li>` that stayed |

**Labels**, 11px, on the kit's `Label`: the same words as in 2D, and `C [1]` for a row on the page. `RegionLabel` names the layers. A shot that leaves out a layer also leaves out its labels.

**The list of operations** is a DOM box at the bottom left of the viewer, above the kit's hint. It shows on beats 5, 10 and 11.

**Checked by calculation** (`layout3d.log`), with the site's own `frameShot`: all 11 beats, in viewers of 342, 357 and 372 × 420 (a phone), and 492, 604, 684, 860 and 1020 × 500. In the isometric and the front preset, no label covers another label, the list or the toolbar's 44px, no label leaves the frame, and no link runs behind the label of another block. The changed top preset has four overlaps in the narrowest viewer, 342px, on beats 4 and 11. The 3D standard checks labels on the isometric preset only. **Not checked:** the solids themselves, how it looks, real text widths, and blocks on their way.

**From the shared kit** (`src/shared/viz3d`): `StoryCamera`, `LabelFramer`, `frameShot`, `boundsOf`, `Label`, `RegionLabel`, `useLabelHost` and `damp`. From `commitgraph/`: `Arrow`, which swings when its target changes, `FocusPad` and `GraphCanvas`. `CommitBlock` is about Git, so the blocks are small and new.

**Loading**: `React.lazy`, only when the learner chooses 3D. three.js never reaches the entry bundle, and `manualChunks` gets no rule for it. The section uses `useViewChoice`, `ViewToggle`, `Viewer3DToolbar`, `View3DBoundary` and `useStoryViewer`, as the Event Loop story does. While 3D loads or if it fails, the 2D view shows. Without WebGL the 3D button is disabled. With reduced motion, camera and blocks change without animation. Switching keeps the beat.

## What changes on the page

**`S/Reconciliation.tsx`:**

- The card "Fiber Reconciliation in Action" (lines 147 to 159) and the import in line 4 go.
- **The story stands below the hero, across the full width.** The page uses `SectionLayout` with a sidebar (lines 249 to 254), so it needs the optional full-width prop that #273 introduces. If this story is built first, its pull request adds the prop as #273 describes it.
- The story's intro: "Each column is one layer: the new elements, React's fibers, and the rows on the page. Fibers keep their place in the drawing. A row on the page keeps its place unless React moves it, so you can see which rows move. A real page closes the gap."
- Below the story, the takeaway, then this text:
  - "Without a `key`, React uses the index. So `key={index}` only hides the warning."
  - "An index is fine for a list that never changes its order and only gains or loses rows at the end."
  - "React matches elements and calls your components in the same render. The story shows this step by step. The page changes only afterwards, in the commit."
  - "The moves were recorded with React 19.3. Another version may choose other moves. Which row keeps its state does not depend on that."

**Deleted:** `V/ReconciliationVisualization.tsx` (348 lines). Only `Reconciliation.tsx` imports it.

**Not changed:** `VirtualDOMDiffing`, `Sidebar.tsx`, `moduleNavigation.ts` and the section label. No Playground example, because the Playground runs no React.

**Tests:** the section test holds the label sizes above, the phone `viewBox` below `sm`, the code of each part, that switching to a mocked 3D view keeps the beat, and that 2D shows without WebGL. `StoriesOnPhones.test.tsx` covers the JavaScript stories, so this story gets its own phone test of the same kind.

## Checked: does anything else become wrong or break?

- **Tests.** The React module has no tests today. No test in `src` names the old tool.
- **Exports.** `src/features/react/index.ts` exports the section, not the tool. Nothing else imports the tool.
- **Quiz references.** The label `Reconciliation` stays, so all references stay valid. No question describes the old tool. q06, q19, q23 and q26 agree with the story. The bank goes from 31 to 33 questions, and no test or page counts them.
- **Other text about Fiber** on the Reconciliation page stays. It does not refer to the picture that goes.
- **Home.** `src/pages/Home.tsx` says "103+" visualizations in line 247 and "96+" in lines 319, 343 and 376. One tool goes and one story comes, so the story changes neither. That the two numbers differ is an older problem.
- **3D standard.** The story's row goes into the table "Shipped 3D views" when 3D ships.

## Deliberately left out

- Inserting and deleting rows. They follow the same rule, and q32 asks about deleting.
- Inputs. React also touches attributes of every `<input>` it renders again, so the list of operations would no longer be exact.
- Keys that change on every render, and elements whose type changes.
- Speed. Nothing was measured. Index keys do not always lead to more operations: reversing three rows takes two in both cases.
- Strict Mode, effects, transitions and pausing a render.
- `moveBefore`, a newer DOM method. React 19.3 has it switched off.

## Claim sources

**Run (spec)** is the run of the code above. **Run** is the research for this ticket. **Doc** is React's documentation. **Source** is React [v19.3.1](https://github.com/facebook/react/tree/v19.3.1). **Inferred** is a conclusion from these. **Report** is the research report named at the top.

| Beat | Claim | Source |
|---|---|---|
| 1 | A fiber for each row, with key, likes and a link to the `<li>` | Run (spec). Source: `ReactFiber.js`, lines 323 to 390 |
| 1, 6 | Keys 0, 1, 2 and a, b, c | Run (spec) |
| 2, 7 | `App` is called again, and the page has not changed yet | Run (spec) |
| 2 | An element has no state | Run: an element is a plain object with type, key and props |
| 3, 8 | New elements are compared with fibers | Source: `ReactFiberBeginWork.js`, lines 363 to 368 |
| 3, 8 | Keys decide the match, not names | Run (spec). Doc: [Rendering Lists](https://react.dev/learn/rendering-lists), "the `key` lets React identify the item throughout its lifetime". Report 6.2 |
| 4 | C gets 0 likes and B gets 1, before the page changes | Run (spec) |
| 4 | State follows the key | Run (spec). Doc: [Reconciliation](https://legacy.reactjs.org/docs/reconciliation.html), "Component instances are updated and reused based on their key" |
| 5 | Three texts, in this order, and no move | Run (spec) |
| 6 | An id belongs to the item | Doc: Rendering Lists, "use a stable ID based on the data" |
| 9 | A and B are marked, C is not, during the match | Run (spec): the flags are there before the first `Row` renders |
| 9 | The reason: C can stay, and A and B were before it | Source: `placeChild` in `ReactChildFiber.js`, lines 511 to 541 |
| 10 | The rows render before the page changes. C gets 1 like | Run (spec) |
| 10 | A moves to the end, then B. No text changes | Run (spec), two calls of `appendChild` |
| 11 | The `<li>` of C is not touched | Run (spec) |
| 11 | One move would do | Run: `insertBefore` of C before A, by hand, gives C, A, B |
| 11 | React does not look for the fewest moves | Run: 2 moves instead of 1, and 3 instead of 1 with four rows. Source: a comment in `ReactChildFiber.js`, line 1192, says that it "doesn't handle reversal as well as two ended search". Doc: Reconciliation, on the cost of the general solution |
| Page | No key means index | Doc: Rendering Lists, "that's what React will use if you don't specify a `key` at all". Run |
| Page | When an index is fine | Doc: Reconciliation, "This can work well if the items are never reordered". That inserting and deleting also matter: Doc, Rendering Lists, "if an item is inserted, deleted, or if the array gets reordered". That rows at the end do no harm: Run, for adding one; inferred for deleting one |
| Page | Another version may choose other moves | Inferred |

React's own page [Render and Commit](https://react.dev/learn/render-and-commit) says "minimal necessary operations". The run shows that this is not literally true for moves. No text of the story uses the word.

## Quiz

Two questions for `quiz-banks/react.quiz.json`. The bank has 31 questions and ends at `react-q31`. Both are single-choice and reference `Reconciliation`, an exact label in `moduleNavigation.ts`. Both cases were run in jsdom and in Chrome with the same result.

**react-q32** (`advanced`)

- Scenario: "A list renders its rows with `key={index}`. Each row keeps its number of likes in its own state. The rows are Ada, Ben and Cleo. Ada has 1 like, the others have 0. Then Ada is deleted from the data."
- Prompt: "What does the list show now?"
- Options:
  1. "Ben with 0 likes and Cleo with 0 likes"
  2. "Ben with 0 likes and Cleo with 1 like"
  3. **"Ben with 1 like and Cleo with 0 likes"** (correct, index 2)
  4. "Ada with 1 like, because React cannot delete a row that has an index as its key"
- Explanation: "Ben is now first, so his key changes from 1 to 0. Key 0 was Ada's, and its state still has 1 like. React keeps that state and shows Ben's name with it. Key 2 is no longer in the list, so React removes the last row and its state. With an id as the key, Ada's row and her like would go."
- Tags: `keys`, `lists`, `state-preservation`, `reconciliation`

**react-q33** (`expert`)

- Scenario: "A list has four rows with stable ids as keys, in the order A, B, C, D. The new order is D, A, B, C. In React 19, you watch which `<li>` elements React moves on the page."
- Prompt: "What do you see?"
- Options:
  1. "React moves only D, because it always finds the fewest moves"
  2. **"React moves A, B and C, and does not touch D"** (correct, index 1)
  3. "React moves nothing and writes new text into all four rows"
  4. "React removes all four rows and creates them again"
- Explanation: "React goes through the new order. D comes first and can stay where it is. A, B and C were before D and now belong after it, so React moves each of them. Moving only D would also work, but React does not look for the fewest moves. Every row keeps its state, because the ids still match."
- Tags: `keys`, `lists`, `dom`, `reconciliation`

## UNSOURCED

- Until the corrections pull request adds the proposed text, all beats except the basic match by key are outside the report. They rest on the runs and the sources above.
- A run on React 19.3.1 itself. Only 19.3.0 was run, and the source was compared.
- Firefox and Safari were not run. Speed was not measured.
- How common the wrong ideas under "Aha beats" are. They are not measured.

## Open questions

1. **May rows on the page change place, with a gap at the top?** This departs from the beat model's rule. *Recommendation: yes.* Five places let C stay still while A and B move, and that is what React does. The intro says that a real page closes the gap.
2. **May the code panel change one line between the parts?** The beat model expects one snippet. *Recommendation: yes.* Both versions are real code with 20 lines, and only the key in line 15 differs.
3. **Should the corrections pull request include the three lines found while checking?** *Recommendation: yes.* They make the same claim as the others, and decision 8 asks for all mistakes.
