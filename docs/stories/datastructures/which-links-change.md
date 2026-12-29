# Which Links Change?

- Module / section: datastructures › Binary Search Trees
- Story id: `which-links-change`
- Question: When you insert a key into a binary search tree or delete one, which links between the nodes change?
- Sources: `docs/RESEARCH/Understanding Computer Science Data Structures.md` › Chapter 4, "Trees" (the ordering rule and in-order traversal). The report says nothing about how insert and delete work, see "Prerequisites". A run of the story's code and [algs4, section 3.2](https://algs4.cs.princeton.edu/32bst/) supply the rest, see "Claim sources". Quiz: two new questions, `datastructures-q32` and `datastructures-q33`. The page's sentence about sorted input supports `datastructures-q27`.
- Status: approved by the owner on 2026-12-28
- Ticket: #273

## Decided by the owner

1. The story is about **which links change** on insert and delete. It ends with deleting a node that has two children.
2. The two-child delete **moves the successor node**: it is linked into the new place. One sentence on the page says that some libraries, such as Java's `TreeMap`, copy the key instead.
3. **The tree**: 40, 20, 60, 10, 30, 50, 70. Then insert 55, and delete 10, 20 and 40.
4. **The drawing**: a node is a box with its key and two slots, `left` and `right`. A filled slot has an arrow, an empty one says `null`. `root` is a label with its own arrow. The code's variables are labels on the nodes that they point to at that moment. When a link changes, the arrow swings over and a short line says, for example, `60.left: 50 → 55`. A deleted node moves aside and fades once nothing in the tree links to it.
5. **2D only.**
6. The story **replaces `BinarySearchTreeVisualization`**, which is then deleted. "Try it in the Playground" opens an example with the story's own insert and remove code, where learners can change the keys.
7. **Two new quiz questions**, q32 and q33.
8. One **Data Structures text corrections** pull request comes first, for #273 and #274 together.
9. One sentence on the page says that sorted input makes a chain, and links to AVL Trees.

The owner also approved the outline: the 11 beats below, and the takeaway.

**The takeaway**, shown under the story: "Inserting a key, or deleting a node with at most one child, changes one existing link. Deleting a node with two children changes a few links, but most of the tree stays where it is."

## Prerequisites

The corrections pull request (decision 8) is merged before the story is built. The lines were checked against `origin/main` at 41308fb. `S/` is `src/features/datastructures/components/sections/`.

**Text that this story would contradict:**

| Where | Line | It says | Correct |
|---|---|---|---|
| `S/RealWorldApplications.tsx` | 441 | "Binary search trees scale logarithmically - ideal for sorted data" | Sorted input is the worst case for a plain tree. It contradicts decision 9 and q27 |
| `S/BinarySearchTrees.tsx` | 30 | "This ordering enables efficient searching, insertion, and deletion" | The order makes a search correct. It is fast only while the tree has few levels |
| `S/BinarySearchTrees.tsx` | 34 | "O(log n) Search" | On average. The worst case is O(n), as line 193 says |
| `S/ComplexityAnalysis.tsx` | 83-87 | O(log n) for every operation | These are averages, and need that label |
| Report | 78 | "This property enables fast, logarithmic-time (O(log n)) search, insertion, and deletion" | Only when the tree is balanced. Otherwise up to O(n) |
| Report | 126 | O(log n) in all four columns | Averages, without a label |

Two more lines in `S/BinarySearchTrees.tsx` belong in the same pull request, although the story does not depend on them: 226 (a B-tree is not a kind of binary search tree) and 234 (the standard library trees that were checked are red-black trees, not plain ones).

Mistakes inside the old tool need no correction, because the story deletes it.

**Text the report needs.** Proposed after line 85, inside the "Trees" bullet:

> **Insertion and deletion.** To insert a key, search for it. The search ends at an empty link, and that link is replaced by a link to the new node ([Sedgewick and Wayne, Algorithms, 4th edition, section 3.2](https://algs4.cs.princeton.edu/32bst/)). It is the only existing link that changes.
>
> Deletion depends on the number of children. A node with no children or one child is removed by changing one link: the parent's link to it becomes empty, or leads to its only child. A node with two children is replaced by its **successor**, the node with the smallest key in its right subtree. The order stays correct, because no key lies between the two. The successor has no left child, so taking it out of its old place is one of the easy cases. It then gets the deleted node's children, and the link to the deleted node leads to the successor instead. In all, four links change, or two if the successor is the deleted node's right child.
>
> Some implementations copy the successor's key and value into the node and then remove the successor's node. Java's `TreeMap` does this ([TreeMap.java, `deleteEntry`](https://github.com/openjdk/jdk21u/blob/jdk-21.0.8-ga/src/java.base/share/classes/java/util/TreeMap.java#L2655)). The keys end up in the same places, but in different nodes.
>
> The cost of all these operations depends on the number of levels. Keys inserted in sorted order into a tree that does not balance itself give one level per key.

## Code

```js
let root = null;

function insert(key) {
  let parent = null, node = root;
  while (node) {
    parent = node;
    node = key < node.key ? node.left : node.right;
  }
  const added = { key, left: null, right: null };
  if (!parent) root = added;
  else if (key < parent.key) parent.left = added;
  else parent.right = added;
}

function relink(parent, oldNode, newNode) {
  if (!parent) root = newNode;
  else if (parent.left === oldNode) parent.left = newNode;
  else parent.right = newNode;
}

function remove(key) {
  let parent = null, node = root;
  while (node && node.key !== key) {
    parent = node;
    node = key < node.key ? node.left : node.right;
  }
  if (!node) return;
  if (!node.left || !node.right) {
    relink(parent, node, node.left ?? node.right);
    return;
  }
  let successor = node.right, successorParent = node;
  while (successor.left) {
    successorParent = successor;
    successor = successor.left;
  }
  if (successorParent !== node) {
    successorParent.left = successor.right;
    successor.right = node.right;
  }
  successor.left = node.left;
  relink(parent, node, successor);
}

for (const key of [40, 20, 60, 10, 30, 50, 70]) insert(key);
insert(55);
remove(10);
remove(20);
remove(40);
```

49 lines. This is the whole program, and the string that the Playground example uses. It is longer than the template's 20 lines, so the code panel shows only **the part that is running**, with the program's real line numbers:

| Beats | Lines shown | What | Number of lines |
|---|---|---|---|
| 1 | 45-49 | the calls | 5 |
| 2, 3 | 3-13 | `insert` | 11 |
| 4 to 6 | 15-31 | `relink`, and the first part of `remove` | 17 |
| 7 to 11 | 32-43 | the second part of `remove` | 12 |

- Every line of the program is shown on some beat, except line 1 and the blank lines between the parts.
- Above the excerpt, a small heading names the call: `insert(55)`, `remove(10)`, and so on.
- The panel keeps the height of 17 lines, so the drawing below it does not jump.
- `StoryCodePanel` counts from 1 today. It needs one optional prop for the first line number. Other stories don't change.

**Two changes from the tested research code.** `relink`'s parameters are now `oldNode` and `newNode`: before, it had its own `node`, which was not the `node` in `remove`. Line 38 writes `successorParent.left` directly, because on that branch the successor is always a left child. Both versions change the same links.

### Checked on 2026-12-28

The scripts and logs are in the session's scratchpad, in `run273/`. They ran on this exact code with Node 26.12.1.

- **Every beat's state** comes from one run, with read-only probes at the marked lines (`snapshots.log`).
- **Random check**: 63,794 inserts and deletes in 2,000 trees (`random.log`). The keys were always correct and in order. No other node was ever lost or replaced, and the deleted node's own slots never changed.
- **Existing links changed**, `root` included, in that check:

| Operation | Links changed | Times |
|---|---|---|
| Insert | always 1 | 46,702 |
| Delete, no children | always 1 | 6,332 |
| Delete, one child | always 1 | 6,096 |
| Delete, two children, successor further down | always 4 | 2,054 |
| Delete, two children, successor is the right child | always 2 | 2,610 |

- **The site's tracer** runs it to the end without an error: 147 steps (the limit is 2,000) and at most 8 objects (`trace.log`).

## Regions and entities

One region, the tree, plus one place beside it for a deleted node.

- **Node**: a box with the key on top and the slots `left` and `right` below.
- **Slot**: `null`, or a dot where an arrow starts.
- **`root`**: a label at the top with its own arrow. The label never moves.
- **Variable labels**: `parent`, `node`, `added`, `successor` and `successorParent`, on top of the node they point to. A variable that is `null` stands as text at the top left, for example `parent = null`. `key` is not drawn: the call at the top left shows it. The variables inside `relink` are not drawn, because each beat shows the state after `relink` has returned.
- **Change line**, top right: the link that this beat changes. It is derived from the two snapshots, not written by hand.
- **Deleted node**: at the bottom left, faded, with the text "not in the tree". Its slots still show what they hold, but as text (`→ 30`) instead of arrows, so that no arrow from outside runs across the tree.

### Where nodes stand, and when they move

- **Left to right** is key order. Each key has one fixed column on all beats: 10, 20, 30, 40, 50, 55, 60, 70 are columns 0 to 7.
- **Up and down** is the level. The rows are 0 to 3, with `root`'s node in row 0.
- **The tree is redrawn only on the beat that finishes an operation.** First the arrow swings over, then the nodes move to the rows that their links now give them. This happens on beat 5 (30 moves up one row) and beat 11 (50 moves up two rows, 55 one).
- **While an operation is unfinished, nothing moves.** So on beats 8 to 10, 50 and 55 stand in rows that no longer match their links. The drawing says so, under the change line: "Nodes move after the last link has changed."
- On beats 8 to 10, nothing in the tree links to 50. It stays where it is and does **not** fade, because it is not the node being deleted. A small text beside it says "not linked for now".
- A deleted node is drawn aside on the beat that removes it, and is gone on the next beat. The story does not say when its memory is freed.

This departs from two rules of the `beat-model` skill. **A node can change its row**, on the two beats above only: a tree that is never redrawn would end with its root in the third row. **The grid is 8 × 4** instead of 4 × 3, but no row holds more than four nodes, and two nodes in one row are always at least two columns apart. Tests hold both limits.

### Types

A snapshot of its own, in `src/features/datastructures/utils/whichLinksChangeStory.ts`. The shared stack-and-heap types have no place for `root`, levels or variables on nodes.

```ts
export type ShotId = 'overview' | 'left-side' | 'right-side';
export type Key = 10 | 20 | 30 | 40 | 50 | 55 | 60 | 70;
export type VariableName = 'parent' | 'node' | 'added' | 'successor' | 'successorParent';

export interface TreeNode {
  key: Key;
  left: Key | null;
  right: Key | null;
  /** The row it is drawn in, or `aside` for the deleted node. The column comes from the key. */
  row: 0 | 1 | 2 | 3 | 'aside';
}

export interface StoryBeat {
  id: string;
  title: string;
  caption: string;
  line: number;
  shot: ShotId;
  /** The call that is running. Absent on beat 1. */
  call?: string;
  root: Key;
  nodes: TreeNode[];
  /** Only the variables that exist at this line. */
  variables: Partial<Record<VariableName, Key | null>>;
  focus: string[];
}
```

Focus keys: `root`, a node (`50`), a slot (`50.right`) or a variable (`successor`).

## Shots

| Shot | Must keep in frame | Used on |
|---|---|---|
| overview | everything | 1, 6, 10, 11 |
| left-side | `root`, 40, everything left of 40, the deleted node | 4, 5 |
| right-side | `root`, 40, everything right of 40 | 2, 3, 7, 8, 9 |

The story is 2D only and always shows the whole drawing, so the shot changes nothing on screen. `focus` sets the emphasis. The field stays because the beat model requires it.

## Beats

Each beat is the state **after** its line has run. On beats 2 and 7 the line is a `while`, and the state is the one after the loop has ended. On beat 6 the line is a condition that has just been checked.

| # | id | Line | Shot | Focus | Title | Caption (≤ 60 words) |
|---|---|---|---|---|---|---|
| 1 | starting-tree | 45 | overview | `root`, `40`, `10.left`, `10.right` | A tree with seven keys | `root` links to 40. Each node has a key and two slots, `left` and `right`. A slot links to another node or holds `null`. Everything to the left of a node is smaller, and everything to the right is larger. We will insert one key and then delete three. Which links change? |
| 2 | search-ends | 5 | right-side | `40.right`, `60.left`, `50.right`, `parent` | The search ends at an empty slot | 55 is larger than 40, so the search goes right to 60. It is smaller than 60, so left to 50. It is larger than 50, so right again, but `50.right` is `null`. The loop ends with `parent` at 50 and `node` at `null`. No link has changed yet. |
| 3 | insert-one-link | 12 | right-side | `50.right`, `55`, `added` | One existing link changes | The code makes a node for 55 with two empty slots. Then `50.right` changes from `null` to 55. That is the only existing link that changes. No other node is touched, because a new node always goes where the search ended. |
| 4 | delete-no-children | 29 | left-side | `20.left`, `10`, `parent` | Delete 10, a node without children | The search stops with `node` at 10 and `parent` at 20. 10 has no children, so `node.left ?? node.right` is `null`, and `relink` puts that into `20.left`. One link changes. Nothing in the tree links to 10 any more, so 10 is no longer part of it. |
| 5 | delete-one-child | 29 | left-side | `40.left`, `30`, `20`, `parent` | Delete 20, a node with one child | The same line runs again. 20 has one child, 30, so `40.left` now links to 30 instead of 20. Again, one link changes. 30 is drawn one level higher, but its own slots are the same. If it had children, they would still be linked to it. |
| 6 | two-children | 28 | overview | `root`, `40.left`, `40.right`, `node` | 40 has two children | Now delete 40. Until now, one link was enough: it changed to the deleted node's only child, or to `null`. But 40 has two children, 30 and 60, and `root` can link to only one node. The condition on this line is false, so the code goes on to its second part. |
| 7 | find-successor | 33 | right-side | `50`, `50.left`, `successor`, `successorParent` | 50 will take the place of 40 | Go right once, to 60. Then go left as far as possible, to 50. That is the smallest key on the right side of 40, so it is the next larger key. 50 can't have a left child, or the search would have gone on. Such a node is easy to take out. |
| 8 | successor-leaves | 38 | right-side | `60.left`, `55`, `50`, `successor` | First, 60 links to 55 | 50 has one child, 55, so this works like deleting 20: `60.left` changes from 50 to 55. For now, nothing in the tree links to 50. The variable `successor` still points to it, so the code can use it on the next lines. |
| 9 | right-side-linked | 39 | right-side | `50.right`, `60`, `successor` | 50 gets the right side of 40 | `50.right` changes from 55 to 60. 55 is still in the tree: it is the left child of 60 now. For the moment, `40.right` links to 60 too. The code reads the slots of 40, but it never changes them. |
| 10 | left-side-linked | 41 | overview | `50.left`, `30`, `successor` | 50 gets the left side of 40 | `50.left` was empty. Now it changes from `null` to 30, the node that `40.left` links to. So 50 has the same two children as 40. One link is still missing: `root` links to 40, and nothing in the tree links to 50. |
| 11 | root-to-successor | 42 | overview | `root`, `50`, `40` | `root` links to 50 now | The last change: `root` links to 50 instead of 40. Nothing in the tree links to 40 any more, although its own slots still hold 30 and 60. The keys are still in order: 30, 50, 55, 60, 70. Four links changed, and 30, 60 and 70 stayed where they were. |

11 beats. Insert is beats 2 and 3, the easy deletes are 4 and 5, and deleting 40 is 6 to 11.

### Full snapshots

From `snapshots.log`. A node is written `key(left right)`, and `·` is `null`. Rows are top to bottom.

| # | `root` | Row 0 | Row 1 | Row 2 | Row 3 | Aside | Variables | Change line |
|---|---|---|---|---|---|---|---|---|
| 1 | 40 | 40(20 60) | 20(10 30), 60(50 70) | 10(· ·), 30(· ·), 50(· ·), 70(· ·) | | | | |
| 2 | 40 | same | same | same | | | `parent` 50, `node` null | |
| 3 | 40 | same | same | 10(· ·), 30(· ·), **50(· 55)**, 70(· ·) | **55(· ·)** | | `parent` 50, `node` null, `added` 55 | `50.right: null → 55` |
| 4 | 40 | same | **20(· 30)**, 60(50 70) | 30(· ·), 50(· 55), 70(· ·) | 55(· ·) | 10(· ·) | `parent` 20, `node` 10 | `20.left: 10 → null` |
| 5 | 40 | **40(30 60)** | 30(· ·), 60(50 70) | 50(· 55), 70(· ·) | 55(· ·) | 20(· 30) | `parent` 40, `node` 20 | `40.left: 20 → 30` |
| 6 | 40 | 40(30 60) | 30(· ·), 60(50 70) | 50(· 55), 70(· ·) | 55(· ·) | | `parent` null, `node` 40 | |
| 7 | 40 | same | same | same | same | | as 6, `successor` 50, `successorParent` 60 | |
| 8 | 40 | same | 30(· ·), **60(55 70)** | 50(· 55), 70(· ·) | 55(· ·) | | as 7 | `60.left: 50 → 55` |
| 9 | 40 | same | 30(· ·), 60(55 70) | **50(· 60)**, 70(· ·) | 55(· ·) | | as 7 | `50.right: 55 → 60` |
| 10 | 40 | same | same | **50(30 60)**, 70(· ·) | 55(· ·) | | as 7 | `50.left: null → 30` |
| 11 | **50** | 50(30 60) | 30(· ·), 60(55 70) | 55(· ·), 70(· ·) | | 40(30 60) | as 7 | `root: 40 → 50` |

On beat 8, both `60.left` and `50.right` link to 55. On beat 9, `40.right` and `50.right` both link to 60. On beat 10, `40.left` and `50.left` both link to 30 as well. All of these arrows are drawn.

## Aha beats

| Beat | Naive model it breaks | Helper that proves it |
|---|---|---|
| **#3 `insert-one-link`** | "Inserting in the middle of the order moves other nodes." | `changedLinks(2)` is exactly `50.right`. Every other slot, `root` and every row are the same as on beat 2. |
| **#7 `find-successor`** | "The right child takes the place of the deleted node." | `successorOf(beat, 40)` is 50, not 60. In `inOrder(beat)`, 50 comes directly after 40. `50.left` is `null`. |
| **#11 `root-to-successor`** | "Deleting the root rebuilds the tree." | The changed links of beats 8 to 11 are exactly four. The subtrees at 30, 55 and 70 are the same as on beat 7. `isInTree(beat, 40)` is false, while 40 still holds 30 and 60. |

Helpers, all pure. `index` counts from 0, so `changedLinks(2)` is beat 3:

- `inTree(beat)`: the keys that `root` leads to. `isInTree(beat, key)` uses it.
- `levelOf(beat, key)`: the level that the links give, or undefined outside the tree.
- `inOrder(beat)`: the keys in the tree, in in-order.
- `linksTo(beat, key)`: the slots in the tree, and `root`, that link to this node.
- `changedLinks(index)`: slot, old and new target, compared with the beat before. It ignores the slots of a node that has just been made.
- `changeText(index)`: the change line.
- `successorOf(beat, key)`: right once, then left as far as possible.
- `columnOf(key)`, `isFocused(beat, key)`.

## What the beat model's tests must prove

Besides the usual checks (11 beats, unique ids, valid lines, existing link targets and focus keys, titles of at most 8 words and captions of at most 60):

1. One test per aha beat, as in the table above.
2. **The model equals the code.** The test runs `STORY_CODE`, reads the tree after each call, and compares it with beats 1, 3, 4, 5 and 11. Beats 8 to 10 are held by the change lines in the table.
3. **One link per beat.** `changedLinks` has one entry on beats 3, 4, 5, 8, 9, 10 and 11, and none on the others.
4. **Order.** `inOrder` is sorted on every beat. On beats 8 to 10 it lacks 50, because nothing in the tree links to 50.
5. **Rows.** On every beat except 8 to 10, each node's row equals `levelOf`. On beats 8 to 10, all rows are the same as on beat 7.
6. **Aside.** A node is `aside` exactly when the call's key is that node and `isInTree` is false. That is 10, 20 and 40, on beats 4, 5 and 11.
7. **Space.** A row holds at most four nodes, and two nodes in a row are at least two columns apart.
8. **Excerpts.** Every beat's line is inside its excerpt, no excerpt is longer than 17 lines, and a `call` on a beat is a line of the program.

## The 2D view on desktop and on a phone

A new view, `WhichLinksChange2D.tsx`, with its positions in `whichLinksChangeGeometry.ts`. Both layouts have the same rows and columns.

| Units | Desktop | Phone |
|---|---|---|
| `viewBox` | 640 × 356 | 410 × 374 |
| Margin, left and right | 8 | 4 |
| Node box | 96 × 48 | 80 × 48 |
| From one column to the next | 75.4 | 46 |
| Gap between two boxes in a row, at the closest | 54.9 | 12 |
| From one row to the next | 86 | 92 |
| Variable label | 16 high, on top of the box | the same |

- **Arrows** go from a slot down to the top edge of the child's box, 5 units from the corner that is nearer to the slot. The variable label takes the rest of that edge. An arrow to a higher row (beats 9 and 10) leaves from the side of the box.
- **`root`** stands at the top, between the columns of 40 and 50. Its arrow starts straight above the point where it ends.
- **Text** is 12 units, nothing smaller. Everything from the code is in the code font. In Menlo, `right` needs 36.1 units, and a slot is 40 wide on a phone. The longest label, `successorParent`, needs 108.4. It is wider than the box, and it fits because it stands on 60, near the right edge, where it goes past the box on the right by about 44 units.

**Checked by calculation** (`layout.log`): on all 11 beats and in both layouts, no box, label or text overlaps another, no arrow runs through one, and no two arrows cross.

**Label size**, with the formulas in `storyLayout.ts`, `inset: 2`, and no fixed height for the viewer box. The story has the full page width, see "What changes on the page". These sizes are **computed, not rendered**:

| Page width | 12-unit label | Drawing |
|---|---|---|
| 360 | 10.0px | 342 × 312px |
| **375** | **10.4px** | **357 × 326px** |
| 390 | 10.9px | 372 × 339px |
| 1024 | 11.3px | 604 × 336px |
| 1280 | 16.1px | 860 × 478px |
| 1536 (code beside the drawing) | 12.8px | 684 × 380px |

Requirements:

1. 12-unit labels are at least 10px at every width in the table.
2. The `viewBox` is the same on all 11 beats.
3. On a phone, the whole tree shows without scrolling inside the drawing. The page does not scroll sideways. Below `sm`: `usePhoneScreen` and `STORY_PHONE_BLEED`.
4. The code may scroll sideways in its own panel.

**Known exception:** between 640px and about 681px, the desktop drawing is used without the sidebar, and labels are below 10px (about 9.2px at 640). This comes from the shared breakpoint, as in the Git stories.

**Not measured:** text widths in a browser, and whether the drawing and its caption fit on one phone screen. Check both when the view is built, `right` in the phone's slots first.

**Both layouts:**

- A changed link differs by a thicker arrow and the change line, not by colour alone. The deleted node differs by its place, its text and a dashed outline. Its text keeps a contrast of at least 4.5:1, so the outline and background fade, not the text.
- On beat 2, the arrows 40 → 60 and 60 → 50 and the empty slot `50.right` are highlighted.
- Motion follows `useReducedMotion`. Without motion, arrows and nodes are at their new places at once.
- The drawing has `role="img"` and a label with `root`, each node's two slots, and the link that changed.
- The section shell is the one that the JavaScript stories use, without the 2D/3D switch and without a stored view.

## What changes on the page

**`S/BinarySearchTrees.tsx`:**

- The card "Interactive BST Visualization" (lines 141 to 164) goes, with the imports that only it uses (`BinarySearchTreeVisualization`, `Zap`).
- **The story stands below the hero, across the full width.** The page's main column is two thirds wide from 1024px up, which is too narrow for the drawing. `SectionLayout` has no full-width place today, so it gets one optional prop for it. Pages that don't use the prop don't change. See approved decision 1.
- The story's intro: "`left`, `right` and `root` are links to nodes. Watch which of them change when a key is inserted or deleted."
- Below the story, the takeaway, then these two sentences:
  - "This code moves the node with the next larger key. Some libraries, such as Java's `TreeMap`, copy that key and its value into the deleted node's place instead, and then remove the other node."
  - "If you insert keys in sorted order into this kind of tree, it becomes a chain with one node on each level. AVL Trees shows a tree that keeps itself balanced." The name links to `/datastructures?section=AVL%20Trees`.
- Then the Playground link: "Try it in the Playground: step through `insert` and `remove`. Then change `remove(40)` to `remove(60)`, and see how many links change."

In that variant, two links change (run, `variant.log`): `70.left` from `null` to 50, and `40.right` from 60 to 70.

**Deleted:** `src/features/datastructures/components/visualizations/2d/tree/BinarySearchTreeVisualization.tsx` (785 lines). Only this page imports it, and it has no test. Its free insert, search and delete go with it. The Playground takes over free experiments with inserting and deleting.

**The Playground** (`src/features/playground/utils/examples.ts`):

- Add an example `which-links-change-story`, "Story: Which Links Change?", with `STORY_CODE` itself, the lens `stack-heap`, and this section as its source.
- **Keep the existing `binary-search-tree` example** (recommendation). It inserts with recursion and prints the keys in order, and has no delete. So it teaches something else.
- `examples.test.ts` needs a small change: it expects exactly five story examples, and looks up every story's section in the JavaScript module only.
- The Playground draws the nodes as objects on the heap, not as a tree. The link's text must not promise the story's drawing.

**Not changed:** `Sidebar.tsx`, `moduleNavigation.ts`, and the section label, so existing links and quiz references keep working.

**Tests:** the section test holds the label sizes above, the phone `viewBox` below `sm`, and the links to AVL Trees and the Playground. A page test checks that the story shows and that the cards around it are still there.

## Checked: does anything else become wrong?

- **Quiz.** All 31 questions were searched. None describes the deleted tool, and none is about insert, delete or a successor in this kind of tree. q03, q12, q24, q27 and q30 also reference this section, and nothing in the story contradicts them.
- **Links.** Links to the section from Binary Trees, AVL Trees, Red-Black Trees, Heaps, B-Trees and Tree Structures use the label, which stays.
- **The page's "Core Operations" card** (lines 105 to 135) agrees with the story: a new node becomes a leaf, and delete has the same three cases.
- **Found on the way, not caused by this story:** q31 references a section "3D Visualizations", which this module does not have.

## Deliberately left out

- The successor being the deleted node's right child, where lines 38 and 39 are skipped. The Playground variant shows it.
- Deleting a key that is not there, and inserting into an empty tree. The code handles both.
- Duplicate keys. This code would put a second equal key on the right side. The story never inserts one.
- Using the next smaller key instead. Either works.
- Links from a child to its parent.
- Rebalancing, which AVL Trees and Red-Black Trees own.
- What copying the key does to code that still holds a node.

## Claim sources

"Report" is `docs/RESEARCH/Understanding Computer Science Data Structures.md`. "Run" is the run under "Checked on 2026-12-28". "algs4" is [section 3.2 of Algorithms, 4th edition](https://algs4.cs.princeton.edu/32bst/), read on 2026-12-28. "Research" is the research for this ticket.

| Beat | Claim | Source |
|---|---|---|
| 1 | Smaller keys to the left, larger keys to the right | Report, line 78 |
| 2, 3 | The search ends at an empty link, and the new node goes there | algs4: "a search for a key not in the tree ends at a null link, and all that we need to do is replace that link with a new node". Run |
| 3 | Only one existing link changes | Run: 46,702 of 46,702 inserts |
| 4, 5 | With at most one child, one link changes | algs4 deletes these "in a similar manner" to the smallest key. Run: 12,428 of 12,428 |
| 4, 11 | Nothing in the tree links to the deleted node | Run |
| 5 | Children of 30 would still be linked to it | Run: one link changes and no other node is lost, whatever is below the child |
| 6 | Two children, but only one link to use | algs4: "We are left with two links, but have a place in the parent node for only one of them" |
| 7 | The smallest key on the right side is the next larger key, and it can take the place | algs4: "its successor is the node with the smallest key in its right subtree", and "there are no keys between x.key and the successor's key" |
| 7 | It has no left child | Follows from the loop on line 33. Research, from Tarjan's course notes |
| 8 to 11 | The four changes and their order, and that 50 is not in the tree on beats 8 to 10 | Run |
| 9, 11 | The slots of 40 never change | Run: no deleted node's slots changed in 17,092 deletes |
| 11 | The keys are still in order | Run |
| Takeaway | One link, or "a few" | Run: 1, or 2 or 4 |
| Page | `TreeMap` copies the key and value | [TreeMap.java, JDK 21.0.8](https://github.com/openjdk/jdk21u/blob/jdk-21.0.8-ga/src/java.base/share/classes/java/util/TreeMap.java#L2659), lines 2659 to 2665: "copy successor's element to p". Read |
| Page | Sorted input makes a chain | Run: keys 1 to 7 give 7 levels. Research: the same up to 10,000 keys. q27 |

## Quiz

Two questions for `quiz-banks/datastructures.quiz.json`, described here and worded later by the quiz specialist. The bank has 31 questions and ends at `datastructures-q31`. Both are single-choice and reference `Binary Search Trees`. They may not use the story's keys.

- **datastructures-q32: which node takes the place?** A tree has 25 at the top, with 12 on its left and 64 on its right. 64 has the children 38 and 80, and 38 has a right child 45. 25 is deleted. **The question says that the tree uses the next larger key.** Correct: 38, the smallest key on the right side (run). The tempting wrong answer is 64, its right child. Other wrong answers: 12 and 80. The explanation says that 38 can't have a left child, and that trees that use the next smaller key would take 12.
- **datastructures-q33: how many existing links change?** A key is inserted into a plain tree with a very large number of keys, and the key is not in it yet. Correct: one, the empty slot where the search ended. Wrong answers: every link on the search path; the links of all larger keys; about half of the links. The question says "plain, without rebalancing", because a balanced tree may change more. It also says that an empty slot counts as a link that holds `null`, so that "none" is not a fair answer.

## UNSOURCED

- Until the corrections pull request adds the proposed text, beats 3 to 11 are outside the report. They rest on algs4 and the run.
- What the CLRS textbook says about deletion. It was not read, and nothing here refers to it.
- How common the wrong ideas under "Aha beats" are. They are not measured.

## Approved decisions

The owner approved these with the spec on 2026-12-28:

1. **The story stands directly below the hero, across the full width.** Its old place, in the page's main column, is too narrow for readable labels on a desktop. It needs one optional prop on the shared `SectionLayout`, which other pages can ignore.
2. **The code panel shows only the part of the program that is running.** The whole program has 49 lines. In four parts, the panel never shows more than 17, with the real line numbers. The Playground shows everything.
3. **A deleted node shows its old links as text (`→ 30`) instead of arrows.** Decision 4 gives every filled slot an arrow. For the deleted node, those arrows would run across the tree it no longer belongs to.
