# Which Parts Render Again?

- Module / section: react › React Compiler (a new section)
- Story id: `which-parts-render-again`
- Question: After a click, which components does React call again, and what does the React Compiler change about that?
- Sources: `docs/RESEARCH/React.js Deep Dive and Ecosystem.md` says nothing about memoization or the React Compiler. The new part 7.4 closes that gap, see "Prerequisites". A recorded run of the story's code, React's documentation and React's source supply the facts, see "Claim sources". Quiz: supports `react-q01`, `react-q17` and `react-q28`; two new questions, `react-q34` and `react-q35`.
- Status: approved by the owner on 2026-12-30
- Ticket: #392

## Decided by the owner

Confirmed on 2026-12-30.

1. **A new section, "React Compiler"**, between Hooks and DOM Fundamentals. One line in the story says that rendering does not mean the page changes.
2. **The example**: `Counter` with a click count, and `Tips`, a child without props.
3. **Memoized by hand only in the page's text**, below the story: `memo` on the child, the arrow function mistake `onReset={() => handleReset()}`, and the measured renders of the child.
4. **The story draws, by name, the four things that `Counter` remembers** with the compiler: the click function, the button element, the `<Tips />` element and the div element. A click replaces the first, second and fourth. The `<Tips />` element is kept. The code panel keeps the source, the same in both runs. There is no compiled code and no slot number anywhere on the page.
5. **Five limits in the page's text**, below the story, and how to notice a skipped component.
6. **2D only.**
7. **A small corrections pull request comes first**, with five corrections, and a sixth that was approved with this spec. The sentence on the Hooks page about the compiler, and its link, come with the section.
8. **Tests do not run the compiler.** They check the beats against the recorded run. The experiment's code goes into the research report. The page names the versions measured.
9. **Two quiz questions**, q34 and q35.

**The takeaway**, shown under the story: "When a component renders again, its children do too, by default. With the React Compiler, a component remembers its elements. If it returns the same element as last time, React can skip that child."

## Prerequisites

The corrections pull request (decision 7) is merged before the section is built. Every line was checked in this branch, at 6a205e7. `S/` is `src/features/react/components/sections/`.

| # | Where | Current text | New text |
|---|---|---|---|
| 1 | `S/Hooks.tsx`, 116-117 | "Returns a memoized callback function. Prevents unnecessary re-renders of child components." | "Returns the same function until a dependency changes. This can save a re-render of a child, but only if the child is wrapped in memo. It also helps when another hook depends on the function." |
| 2 | `S/StateProps.tsx`, 58-59 | "When state changes, React automatically triggers a re-render of the component and its children, ensuring the UI stays synchronized with the data." | "When state changes, React renders the component again and, by default, its children too. This keeps the UI synchronized with the data." |
| 3 | `S/Components.tsx`, 141 | "Component re-renders due to props or state changes." | "Component re-renders when its state changes. By default, it also re-renders when its parent does, even if its props are the same." The rest of the paragraph stays |
| 3b | `src/features/react/components/visualizations/2d/ComponentLifecycle.tsx`, 36 | "Component is re-rendering due to props or state changes" | "Component is re-rendering because its state changed or its parent rendered again" |
| 4a | `quiz-banks/react.quiz.json`, q01, `scenario`, line 13 | "… The calculator receives a config object literal and an inline callback as props." | The same text, and then: "The project does not use the React Compiler." |
| 4b | q01, `explanation`, line 22 | "… Stabilizing those props addresses the root cause." | The same text, and then: "The React Compiler can do this work when the app is built, but this project does not use it." |
| 5 | The research report, after line 165, before "Part IV" | nothing | The new part 7.4, below |

The answer to q01 stays right, and its id, options and references do not change.

**Text the report needs**, new:

> #### **7.4. Rendering Again, Memoization and the React Compiler**
>
> **Children render again by default.** When a component renders again, React also calls its children ([useMemo](https://react.dev/reference/react/useMemo)). A child without props is no exception: each call of the parent makes a new element with a new props object, and React compares these objects by reference ([ReactFiberBeginWork.js](https://github.com/react/react/blob/main/packages/react-reconciler/src/ReactFiberBeginWork.js)). If the parent returns the same element as last time, and the child has no change of its own, React skips the child. Rendering is not the same as changing the page: the DOM changes only where the results differ.
>
> **By hand.** `memo` lets React skip a child whose props are the same ([memo](https://react.dev/reference/react/memo)). `useCallback` keeps a function the same between renders. It saves a child's render only if the child is wrapped in `memo` ([useCallback](https://react.dev/reference/react/useCallback)). An arrow function around it, `onReset={() => handleReset()}`, is new on each render and undoes it.
>
> **The React Compiler** is a build-time tool that memoizes components and hooks. It is optional, and version 1.0 came out on 7 October 2025 ([blog](https://react.dev/blog/2025/10/07/react-compiler-1), [Introduction](https://react.dev/learn/react-compiler/introduction)). It is not the step that turns JSX into function calls (10.2). A compiled parent keeps the elements that did not change, so React can skip these children without `memo`.
>
> **Limits.** With default settings, the compiler leaves a component as it is when it finds a broken Rule of React or code that it does not support ([lint rules](https://react.dev/reference/eslint-plugin-react-hooks)). It cannot find every broken rule, and then the compiled component may behave differently ([Debugging](https://react.dev/learn/react-compiler/debugging)). `"use no memo"` switches it off for one component, as a temporary measure ([directive](https://react.dev/reference/react-compiler/directives/use-no-memo)). `useMemo` and `useCallback` stay useful for precise control, for example for a value that an effect depends on.
>
> **Measured on 30 December 2026** with React 19.3.0, babel-plugin-react-compiler 1.0.0, @babel/core 7.29.21, Node 26.12.1 and jsdom, without Strict Mode. Development and production gave the same numbers. Calls in total, after the first render and 3 clicks:
>
> | Code | `Counter` | `Tips`, without the compiler | `Tips`, with the compiler |
> |---|---|---|---|
> | The story: `Tips` without props | 4 | 4 | 1 |
> | `memo` on `Tips`, and `useCallback` | 4 | 1 | 1 |
> | The same, with `onReset={() => handleReset()}` | 4 | 4 | 1 |
> | `useCallback`, but no `memo` on `Tips` | 4 | 4 | 1 |
> | `"use no memo"` in `Counter` | 4 | 4 | 4 |
> | `"use no memo"` in `Tips` | 4 | 4 | 1 |
> | `Counter` writes a ref while it renders | 4 | 4 | 4 |
>
> On each click of the story, the button's text was the only change to the page, and the `<p>` stayed the same DOM node, in all runs. With the compiler, `Counter` returned a new click function, button element and div element, and the same `<Tips />` element.

After this text comes the code of the run: `compiler-run.mjs`, unchanged from the appendix of this spec. It holds the story and the six variants, and prints all numbers above.

## Code

```jsx
function Tips() {
  return <p>Tips</p>;
}
function Counter() {
  const [count, setCount] = useState(0);
  return (
    <div>
      <button onClick={() => setCount(count + 1)}>
        Clicks: {count}
      </button>
      <Tips />
    </div>
  );
}
```

14 lines, at most 50 characters. `useState` is imported from `react`; the panel leaves that out. Both parts show the same code. A label above the panel says which part runs: `Part 1: without the compiler` or `Part 2: with the compiler`.

**What `line` means here.** Some beats happen inside React, or in code that the compiler wrote. The learner sees neither. For those beats, `line` marks the source that they are about.

| Line | Beats | Runs, or is only about it |
|---|---|---|
| 1, `Tips` | 4 | React calls it |
| 4, `Counter` | 1, 6, 11 | React calls it on 1 and 6. On 11, it is about `Counter` |
| 8, the click function | 2, 7 | Runs |
| 9, the number in the button | 5, 10 | About it: React changes the page |
| 11, `<Tips />` | 3, 8, 9 | About it: React's check on 3 and 9, and the kept element on 8. With the compiler, a click makes no new element here |

### Checked on 2026-12-30

Scripts and logs are in the session's scratchpad, in `r392/run/spec/`. **No browser was used**, and speed was not measured.

- **The story's code** ran without and with the compiler, in development and in production, with 3 clicks each (`compiler-run.log`). An earlier script gave the same results.
- **The order**: in every run, the page still showed the old number when `Counter` and `Tips` were called.
- **The code in the page's text**, "By hand", ran in exactly the form shown there.
- **Every beat** agrees with the first render and the first click of those four runs (`check.mjs`): calls, the kept element, and the page.
- **Version.** `package.json` asks for React 19.3.1. That version was not run.

## The model

### What is simplified

- **Counter remembers more than four things.** It also keeps values such as `count`, to compare them on the next call. No text says that these four are all.
- **React remembers too.** React keeps the elements of the last render in both parts, or it could not compare. In the drawing, `remembered` means only what `Counter` itself keeps for its next call. So part 1 has no such word.
- **The check** compares the props objects of the two elements. The same element always has the same props object, and in the run a new element always had a new one. The captions say "the same element".
- **The check has two more conditions**: no state change of the child's own, and no change in a context that it reads. Beat 9 names the first. The page's text names both.
- **`Tips` is compiled as well**, and remembers its own `<p>` element. This plays no part on the click, because `Tips` is not called. Beat 11 says so.
- **Order.** `Counter` replaces the function and the button first, then keeps the `<Tips />` element, then makes the div element. Beats 7 and 8 split this one call. No caption gives these moments the name of a phase.
- **React also checks the div and the button.** The story leaves this out.

### Types

The shared snapshot holds stacks, heaps and queues, so it does not fit. The story has its own types in `src/features/react/utils/whichPartsRenderAgainStory.ts`:

```ts
export type ShotId = 'overview' | 'made' | 'calls' | 'page';
export type Part = 'plain' | 'compiled';
/** An order of presentation, not React's phases. */
export type Stage = 'first' | 'made' | 'checked' | 'called' | 'page';

export interface MadeThing {
  id: string;
  kind: 'function' | 'button' | 'tips' | 'div';
  /** The call of `Counter` that made it. */
  call: 1 | 2;
  /** `col` is the call, `row` the kind: function, button, div, tips. */
  cell: { col: 0 | 1; row: 0 | 1 | 2 | 3 };
  /** Ids of the things that this one contains. */
  uses: string[];
  /** Part 2 only. */
  memory?: 'remembered' | 'replaced';
}

export interface StoryBeat {
  id: string;
  title: string;
  caption: string;
  line: number;
  shot: ShotId;
  focus: string[];
  part: Part;
  phase: Stage;
  counter: { count: number; calls: number };
  tips: { calls: number };
  things: MadeThing[];
  /** The two `<Tips />` elements that React compares, by id. */
  check?: { last: string; now: string };
  page: { count: number };
}
```

Ids are `<part>.<kind>.<call>`, for example `plain.tips.2`. `focus` holds such an id, or one of `counter`, `tips`, `tips.calls`, `check` and `page.count`. Every thing keeps its cell. Part 2 has new ids, so the views fade part 1 out and part 2 in.

## Shots

| Shot | Must keep in frame | Used on |
|---|---|---|
| overview | everything | 1, 6, 11 |
| made | the four things of each call, and their links | 2, 3, 7, 8 |
| calls | both components, both columns of things, and the check | 4, 9 |
| page | the page and the line "Change to the page" | 5, 10 |

The story is 2D only and always shows the whole drawing, so the shot changes nothing on screen. `focus` sets the emphasis. The field stays because the beat model requires it.

## Beats

| # | id | Line | Shot | Focus | Title | Caption (≤ 60 words) |
|---|---|---|---|---|---|---|
| 1 | first-render | 4 | overview | `counter`, `tips` | The first render | React calls `Counter`, and then `Tips`. The call to `Counter` makes four things: the click function, the button element, the `<Tips />` element and the div element. An element is an object that describes a part of the page. The page now shows a button with 0 clicks, and the text Tips. |
| 2 | four-new-things | 8 | made | `plain.function.2`, `plain.button.2`, `plain.tips.2`, `plain.div.2` | A click makes four new things | A click sets `count` to 1, so React calls `Counter` again. The code in it runs again, and it makes a new click function and three new elements. The drawing keeps the four things from the first call, so that you can compare. The page has not changed yet. |
| 3 | two-tips-elements | 11 | made | `plain.tips.1`, `plain.tips.2`, `check` | The second `<Tips />` element is another object | The code `<Tips />` ran again and made a new element. It describes the same thing as the first one, but it is another object. React checks: is this the same element as last time? It is not. |
| 4 | tips-called-again | 1 | calls | `tips.calls` | React calls `Tips` again | So React calls `Tips` again. But nothing about `Tips` changed. It has no props, it does not use `count`, and it returns the same text as before. This is what React does by default: when a component renders again, its children render again too. |
| 5 | one-number | 9 | page | `page.count` | Only one number changes on the page | Now React changes the page. In the button, 0 becomes 1. The text Tips is still the same paragraph, and React did not change it. So rendering does not mean that the page changes. It means that React calls your component. |
| 6 | start-again | 4 | overview | `compiled.function.1`, `compiled.button.1`, `compiled.tips.1`, `compiled.div.1` | Start again, with the compiler | We start again with the same source code. But this time, the React Compiler changed `Counter` when the app was built. React calls `Counter` and `Tips`, and `Counter` makes the same four things. Now it also remembers them for the next call. |
| 7 | two-replaced | 8 | made | `compiled.function.2`, `compiled.button.2` | The function and the button are replaced | The same click sets `count` to 1, and React calls `Counter` again. The click function uses `count`, so `Counter` makes a new one. The button element uses `count` and the click function, so it is new too. `Counter` now remembers the new ones. |
| 8 | tips-kept | 11 | made | `compiled.tips.1`, `compiled.div.2` | `Counter` keeps the `<Tips />` element | Nothing in `<Tips />` depends on `count`, so `Counter` uses the element that it remembers. The div element contains the button element, and that one is new. So `Counter` makes a new div element and puts the same `<Tips />` element into it. |
| 9 | tips-not-called | 11 | calls | `compiled.tips.1`, `tips.calls`, `check` | React does not call `Tips` | `Counter` returns the new div element. React looks at the `<Tips />` element in it and checks again: is this the same element as last time? This time, it is. `Tips` also has no state that changed. So React does not call `Tips`. |
| 10 | same-page-change | 9 | page | `page.count` | The page changes in the same way | React changes the page: in the button, 0 becomes 1. This is the same change as without the compiler, and the text Tips is still the same paragraph. The difference is in the calls. Without the compiler, the click called two components. Now it called one. |
| 11 | parent-counts | 4 | overview | `counter`, `compiled.tips.1` | The skip comes from `Counter` | `Tips` has no props, but it had none in part 1 either. The compiler changed `Tips` too, but that code did not run on this click. React skipped `Tips` because its parent, the compiled `Counter`, returned the same element again. |

11 beats. Part 1, without the compiler, is beats 1 to 5. Part 2, with the compiler, is beats 6 to 11. The sentence for decision 1 is in beat 5.

### Full snapshots

The things stand in the order of their rows. "Calls" counts from the start of the part.

| # | Phase | `count` | Calls: `Counter`, `Tips` | Made by call 1 | Made by call 2 | The check | Number on the page |
|---|---|---|---|---|---|---|---|
| 1 | first | 0 | 1, 1 | function, button, div, Tips | none | none | 0 |
| 2 | made | 1 | 2, 1 | function, button, div, Tips | function, button, div, Tips | none | 0 |
| 3 | checked | 1 | 2, 1 | function, button, div, Tips | function, button, div, Tips | new | 0 |
| 4 | called | 1 | 2, 2 | function, button, div, Tips | function, button, div, Tips | new | 0 |
| 5 | page | 1 | 2, 2 | function, button, div, Tips | function, button, div, Tips | new | 1 |
| 6 | first | 0 | 1, 1 | function (remembered), button (remembered), div (remembered), Tips (remembered) | none | none | 0 |
| 7 | made | 1 | 2, 1 | function (replaced), button (replaced), div (remembered), Tips (remembered) | function (remembered), button (remembered) | none | 0 |
| 8 | made | 1 | 2, 1 | function (replaced), button (replaced), div (replaced), Tips (remembered) | function (remembered), button (remembered), div (remembered) | none | 0 |
| 9 | checked | 1 | 2, 1 | function (replaced), button (replaced), div (replaced), Tips (remembered) | function (remembered), button (remembered), div (remembered) | same | 0 |
| 10 | page | 1 | 2, 1 | function (replaced), button (replaced), div (replaced), Tips (remembered) | function (remembered), button (remembered), div (remembered) | same | 1 |
| 11 | page | 1 | 2, 1 | function (replaced), button (replaced), div (replaced), Tips (remembered) | function (remembered), button (remembered), div (remembered) | same | 1 |

Links, from container to content: a button element to the click function of its own call, and a div element to the button element and the `<Tips />` element. In part 2, `compiled.div.2` links to `compiled.tips.1`, in the other column. Every other link stays inside its column.

## Aha beats

| Beat | Naive model it breaks | Helper that proves it |
|---|---|---|
| **#4 `tips-called-again`** | "React calls only the components whose data changed" | `callsOfClick(beat)` is `Counter` and `Tips`. The only difference that React found is in `sameTipsElement(beat)`, which is false |
| **#5 `one-number`** | "If a component renders again, its part of the page changes" | `tips.calls` is 2, and `pageChanges(before, beat)` is only the number in the button |
| **#9 `tips-not-called`** | "The same line of code always makes a new element, so `Tips` must run" | `sameTipsElement(beat)` is true: the new div contains `compiled.tips.1`. `callsOfClick(beat)` is only `Counter` |

Beat 11 then removes two wrong reasons for the skip: that `Tips` has no props, and that `Tips` itself is compiled.

Helpers, all pure: `partLabel(beat)`, `returnedDiv(beat)`, `sameTipsElement(beat)`, `callsOfClick(beat)`, `remembered(beat)`, `pageChanges(before, after)` and `isFocused(beat, key)`. The answer to the check is derived from the two ids. It is not stored.

## What the beat model's tests must prove

Besides the usual checks (11 beats, unique ids, valid lines, existing references and focus keys, one thing per cell, titles of at most 8 words and captions of at most 60):

1. One test per aha beat, as in the table above.
2. **The recorded run.** The test file holds the run's results as data, with its date and versions: the calls of the first render and of the click, what was kept, and the change to the page, for both parts. The beats must match it. The test does not run the compiler.
3. **Part 1 keeps nothing.** Call 2 makes four things with new ids, and no thing has `memory`.
4. **Part 2 keeps one thing.** On beat 8, `remembered(beat)` holds four things, one of each kind. Only the `<Tips />` element comes from call 1.
5. **Replaced means depends on `count`.** The replaced things are the click function and everything that contains it, directly or through another thing.
6. **The page changes last.** The number is 0 until beats 5 and 10. The change is the same in both parts.
7. **No compiled code.** No title, caption or label contains `_c(`, `$[` or the word "slot".

## The 2D view on desktop and on a phone

A new view, `WhichPartsRenderAgain2D.tsx`, with its positions in `whichPartsRenderAgainGeometry.ts`. On a desktop, four columns stand side by side: the components, the things made by call 1, those made by call 2, and the page. On a phone, the components and the page stand on top, with the two columns of things below.

| Units | Desktop | Phone |
|---|---|---|
| `viewBox` | 590 × 318 | 410 × 440 |
| `Counter`: x, y, width × height | 4, 32, 122 × 58 | 4, 24, 122 × 58 |
| `Tips`: x, y, width × height | 4, 202, 122 × 58 | 138, 24, 122 × 58 |
| Things, call 1: x, width × height | 144, 136 × 42 | 24, 150 × 42 |
| Things, call 2: x, width × height | 318, 136 × 42 | 236, 150 × 42 |
| Top of the four rows: y | 32, 94, 156, 218 | 132, 194, 256, 318 |
| Page: x, y, width × height | 476, 32, 110 × 100 | 290, 24, 116 × 88 |
| Headings: baseline | 15 | 15, and 122 above the things |
| The check, question and answer: baseline | 286, on one line | 386 and 405 |
| "Change to the page": baseline | 308 | 427 |

- **Text** is 12 units, nothing smaller, in the code font. It starts 8 units inside a box, with baselines at 16, 33 and 50.
- **Headings**: `components`, `made by call 1`, `made by call 2`, `page`.
- **`Counter`** shows `count 1` and `called 2 times`. **`Tips`** shows `called 1 time`, and on its third line `called again` (beats 4 and 5) or `not called now` (beats 9 to 11).
- **Things**, from top to bottom: `click function`, `button element`, `div element`, `<Tips /> element`. In this order, all links between neighbours are short and straight. In part 2, a second line says `remembered` or `replaced`. A replaced thing also gets a dashed outline.
- **The link to the kept element**: from the bottom of the new div element straight down, then left to the `<Tips />` element of call 1. The cell that it passes is empty, because call 2 made no `<Tips />` element.
- **The page** shows the button with `Clicks: 0`, and `Tips` below it.
- **The check**: `Is <Tips /> the same element as last time?`, then `nothing to compare yet` (beats 1 and 6), `not checked yet` (beats 2, 7 and 8), `no, a new one` or `yes, the same one`.
- **The change**: `Change to the page:`, then `everything is new` (beats 1 and 6), `none yet`, or `0 becomes 1 in the button`.

**Checked by calculation** (`check.mjs`), 11 drawings per layout: no box or text overlaps another, every text fits its box, nothing leaves the drawing, no link crosses another link, and no link runs over a box or a text. The fullest text is `<Tips /> element`, with 96% of the space in its box on a desktop.

**Label size**, with the formulas in `storyLayout.ts`, `inset: 2`, and no fixed height for the viewer box. These sizes are **computed, not rendered**:

| Page width | Layout | 12-unit label | Drawing |
|---|---|---|---|
| 360 | phone | 10.0px | 342 × 367px |
| 375 | phone | 10.4px | 357 × 383px |
| 390 | phone | 10.8px | 372 × 399px |
| 640 | desktop | 10.0px | 492 × 265px |
| 768 | desktop | 12.6px | 620 × 334px |
| 1023 | desktop | 17.8px | 875 × 472px |
| 1024 | desktop | 12.2px | 604 × 326px |
| 1280 | desktop | 17.4px | 860 × 464px |
| 1440 | desktop | 20.7px | 1020 × 550px |
| 1536 | desktop | 13.9px | 684 × 369px |
| 1920 | desktop | 13.9px | 684 × 369px |

`storyLayout.ts` has no formula for 640 to 1023px. There, 146px of the page's width go to margins and borders, as in the spec of "Which Row Is Which?".

Requirements:

1. 12-unit labels are at least 10px at every width in the table, and the `viewBox` is the same on all 11 beats.
2. Motion follows `useReducedMotion`. Things fade in and stay in their cells.
3. The drawing has `role="img"` and a label with the part, the calls, what `Counter` remembers, the check and the change to the page.
4. Text keeps a contrast of at least 4.5:1, also on replaced things. `remembered` and `replaced` differ by word and outline, not only by colour.

**Not measured:** text widths in a browser, and whether the drawing and its caption fit on one phone screen.

## What changes on the page and in navigation

| File | Change |
|---|---|
| `S/ReactCompiler.tsx` | New: the page below, with `SectionLayout`, the story in `fullWidth`, and no sidebar |
| `S/WhichPartsRenderAgainStory.tsx` | New: the story in `StoryShell`, with `codeLabel` |
| `src/features/react/ReactPage.tsx` | `'React Compiler': ReactCompiler` in `sectionComponents`, and the import |
| `src/features/react/index.ts` | Exports the section, like the others |
| `src/components/Sidebar.tsx`, after line 261 | `{ label: 'React Compiler', path: '/react?section=React%20Compiler' }` |
| `src/shared/constants/moduleNavigation.ts`, after line 297 | The same entry |
| `S/Hooks.tsx`, below the cards of "Additional Built-in Hooks" (after line 133) | The sentence and the link below |
| `quiz-banks/react.quiz.json` | q34 and q35. They come with the section, because their reference needs the label |

**On the Hooks page:** "For new code, React's documentation recommends the React Compiler for this kind of work. It does most of what `useMemo` and `useCallback` do, when your app is built. See [React Compiler](/react?section=React%20Compiler)."

### The text of the page

**Hero.** "React Compiler", and below it: "A build-time tool that remembers values and elements, so that you write less `memo`, `useMemo` and `useCallback`"

**The story's title and intro.** "Which Parts Render Again?" "One click, two runs of the same code: first without the React Compiler, then with it. The drawing shows the four things that `Counter` makes on each call, and the page."

**Under the story**: the takeaway, then:

- "To render a component means that React calls it. The page changes only where the result is different."
- "React also calls a child when the child's own state changes, or a context that it reads. The compiler does not stop that."
- "Recorded on 30 December 2026 with React 19.3.0 and React Compiler 1.0.0, in a simulated browser (jsdom). We counted calls. We did not measure speed. Another version of the compiler may remember other things."
- "In development, Strict Mode calls each component twice. The story counts without it."

**Card 1: "What is the React Compiler?"**

"The React Compiler changes your components and hooks when your app is built. Your source code stays the same. The changed code remembers values, functions and elements between renders. Each component remembers its own things and shares them with no other component."

"It is optional. It has been stable since version 1.0, which came out in October 2025."

"It is not the compiler that you may know from JSX. The concept map in the Introduction calls Babel a 'JavaScript compiler': that step turns JSX into function calls. The React Compiler does a different job in the same build."

**Card 2: "The same work by hand"**

"Without the compiler, you can wrap a child in `memo`. React then skips the child if its props are the same as last time. For `Tips` in the story, `memo` alone is enough. If the child gets a function, the function must stay the same too:"

```jsx
const Tips = memo(function Tips({ onReset }) {
  return <button onClick={onReset}>Reset</button>;
});
function Counter() {
  const [count, setCount] = useState(0);
  const handleReset = useCallback(() => setCount(0), []);
  return (
    <div>
      <button onClick={() => setCount(count + 1)}>
        Clicks: {count}
      </button>
      <Tips onReset={handleReset} />
    </div>
  );
}
```

"This is easy to get wrong. `onReset={() => handleReset()}` looks the same, but it makes a new function on each render. Then `memo` finds a changed prop, and React calls `Tips` again. And without `memo` on the child, `useCallback` saves no render at all."

"How often React called `Tips`, in the first render and 3 clicks together:"

| Code | Without the compiler | With the compiler |
|---|---|---|
| `memo` and `useCallback` | 1 | 1 |
| The same, with `onReset={() => handleReset()}` | 4 | 1 |
| `useCallback`, but no `memo` | 4 | 1 |

**Card 3: "What the compiler does not do"**

- "**It skips some components.** If the compiler finds code that breaks a Rule of React, or code that it does not support, it leaves that component as it is, and the build goes on. For example, we changed a ref while `Counter` rendered. Then React called `Tips` on every click again."
- "**You can switch it off.** Put `"use no memo"` on the first line of a component. This is meant for a short time, for example to look for a bug."
- "**The parent counts.** With `"use no memo"` in `Counter`, React calls `Tips` on every click. With `"use no memo"` in `Tips`, it still does not call `Tips`, because `Counter` returns the same element."
- "**It cannot see every broken rule.** Such a component is compiled anyway, and may then behave differently. So follow the Rules of React, and test."
- "**`useMemo` and `useCallback` still help** when you need control, for example for a value that an effect depends on. In existing code, leave them in, or test carefully before you remove them."

**Card 4: "How do I notice a skipped component?"**

"Use the lint rules in `eslint-plugin-react-hooks`, version 7 or later. They report code that breaks a Rule of React, and they work even before you install the compiler. Not every report means that the compiler skipped the component."

**Links:** React's [Introduction](https://react.dev/learn/react-compiler/introduction) to the compiler, and the Hooks section.

## Checked: does anything else become wrong or break?

- **Tests that list sections.** None names the React sections. `moduleNavigation.test.ts` and `Sidebar.test.tsx` check only the Quiz item. No test renders `ReactPage.tsx`. An unknown label silently shows the Introduction, so the new section test opens `/react?section=React%20Compiler` and expects this page's heading.
- **New tests**: the section test, a story test with the label sizes above and the phone's `viewBox`, and a geometry test.
- **Quiz.** The last id is `react-q33`, so q34 is free. The bank goes from 33 to 35 questions, and no test or page counts them. q11, q15, q17 and q28 stay right. q17 and q28 are about memoization by hand and about finding a cause.
- **Checked, and no change needed**: `HooksVisualization.tsx`, 119-133, on `useCallback`, and "Automatic optimization" in `VirtualDOM.tsx`, 202, and `Introduction.tsx`, 96. The second is vague, but it does not name the compiler. The numbers of visualizations on Home stay.
- **`ReactConceptMapVisualization.tsx`, 93**, "JavaScript compiler", and the report's 10.2 stay. Card 1 tells the two apart.
- **The research report, 157**, says that a state change renders "the component". Part 7.4 adds the children.

## Deliberately left out

- The compiled code, its slots and its options, and how to install the compiler.
- React DevTools, because its badge was not checked. Speed, because it was not measured.
- `useMemo` for expensive calculations, and children passed in as `children`.
- A click function with `setCount((c) => c + 1)`. The compiler makes it only once, but that is a second idea.
- Building this site with the compiler. The site's own `eslint-plugin-react-hooks` is 5.2.0 and has no compiler rules, so no text says that the site uses them.
- 3D, and a Playground example: the Playground runs no React.

## Claim sources

**Run** is the recorded run above. **Doc** is React's documentation, as checked for this ticket on 30 December 2026. **Source** is React's or the compiler's source. **Inferred** is a conclusion from these.

| Beat | Claim | Source |
|---|---|---|
| 1, 6 | React calls `Counter`, then `Tips`, once each. `Counter` makes the same four things in both parts | Run |
| 1 | An element is an object that describes a part of the page | The report, 5.1 |
| 2 | The click makes four new things | Run: none of the four was the same object |
| 2, 4 | The page has not changed yet | Run: it showed 0 when `Counter` and `Tips` were called |
| 3 | React checks whether the element is the same | Source: `beginWork` in `ReactFiberBeginWork.js` compares the props objects. Doc: useMemo, "Memoizing individual JSX nodes" |
| 4 | `Tips` is called again, because children render again by default | Run. The default: Doc, useMemo and useCallback |
| 5, 10 | One text changes, 0 to 1, and the `<p>` is the same node | Run, with a `MutationObserver` |
| 6 | The compiler changes components when the app is built | Doc: Introduction |
| 6, 7, 8 | What `Counter` remembers, and what it replaces | Run: which objects were the same. The words "remembers" and "now remembers": the compiled code of the run |
| 7, 8 | The reasons: `count`, the click function and the button | The compiled code of the run |
| 9 | `Tips` is not called: the same element, and no state change | Run. The reason: Source, `attemptEarlyBailoutIfNoScheduledUpdate`. Doc: useMemo |
| 11 | Having no props is not the reason | Run: `Tips` has no props in part 1 and is called |
| 11 | The parent is the reason, not the compiled `Tips` | Run: with `"use no memo"` in `Tips`, it is still not called. With it in `Counter`, `Tips` is called |
| Page | What the compiler is, optional, 1.0, what it covers, nothing shared | Doc: Introduction, and the 1.0 post |
| Page | `memo` alone is enough without props. The table by hand | Run |
| Page | `useCallback` needs `memo` on the child, or a hook that depends on it | Doc: useCallback. Run |
| Page | Skipped components, `"use no memo"`, the parent | Doc: lint rules, the directive. Run |
| Page | Broken rules that it cannot see. When `useMemo` and `useCallback` still help | Doc: Debugging, and Introduction. Not run |
| Page | Version 7 or later, without the compiler. Not every report means a skip | Source: the plugin's changelog. The second is inferred from the compiler's default settings |
| Page | Another version may remember other things | Doc: the 1.0 post |
| Page | Strict Mode calls components twice in development | Doc: StrictMode. The earlier script, which also ran in Strict Mode |

## Quiz

Two questions for `quiz-banks/react.quiz.json`. The bank has 33 questions and ends at `react-q33`. Both are `single-choice` and reference `React Compiler`, the new label. Both cases were run.

**react-q34** (`advanced`)

- Scenario: "A Counter component shows a button with a click count, and a <Tips /> child without props. The app is built with the React Compiler. After a click, React calls Counter again, but it does not call Tips."
- Prompt: "Why does React skip Tips?"
- Options:
  1. "Tips has no props, and React never renders a child without props again"
  2. "React sees that the text of Tips on the page is already right"
  3. "The compiler changed Tips so that React cannot call it twice"
  4. **"The compiled Counter returns the same <Tips /> element as last time"** (correct, index 3)
- Explanation: "The compiled Counter remembers the <Tips /> element and returns the same one again. React sees the same element, and Tips has no change of its own, so React does not call it. Having no props is not enough: without the compiler, Counter makes a new element on each call, and React calls Tips every time. Tips does not even have to be compiled itself."
- Tags: `memoization`, `rendering`, `components`, `react-compiler`

**react-q35** (`expert`)

- Scenario: "A Counter component shows a button with a click count, and a <Tips /> child without props. The app is built with the React Compiler. To look for a bug, a developer writes "use no memo" on the first line of Counter. Tips is still compiled."
- Prompt: "Which components does React call after a click?"
- Options:
  1. **"Counter and Tips, because Counter makes a new <Tips /> element again"** (correct, index 0)
  2. "Only Counter, because Tips is still compiled"
  3. "Only Counter, because Tips has no props"
  4. "Only Tips, because "use no memo" stops Counter from rendering"
- Explanation: ""use no memo" tells the compiler to leave Counter as it is. So Counter no longer remembers the <Tips /> element and makes a new one on each call. React sees a different element and calls Tips. That Tips is compiled does not help: the parent decides whether the element is the same. The directive is meant as a temporary measure."
- Tags: `memoization`, `rendering`, `debugging`, `react-compiler`

In the JSON, the quotation marks around `use no memo` are escaped. `react-compiler` is a new tag.

## UNSOURCED

- Until the corrections pull request adds part 7.4, the research report backs none of the story's claims about rendering again and the compiler. They rest on the run and the sources above.
- A run on React 19.3.1, and a run in a browser.
- How common the wrong ideas under "Aha beats" are. They are not measured.

## Approved decisions

The owner approved these with the spec on 2026-12-30:

1. **Title and id**: "Which Parts Render Again?" and `which-parts-render-again`. It is the ticket's question in the style of the other stories.
2. **Part 1 draws the four things too**, in two columns, one for each call. Decision 4 names them only for the compiler. The learner can then see that each call makes a second `<Tips />` element, and that this is what the compiler avoids.
3. **A sixth correction in the first pull request**: `ComponentLifecycle.tsx`, line 36, row 3b under "Prerequisites". It makes the same mistake as correction 3, on the same page.

## Appendix: the code of the run

`compiler-run.mjs`, for the research report. The corrections pull request moves it there and removes this appendix. It needs `babel-plugin-react-compiler` 1.0.0 and `@babel/core` 7.29.21 beside it, in a folder outside the repository.

```js
// node compiler-run.mjs [folder with react, react-dom, jsdom and esbuild in node_modules]
import { createRequire } from 'node:module';
import babel from '@babel/core';

const folder = process.argv[2] ?? process.cwd();
const need = createRequire(`${folder}/package.json`);
const { JSDOM } = need('jsdom');
const { window } = new JSDOM('<body></body>');
Object.assign(globalThis, { window, document: window.document, IS_REACT_ACT_ENVIRONMENT: true });

const TIPS = `function Tips() {
  return <p>Tips</p>;
}`;
const COUNTER = `function Counter() {
  const [count, setCount] = useState(0);
  return (
    <div>
      <button onClick={() => setCount(count + 1)}>
        Clicks: {count}
      </button>
      <Tips />
    </div>
  );
}`;
const first = (component, line) => component.replace('{\n', `{\n  ${line}\n`);
const BUTTON = `function Tips({ onReset }) {
  return <button onClick={onReset}>Reset</button>;
}`;
const reset = (prop) =>
  first(COUNTER, 'const handleReset = useCallback(() => setCount(0), []);')
    .replace(/( +const handleReset.*\n)( +const \[count.*\n)/, '$2$1')
    .replace('<Tips />', `<Tips onReset={${prop}} />`);
const memo = (component) => `const Tips = memo(${component});`;
const CASES = {
  story: [TIPS, COUNTER],
  'memo + useCallback': [memo(BUTTON), reset('handleReset')],
  'memo + useCallback, arrow': [memo(BUTTON), reset('() => handleReset()')],
  'useCallback, no memo': [BUTTON, reset('handleReset')],
  '"use no memo" in Counter': [TIPS, first(COUNTER, "'use no memo';")],
  '"use no memo" in Tips': [first(TIPS, "'use no memo';"), COUNTER],
  'Counter writes a ref in render': [TIPS, first(COUNTER, 'const seen = useRef(0); seen.current += 1;')],
};

async function run(code, compiler, env) {
  const events = [];
  const logEvent = (_, { kind, fnName }) => events.push(fnName ? `${kind} ${fnName}` : kind);
  if (compiler)
    ({ code } = babel.transformSync(code, {
      babelrc: false, configFile: false, filename: 'run.jsx', parserOpts: { plugins: ['jsx'] },
      plugins: [['babel-plugin-react-compiler', { logger: { logEvent } }]],
    }));
  // Added after compiling, so that the compiler never sees them.
  code = code.replace(/function (Counter|Tips)\([^)]*\) \{/g, (head, name) => `${head} call('${name}');`);
  const [from, to] = [code.lastIndexOf('return ') + 7, code.lastIndexOf(';')];
  code = `${code.slice(0, from)}result(${code.slice(from, to)})${code.slice(to)}`;
  const { outputFiles } = await need('esbuild').build({
    stdin: { loader: 'jsx', resolveDir: folder, contents: `
      import { useState, useCallback, useRef, memo } from 'react';\n${code}
      export { Counter }; export { act, createElement } from 'react';
      export { createRoot } from 'react-dom/client'; export { flushSync } from 'react-dom';` },
    jsx: 'automatic', bundle: true, format: 'cjs', write: false,
    define: { 'process.env.NODE_ENV': `"${env}"` },
  });
  const box = document.body.appendChild(document.createElement('div'));
  const [calls, results, clicks, module] = [[], [], [], { exports: {} }];
  const call = (name) => calls.push(`${name} (page: ${box.textContent || 'empty'})`);
  const result = (element) => (results.push(element), element);
  new Function('module', 'call', 'result', outputFiles[0].text)(module, call, result);
  const React = module.exports;
  const act = env === 'development' ? React.act : async (work) => React.flushSync(work);
  let changes = [];
  const observer = new window.MutationObserver((records) => changes.push(...records));
  await act(async () => React.createRoot(box).render(React.createElement(React.Counter)));
  clicks.push(calls.join(', '));
  const paragraph = box.querySelector('p');
  observer.observe(box, { subtree: true, childList: true, characterData: true,
    characterDataOldValue: true, attributes: true });
  for (let i = 0; i < 3; i += 1) {
    const before = calls.length;
    changes = [];
    const event = new window.MouseEvent('click', { bubbles: true });
    await act(async () => box.querySelector('button').dispatchEvent(event));
    await new Promise((done) => setTimeout(done, 20));
    const texts = changes.map(({ type, oldValue, target }) => `${type} ${oldValue} -> ${target.data}`);
    const [a, b] = results.slice(-2).map(({ props: { children: [button, tips] }, ...div }) => ({
      'click function': button.props.onClick, button, Tips: tips, 'Tips props': tips.props }));
    const kept = Object.keys(a).filter((key) => a[key] === b[key]);
    if (results.at(-1) === results.at(-2)) kept.push('div');
    clicks.push(`${calls.slice(before).join(', ')} | changed: ${texts.join(', ')} | same <p>: ${
      paragraph === box.querySelector('p')} | kept: ${kept.join(', ') || 'none'}`);
  }
  const total = (name) => calls.filter((entry) => entry.startsWith(name)).length;
  return { clicks, events, totals: `Counter ${total('Counter')}, Tips ${total('Tips')}` };
}

for (const [name, parts] of Object.entries(CASES))
  for (const env of ['development', 'production'])
    for (const compiler of [false, true]) {
      const { clicks, events, totals } = await run(parts.join('\n'), compiler, env);
      console.log(`${name} | ${env} | compiler ${compiler} | ${totals} | ${events.join(', ')}`);
      if (name === 'story') console.log(clicks.map((line) => `  ${line}`).join('\n'));
    }
process.exit(0);
```
