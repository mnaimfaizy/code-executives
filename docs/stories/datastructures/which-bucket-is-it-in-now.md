# Which Bucket Is It in Now?

- Module / section: datastructures › Hash Tables
- Story id: `which-bucket-is-it-in-now`
- Question: When a hash table grows, why do some keys that shared a bucket end up apart, while others stay together?
- Sources: `docs/RESEARCH/Understanding Computer Science Data Structures.md` › Chapter 4, "Hash Tables (Maps/Dictionaries)" (hash function, collision, separate chaining). The report says nothing about load factor or resizing, see "Prerequisites". A run of the story's code, Java's documentation and the source code of Java and Python supply the rest, see "Claim sources". Quiz: two new questions, `datastructures-q34` and `datastructures-q35`.
- Status: approved by the owner on 2026-12-28
- Ticket: #274

## Decided by the owner

1. The story is about **why a resize separates some keys and not others**.
2. **The table** is a small one that we write ourselves in JavaScript. It uses the `String.hashCode` formula from Java's documentation, 4 buckets and chains. It doubles when `size` is more than 3/4 of the number of buckets, and the bucket number is `hash & (buckets.length - 1)`. The page says that this is a teaching table and that real ones differ. Python's `dict`, for example, has no chains.
3. **The keys** are tea, rice, egg and cake. The story ends by looking up egg after the resize. Adding milk is left for the Playground.
4. **The drawing**: numbered buckets in a column, and chains that run to the right with arrows. Each entry is a box with its key, value and stored hash code. A line shows the current calculation, for example `100357 & 3 = 1`. During the resize, the 4 old and the 8 new buckets are both visible, while the entries move one at a time.
5. **2D only.**
6. The story **replaces both old tools**, `HashTableVisualization` and `CollisionHandling`, which are then deleted. A new Playground example holds the program. The page gets a short text on probing that says that Python uses it. `SectionPractice` stays.
7. **Two new quiz questions**, q34 and q35. q32 and q33 belong to #273.
8. One **Data Structures text corrections** pull request comes first, for #273 and #274 together.

The owner also approved the outline: the 11 beats below, the working title, and the takeaway.

**The takeaway**, shown under the story: "The hash code belongs to the key. The bucket number also depends on the size of the table. So a resize places every entry again, and that can separate keys that shared a bucket, but not always."

## Prerequisites

The corrections pull request (decision 8) is merged before the story is built. The lines were checked against `origin/main` at 41308fb. `S/` is `src/features/datastructures/components/sections/`.

**Text that this story would contradict:**

| Where | Line | It says | Correct |
|---|---|---|---|
| `S/HashTables.tsx` | 35-36 | hash functions "map keys directly to array indices" | A hash function turns a key into a hash code. The hash code and the number of buckets give the index |
| `S/HashTables.tsx` | 239 | `hash = (sum of chars) % size` | That is the index, not the hash. Lines 251 and 263 show hash codes, without a size |
| `S/HashTables.tsx` | 218-220 | Below 0.7 excellent, above 0.8 "Consider resizing" | The table resizes itself, and the limit depends on the table: 0.75 in Java's `HashMap`, two thirds in Python's `dict` |
| `S/RealWorldApplications.tsx` | 440 | "Hash tables maintain O(1) performance regardless of dataset size" | On average, and only because the table grows |
| `S/ComplexityAnalysis.tsx` | 73-80 | O(1) for every operation | These are averages and need that label. A hash table also has no access by position |
| `S/Introduction.tsx` | 96-101 | The same | The same |
| Report | 69 | The hash function maps a key "to a specific index in an internal array, known as the bucket" | As for lines 35-36. A bucket is the place, not its index |
| Report | 74-75 | "Apple" and "Mango" both map to index 2 | An invented example that names no function. Replace it with the computed one below |
| Report | 123 | O(1) in all four columns | Averages, without a label |

More lines on this page are wrong but do not depend on the story. They fit in the same pull request:

- 170: the avalanche effect is useful, not required. Java's formula lacks it.
- 327: "V8 hidden classes" are not a hash table.
- 398: "ordered" should say "sorted".
- 402: no source was found for avoiding hash tables below 100 items.
- 414: how fast iteration is depends on the table.
- 440 and 459: the buttons lead to `/data-structures`, which is not a route. The path is `/datastructures`.

Mistakes inside the two old tools need no correction, because the story deletes them.

**Text the report needs.** For line 69, the end of the sentence becomes: "hash function to turn a given key into a number, its **hash code**. The hash code and the number of buckets together give an index in an internal array. Each place in that array is called a bucket." In line 70, "map to the same index" stays correct.

In line 74, the lookup example becomes: "A user requests a lookup for the key 'rice'. The hash function turns it into the hash code 3500249. In a table with 4 buckets, `3500249 & 3` gives index 1." In line 75, "Mango" becomes "'egg', whose hash code 100357 also gives index 1", and "Apple" becomes "rice".

New, after line 75, inside the "Hash Tables" bullet:

> **Same bucket, different hash code.** Two keys in the same bucket do not need to have the same hash code. With the formula of Java's [`String.hashCode`](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/String.html#hashCode()), "rice" is 3500249 and "egg" is 100357. With 4 buckets and the index `hash & 3`, both are in bucket 1.
>
> **Load factor and resizing.** The load factor is the number of entries divided by the number of buckets ([NIST](https://xlinux.nist.gov/dads/HTML/loadfactor.html)). A higher load factor makes a lookup slower, so a table grows when a limit is passed. In Java's `HashMap`, the default limit is 0.75, and the table grows to about twice the number of buckets ([HashMap](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/HashMap.html)).
>
> A resize does not change a key's hash code. `HashMap` stores it in the entry and uses it again ([HashMap.java, line 282](https://github.com/openjdk/jdk21u/blob/jdk-21.0.8-ga/src/java.base/share/classes/java/util/HashMap.java#L282)). The index does depend on the number of buckets, so every entry has to be placed again. When the number of buckets is a power of two and doubles, an entry in bucket `i` goes to bucket `i` or to bucket `i` + the old number of buckets. One more binary digit of the hash code decides which ([lines 677 to 679 and 727](https://github.com/openjdk/jdk21u/blob/jdk-21.0.8-ga/src/java.base/share/classes/java/util/HashMap.java#L677)). So a resize separates two keys of one bucket only if their hash codes differ in that digit. Keys with equal hash codes always stay together.
>
> **Open addressing.** Not every hash table uses chains. Python's `dict` uses open addressing: if a key's place is taken, it looks at other places in the table, in an order that depends on the hash code ([dictobject.c, CPython 3.13.3](https://github.com/python/cpython/blob/v3.13.3/Objects/dictobject.c#L1220)). This is also called probing.

## Code

```js
function hashCode(text) {
  let hash = 0;
  for (const char of text) {
    hash = (hash * 31 + char.charCodeAt(0)) | 0;
  }
  return hash;
}

let buckets = [null, null, null, null];
let size = 0;

function place(entry) {
  const index = entry.hash & (buckets.length - 1);
  entry.next = null;
  if (buckets[index] === null) {
    buckets[index] = entry;
    return;
  }
  let last = buckets[index];
  while (last.next !== null) last = last.next;
  last.next = entry;
}

function resize() {
  const old = buckets;
  buckets = new Array(old.length * 2).fill(null);
  for (let entry of old) {
    while (entry !== null) {
      const next = entry.next;
      place(entry);
      entry = next;
    }
  }
}

function get(key) {
  const hash = hashCode(key);
  let entry = buckets[hash & (buckets.length - 1)];
  while (entry !== null) {
    if (entry.hash === hash && entry.key === key) {
      return entry.value;
    }
    entry = entry.next;
  }
  return undefined;
}

function set(key, value) {
  const hash = hashCode(key);
  let entry = buckets[hash & (buckets.length - 1)];
  while (entry !== null) {
    if (entry.hash === hash && entry.key === key) {
      entry.value = value;
      return;
    }
    entry = entry.next;
  }
  place({ key, value, hash, next: null });
  size += 1;
  if (size > buckets.length * 0.75) resize();
}

set('tea', 3);
set('rice', 2);
set('egg', 1);
set('cake', 4);
console.log(get('egg'));
```

67 lines. This is the whole program, and the string that the Playground example uses. It is longer than the template's 20 lines, so the code panel shows only **the part that is running**, with the program's real line numbers. This is the approach approved for #273:

| Beats | Lines shown | What | Number of lines | Longest line |
|---|---|---|---|---|
| 1 | 9-10 | the empty table | 2 | 39 characters |
| 2 | 1-7 | `hashCode` | 7 | 48 |
| 3 to 5 | 12-22 | `place` | 11 | 50 |
| 6, 10 | 48-61 | `set` | **14** | 51 |
| 7 to 9 | 24-34 | `resize` | 11 | 49 |
| 11 | 36-46 | `get` | 11 | 51 |

- Every line is shown on some beat, except the calls in lines 63 to 67 and the blank lines between the parts.
- Above the excerpt, a small heading names the call: `set('tea', 3)`, `get('egg')`, and so on. Beats 6 to 10 all happen inside `set('cake', 4)`.
- The panel keeps the height of 14 lines, so the drawing below it does not jump.
- `StoryCodePanel` counts from 1 today and needs one optional prop for the first line number. #273 needs the same prop. The story that is built first adds it.

**One change to the tested program.** In `get`, the `if` and its `return` were on one line of 69 characters, now they are lines 40 to 42. The line that beat 11 marks was cut off in the code panel at most page widths. Nothing else changed, and every check below ran again on the new version.

**A limit:** for a character outside the basic range, such as an emoji, `hashCode` gives another number than Java, because the loop reads such a character as one and uses only its first half. The story's keys are not affected.

### Checked on 2026-12-28

The scripts and logs are in the session's scratchpad, in `run274/spec/`. They ran on this exact code with Node 26.12.1.

- **Every beat's state** is one step of one run in the site's own tracer (`snapshots.log`). Nothing was written by hand.
- **Random check** (`check.log`): 30,000 operations on 200 tables, compared with JavaScript's `Map`, including new values for existing keys. No differences.
- **Hash codes** (`java.log`): Java's own `hashCode()` gives the same numbers for the four keys, for milk, and for the quiz key.
- **During the resize**, `hashCode` was called 0 times, and no entry's stored hash code ever changed.
- **Doubling** (`keys.mjs`): for 200,000 random hash codes and four table sizes, the new bucket was always the old one, or the old one plus the old number of buckets.
- **What if entries were not placed again?** (`variant.log`) A version that only adds four empty buckets returns `undefined` for egg. The other three keys are still found.
- **The site's tracer** runs the program to the end without an error: 172 steps (the limit is 2,000) and at most 6 objects (`trace.log`).

## Regions and entities

- **Array of buckets**: a column of numbered places. Each place holds `null` or a dot where an arrow starts. The array of 4 is always in the left half, and the array of 8 always in the right half.
- **The name above an array** is the variable that holds it. The left one is `buckets` on beats 1 to 6, `old` on beats 7 to 9, and "old array, not used" on beat 10. The right one is `buckets` from beat 7 on.
- **Entry**: a box with two lines, for example `egg: 1` and `100357` (with the word `hash` before the number on a desktop). An arrow leads to the entry in `next`. No arrow means that `next` is `null`.
- **Calculation**: text in the left half, below the four old buckets. The whole text of each beat is in the snapshot table.

### Where an entry stands during the resize

- Each entry is drawn once. It stands in the new array if `buckets` leads to it, and otherwise in the old one. This is a rule on the data, not a list of positions.
- **The old array's places are never emptied by the code.** After beat 8, `old[0]` still holds tea, and after beat 9, `old[1]` still holds rice. The drawing shows this as text in the free space, `→ tea` and `→ rice`, not as an arrow across both arrays. #273 shows the old links of a deleted node in the same way.
- Because `old[0]` leads to tea and tea links to cake, the old array still leads to cake too. The text names only what the place itself holds.

**Two placements on one beat.** Beats 8 and 9 each show two passes of the inner loop. The beat's snapshot is the state after the **second** `place(entry)` has returned:

| Beat | After the first `place` (motion only) | End state, the beat's snapshot |
|---|---|---|
| 8 | New bucket 0 holds tea. `tea.next` is `null`, because `place` clears it. Only the variable `next` holds cake | New bucket 0: tea → cake. Old bucket 1: rice → egg, untouched |
| 9 | New bucket 1 holds rice. `rice.next` is `null`. Only the variable `next` holds egg | New bucket 1: rice. New bucket 5: egg |

- The view moves the first entry, then the second. In between, the second entry stays at its old place, without an arrow leading to it. That is the program's real state there (steps 116 and 138 of the run).
- With reduced motion, and when stepping back, only the end state shows.
- The order of `calculated` in the beat gives the order of the moves.

This departs from the `beat-model` rule that an entity never changes its cell. Entries change place on beats 8 and 9 only, because that is the subject. The rule's 4 × 3 grid becomes two columns of buckets, with at most two entries in a chain.

### Types

The snapshot is the shared one (`src/shared/snapshot`): arrays and entries are heap objects, and the variables are in frames. So the tests can compare every beat with the site's tracer. The story's own file is `src/features/datastructures/utils/whichBucketIsItInNowStory.ts`.

```ts
import type { HeapObject, Snapshot } from '../../../shared/snapshot';

export type ShotId = 'overview' | 'table' | 'resize';
export type Key = 'tea' | 'rice' | 'egg' | 'cake';

/** Object ids: `first` (4 buckets), `second` (8 buckets), and each entry's key. */
export interface StoryBeat extends Snapshot<HeapObject<'array' | 'object'>> {
  id: string;
  title: string;
  caption: string;
  line: number;
  shot: ShotId;
  /** The call that is running. Absent on beat 1. */
  call?: string;
  /** Keys whose bucket number this beat works out, in the program's order. */
  calculated: Key[];
  focus: string[];
}
```

Focus keys: an object (`egg`, `first`) or a slot (`first.1`, `rice.next`).

What the shared types **cannot** express:

- **Where an entry is drawn.** `cell` is one fixed position, so the story leaves it out. `placeOf` derives the place from the links.
- **The calculation.** Slots hold numbers as text. A helper reads them and works out `hash & (length - 1)`.
- **Which array is the table.** The type calls both `array`. The slot `buckets` in the global frame decides.
- **The state between two placements.** A beat has one snapshot. The view derives the step in between from `calculated`.

The shared stack-and-heap view is not used, because it cannot draw a column of buckets with chains. Functions in the global frame are left out of the beats, as are variables that have no value yet.

## Shots

| Shot | Must keep in frame | Used on |
|---|---|---|
| overview | everything | 1, 10, 11 |
| table | the array of 4, its chains, the calculation | 2 to 6 |
| resize | both arrays, all chains, the calculation | 7 to 9 |

The story is 2D only and always shows the whole drawing, so the shot changes nothing on screen. `focus` sets the emphasis. The field stays because the beat model requires it.

## Beats

Each beat is the state **after** its line has run, with these exceptions. On beat 6, the condition on line 60 has been checked, but `resize()` has not been called yet. On beats 8 and 9, line 30 has run twice since the beat before. Beat 10 is on line 60 again, now after `resize()` has returned.

| # | id | Line | Shot | Focus | Title | Caption (≤ 60 words) |
|---|---|---|---|---|---|---|
| 1 | empty-table | 10 | overview | `first` | Four empty buckets | This is a small hash table for teaching. `buckets` is an array with four places, called buckets, numbered 0 to 3. Each one holds `null`, so the table is empty. We will add four keys. The table grows on the way. Which keys that share a bucket end up apart, and why? |
| 2 | hash-code | 6 | table | `first` | First, a hash code | `set('tea', 3)` must choose a bucket. It starts with `hashCode`, which turns the text `'tea'` into the number 114704. The same text always gives the same number. This is not a bucket number yet: the table has only buckets 0 to 3. Nothing has been stored so far. |
| 3 | bucket-number | 16 | table | `first.0`, `tea` | Then, a bucket number | `114704 & 3` gives 0, so tea goes into bucket 0. The 3 is the number of buckets minus one. With four buckets, `& 3` always gives a number from 0 to 3. The entry keeps its hash code, next to its key and its value. |
| 4 | second-key | 16 | table | `first.1`, `rice` | Rice goes into bucket 1 | The same two steps for rice: its hash code is 3500249, and `3500249 & 3` gives 1. Bucket 1 is empty, so the entry goes straight in. Tea and rice are in different buckets. |
| 5 | collision | 21 | table | `first.1`, `rice.next`, `rice`, `egg` | Egg gets the same bucket | `100357 & 3` is 1 as well. Two keys in one bucket are called a collision. Nothing is overwritten: egg joins the chain, and rice now links to it. Look at the hash codes, 3500249 and 100357. They are different, and still give the same bucket. |
| 6 | over-the-limit | 60 | table | `cake`, `tea.next`, `first` | Four entries are too many | Cake gets bucket 0 and joins the chain behind tea. Now the table has 4 entries. Its limit is three quarters of the number of buckets, which is 3. 4 is more than 3, so the condition is true, and `resize` runs next. With more buckets, the chains can stay short. |
| 7 | new-array | 26 | resize | `first`, `second` | A new array with eight buckets | `buckets` is now a new array with eight places, all empty. `old` still leads to the array with the four entries. With eight buckets, the calculation uses `& 7` instead of `& 3`. So `get` may look in a different bucket from now on, and every entry has to be placed again. |
| 8 | stay-together | 30 | resize | `second.0`, `tea`, `cake`, `tea.next` | Tea and cake stay together | The loop places the entries of old bucket 0 again, one at a time. `114704 & 7` is 0, and `3045944 & 7` is 0 too. Both go into new bucket 0 and share a bucket again. More buckets do not always separate two keys. The old array still links to tea. |
| 9 | separate | 30 | resize | `second.1`, `second.5`, `rice`, `egg` | Rice and egg separate | `3500249 & 7` is 1, but `100357 & 7` is 5. In binary, `& 3` keeps the last two digits of a hash code: 01 for both keys. `& 7` keeps three: 001 for rice and 101 for egg. That third digit was always different. Now it counts. |
| 10 | same-hash-codes | 60 | overview | `tea`, `rice`, `egg`, `cake` | No hash code has changed | `resize` has finished, and nothing in the program links to the old array any more. Every entry has the same hash code as before. `resize` read the stored numbers and never called `hashCode`. It worked out only the bucket numbers again, and only egg got a different one. |
| 11 | find-egg | 41 | overview | `second.5`, `egg` | Looking up egg | `get('egg')` works out the hash code again, 100357, and `100357 & 7` leads to bucket 5. The first entry there has the same hash code and then also the same key, so `get` returns its value, 1. Bucket 1 would not have helped: only rice is there now. |

11 beats. Filling the table is beats 1 to 6, the resize is 7 to 10, and the lookup is 11.

### Full snapshots

From `snapshots.log`. `·` is `null`. Hash codes and values never change: tea 114704 and 3, rice 3500249 and 2, egg 100357 and 1, cake 3045944 and 4.

| # | Step | Array of 4 | Array of 8 | `size` | Frames above `global`, with the variables that matter | Calculation text |
|---|---|---|---|---|---|---|
| 1 | 2 | 0 · 1 · 2 · 3 · | | 0 | | |
| 2 | 12 | same | | 0 | `set('tea', 3)`; `hashCode('tea')`: `hash` 114704 | `hashCode('tea')` / `= 114704` |
| 3 | 20 | **0 tea** | | 0 | `set('tea', 3)`; `place`: `entry` tea, `index` 0 | `tea: 114704 & 3 = 0` |
| 4 | 45 | 0 tea, **1 rice** | | 1 | `set('rice', 2)`; `place`: `entry` rice, `index` 1 | `rice: 3500249 & 3 = 1` |
| 5 | 72 | 0 tea, **1 rice → egg** | | 2 | `set('egg', 1)`; `place`: `entry` egg, `index` 1, `last` rice | `egg: 100357 & 3 = 1` |
| 6 | 103 | **0 tea → cake**, 1 rice → egg | | 4 | `set('cake', 4)` | `cake: 3045944 & 3 = 0` / `size 4 > limit 3` |
| 7 | 106 | same, held by `old` | 0 to 7 · | 4 | `set('cake', 4)`; `resize`: `old` | `buckets.length: 4 → 8` / `& 3 → & 7` |
| 8 | 127 | 0 `→ tea`, 1 rice → egg | **0 tea → cake** | 4 | as 7, `entry` cake, `next` null | `tea: 114704 & 7 = 0` / `cake: 3045944 & 7 = 0` |
| 9 | 148 | 0 `→ tea`, 1 `→ rice` | 0 tea → cake, **1 rice, 5 egg** | 4 | as 7, `entry` egg, `next` null | `rice: 3500249 & 7 = 1` / `egg: 100357 & 7 = 5`, and the small table below |
| 10 | 154 | same, nothing leads to it | same | 4 | `set('cake', 4)` | `nothing links to` / `the old array` |
| 11 | 170 | not drawn | same | 4 | `get('egg')`: `hash` 100357, `entry` egg | `egg: 100357 & 7 = 5` / `returns 1` |

- `size` is still the old number on beats 3 to 5, because line 59 runs after `place` has returned. So the drawing shows `size` on beat 6 only.
- The old array is gone from the drawing on beat 11. The story does not say when its memory is freed.
- On beat 9, the calculation has a small table under it, with the heading "last binary digits":

```
      & 3     & 7
rice  01 = 1  001 = 1
egg   01 = 1  101 = 5
```

## Aha beats

| Beat | Naive model it breaks | Helper that proves it |
|---|---|---|
| **#5 `collision`** | "Keys in the same bucket have the same hash code", and "a collision overwrites the first entry" | `chainOf(beat, 'first', 1)` is rice, egg. `hashOf` gives two different numbers, and `bucketFor` gives 1 for both. rice keeps its value |
| **#9 `separate`**, with #8 as its opposite | "A resize separates the keys that shared a bucket", or "a resize only adds empty buckets" | Before: tea and cake share a bucket, and so do rice and egg. After: `placeOf` is still equal for tea and cake, and differs for rice and egg. `lastBinaryDigits(hash, 2)` is equal in both pairs, and with 3 digits it differs only for rice and egg |
| **#10 `same-hash-codes`** | "A resize works out new hash codes" | `hashOf` is the same on beats 6 and 10 for all four keys. `bucketFor` differs only for egg. `getReachable(beat)` contains `second` and all entries, but not `first` |

Helpers, all pure:

- `tableOf(beat)`: the array that `buckets` holds. `oldArrayOf(beat)`: the other one, if the beat has it.
- `chainOf(beat, array, bucket)`: the keys from that place on, following `next`.
- `placeOf(beat, key)`: array, bucket and position. It looks in `tableOf` first, then in the old array.
- `hashOf(beat, key)`, `bucketFor(hash, length)`, `lastBinaryDigits(hash, count)`.
- `calculationText(beat)`: the lines of the calculation, from `calculated` and the stored hash codes.
- `isFocused(beat, key)`. From the shared snapshot: `slotKey`, `getReferences`, `getReachable`.

## What the beat model's tests must prove

Besides the usual checks (11 beats, unique ids, valid lines, existing link targets and focus keys, titles of at most 8 words and captions of at most 60):

1. One test per aha beat, as in the table above.
2. **The model equals the code.** The test traces `STORY_CODE` and finds every beat in order, on the same line, with the same links, values and variables. `tracer/story.test.ts` does this for Stack ↔ Heap. Unreachable objects are left out of the comparison, because a trace keeps showing the old array on beat 11.
3. **Every entry is in its bucket.** For each entry that `buckets` leads to, `placeOf` equals `bucketFor(hashOf, length)`.
4. **Nothing is lost.** On beats 6 to 11, all four entries are drawn exactly once.
5. **Calculations.** Each number in `calculationText`, and each calculation in a caption, equals what the helpers give.
6. **Space.** No chain has more than two entries.
7. **Excerpts.** Every beat's line is inside its excerpt, no excerpt is longer than 14 lines, and each `call` is a call in lines 63 to 67.

## The 2D view on desktop and on a phone

A new view, `WhichBucketIsItInNow2D.tsx`, with its positions in `whichBucketIsItInNowGeometry.ts`. Both layouts are the same picture with other widths: the array of 4 on the left, the array of 8 on the right, and the calculation at the bottom left.

| Units | Desktop | Phone |
|---|---|---|
| `viewBox` | 590 × 360 | 410 × 360 |
| Margin, left and right | 6 | 4 |
| Half for one array | 279 | 194 |
| Gap between the halves | 20 | 14 |
| Bucket number, then the place | 14, then 40 × 36 | 10, then 34 × 36 |
| Arrow from the place, and between entries | 16 and 16 | 14 and 12 |
| Entry box | 92 × 36 | 61 × 36 |
| Second line of a box | `hash 3045944` | `3045944` |
| From one bucket to the next | 42 | 42 |
| Calculation, from one line to the next | 18 | 18 |

- **Text** is 12 units, nothing smaller, in the code font. In Menlo, seven digits need 50.6 units, so they fit a phone's 61-unit box. The widest text, a calculation, needs 151.7 of 194.
- **Arrows** are all horizontal, each inside its own row.
- **The right half is empty on beats 1 to 6.** The new array appears there. So nothing that is already drawn moves or changes size when the resize starts. See approved decision 3.

**Checked by calculation** (`layout.log`), from the snapshots of the run: 13 drawings per layout, which are the 11 beats and the two states between two placements. No box or text overlaps another, every text fits its box, nothing leaves the drawing, and no arrow crosses a box, a text or another arrow. Entries that are on their way from one array to the other were not checked. They pass over the old rows.

**Label size**, with the formulas in `storyLayout.ts`, `inset: 2`, and no fixed height for the viewer box. The story has the full page width, see "What changes on the page". These sizes are **computed, not rendered**:

| Page width | Layout | 12-unit label | Drawing |
|---|---|---|---|
| 360 | phone | 10.0px | 342 × 300px |
| **375** | phone | **10.4px** | **357 × 313px** |
| 390 | phone | 10.9px | 372 × 327px |
| 640 | desktop | 10.0px | 492 × 300px |
| 745 | desktop | 12.1px | 597 × 364px |
| 1024 | desktop | 12.3px | 604 × 369px |
| 1280 | desktop | 17.5px | 860 × 525px |
| 1536 (code beside the drawing) | desktop | 13.9px | 684 × 417px |

`storyLayout.ts` has no formula for 640 to 1023px. There, the page has no sidebar and takes 146px from the width: `sm:px-6` in `App.tsx`, `sm:p-6` in `DataStructuresPage.tsx`, and the story's own padding and border.

Requirements:

1. 12-unit labels are at least 10px at every width in the table. The desktop `viewBox` is 590 wide for this reason, so this story needs no exception between 640 and 745px.
2. The `viewBox` is the same on all 11 beats.
3. On a phone, the whole drawing shows without scrolling inside it. The page does not scroll sideways. Below `sm`: `usePhoneScreen` and `STORY_PHONE_BLEED`.
4. The code may scroll sideways in its own panel. By calculation, the longest line needs 438px. The marked lines need at most 257px, except lines 26 (423px) and 60 (393px).

**Not measured:** text widths in a browser, and whether the drawing and its caption fit on one phone screen. Check both when the view is built, the hash codes in the phone's boxes first.

**Both layouts:**

- What changes on a beat differs by a thicker outline or arrow and by the calculation text, not by colour alone.
- On beat 10, the old array has a dashed outline and the text "old array, not used". Its text keeps a contrast of at least 4.5:1, so the outline and background fade, not the text.
- Motion follows `useReducedMotion`.
- The drawing has `role="img"` and a label with each array's buckets and chains, the hash codes, and the calculation.
- The section shell is the one that the JavaScript stories use, without the 2D/3D switch and without a stored view.

## What changes on the page

**`S/HashTables.tsx`:**

- The two buttons, the "Configuration" box and the "Interactive Hash Table Demo" (lines 46 to 133) go. So do the state in lines 13 to 17 and the imports that only they use (`useState`, `HashTableVisualization`, `CollisionHandling`). The other cards stay.
- **The story stands below the hero, across the full width**, as approved for #273. The main column is two thirds wide from 1024px up, which is too narrow. `SectionLayout` needs one optional prop for it. **The prop is shared with #273**, which introduces it. If this story is built first, its pull request adds the prop as #273 describes it, and #273 uses it.
- The story's intro: "Each box is an entry with its key, its value and its hash code. Watch which bucket each one is in, before and after the table grows."
- Below the story, the takeaway, then this text:
  - "This is a small table for teaching. Real ones use other calculations and limits. Many keep chains, as this one does, but not all. In Python's `dict`, each place in the table holds at most one entry. If a key's place is taken, Python looks at other places, in an order that depends on the hash code. This is called open addressing, or probing."
- Then the Playground link: "Try it in the Playground: step through `set` and `resize`. Then add `set('milk', 5);` before the last line, and see which bucket milk gets."

In that variant, milk (3351579) goes into bucket 3 of the eight, and the table does not grow again: 5 entries, and the limit is 6. The tracer runs it to the end in 197 steps with at most 7 objects.

`SectionPractice` (line 454) stays as it is.

**Deleted:** both files in `src/features/datastructures/components/visualizations/2d/hash/`: `HashTableVisualization.tsx` (508 lines) and `CollisionHandling.tsx` (370 lines). Only this page imports them, and they have no tests. The type `HashTableEntry` in `src/types/datastructures.ts` (lines 191 to 195) is used only by these two files, so it goes too.

What learners lose: choosing a hash function, and trying linear and quadratic probing. The text on probing replaces the second part. The three hash functions are still described in the "Popular Hash Functions" card.

**The Playground** (`src/features/playground/utils/examples.ts`):

- Add an example `which-bucket-is-it-in-now-story`, "Story: Which Bucket Is It in Now?", with `STORY_CODE` itself, the lens `stack-heap`, and this section as its source.
- The Playground draws the arrays and entries as objects on the heap, not as buckets with chains. The link's text must not promise the story's drawing.

**Not changed:** `Sidebar.tsx`, `moduleNavigation.ts`, and the section label, so existing links and quiz references keep working.

**Tests:** the section test holds the label sizes above, the phone `viewBox` below `sm`, and the Playground link. A page test checks that the story, the text on probing and `SectionPractice` show, and that the other cards are still there.

## Checked: does anything else become wrong or break?

- **`src/features/playground/utils/examples.test.ts` breaks** when the example is added. Lines 49, 56, 57 and 75 expect exactly five story examples, and line 80 looks up every story's section in the JavaScript module only. #273 has to change the same lines. The second of the two pull requests expects seven.
- **`src/features/playground/tracer/examples.test.ts`** runs every JavaScript example, so it covers the new one without a change.
- **Quiz.** All 31 questions were searched. None describes the deleted tools. q16 (balanced trees in overloaded buckets) and q30 (average and worst case) agree with the story.
- **Links.** `S/Introduction.tsx:262`, `S/Sets.tsx:102` and `S/BTrees.tsx:404` and `:424` use the section label, which stays. So do the exercises (`src/features/playground/exercises/exercises.ts:64` and `:121`), and the tests in `src/shared/components/practice/`.
- **Python page.** `src/features/python/components/visualizations/2d/DataStructures2D.tsx:159` says that Python uses open addressing. This agrees with the new text.
- **Big-O page.** `src/features/bigo/components/sections/AdvancedConcepts.tsx:290` says that `HashMap` stays O(1) on average because of its load factor. This agrees too.
- **Found on the way, not caused by this story:** q31 references a section "3D Visualizations", which this module does not have.

## Deliberately left out

- Two keys with the same hash code. Such keys never separate. `Aa` and `BB` are an example (both 2112).
- Setting a key that already exists, and looking up a key that is not there. The code handles both.
- Deleting a key. The program has no `delete`.
- What one resize costs, and why adding a key is still fast on average.
- Negative hash codes. `&` still gives a valid bucket number for them.
- Java's extra step, which mixes the hash code before it takes the index, and its trees in long chains. In a real `HashMap`, these four keys have other bucket numbers.
- How linear and quadratic probing work, beyond the text on the page.

## Claim sources

"Report" is `docs/RESEARCH/Understanding Computer Science Data Structures.md`. "Run" is one of the runs under "Checked on 2026-12-28". "Research" is the research for this ticket. "HashMap.java" is [JDK 21.0.8](https://github.com/openjdk/jdk21u/blob/jdk-21.0.8-ga/src/java.base/share/classes/java/util/HashMap.java), "dictobject.c" is [CPython 3.13.3](https://github.com/python/cpython/blob/v3.13.3/Objects/dictobject.c). All were read on 2026-12-28.

| Beat | Claim | Source |
|---|---|---|
| 2 | The formula, and 114704 for tea | [String.hashCode](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/String.html#hashCode()): "s[0]*31^(n-1) + s[1]*31^(n-2) + ... + s[n-1]". Run, and Java itself |
| 2 | The same text always gives the same number | The code uses nothing but the text. Page, line 146: "Same input always produces the same hash value" |
| 3 to 5 | The calculations, and that `& 3` gives 0 to 3 | Run |
| 3 | An entry keeps its hash code. Real tables do this too | Run. HashMap.java, line 282 |
| 5 | Two keys in one bucket are a collision, and a chain holds both | Report, line 70 |
| 5 | Different hash codes, same bucket | Run |
| 6 | The limit, and that growing comes after the entry is in | Decision 2. Run. Java does the same: HashMap.java, line 668, and [HashMap](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/HashMap.html), "default load factor (.75)" |
| 6 | With more buckets, chains can stay short | HashMap documentation: higher load factors "increase the lookup cost". [NIST](https://xlinux.nist.gov/dads/HTML/loadfactor.html): "The higher the load factor, the slower the retrieval" |
| 7 | `get` may look in a different bucket, so entries are placed again | Run: without it, egg is not found |
| 8, 9 | The new buckets, and the state between the placements | Run |
| 8 | More buckets do not always separate two keys | Run |
| 9 | Two and three binary digits decide | Run, for these keys and for 200,000 random numbers. HashMap.java, lines 677 to 679 and 727 |
| 10 | Nothing links to the old array, and no hash code changed | Run: the array is not reachable from any variable, and `hashCode` was called 0 times in `resize` |
| 11 | First the hash code, then the key | The code, line 40. HashMap.java, lines 640 to 641, does the same |
| 11 | Bucket 1 holds only rice, and `get` returns 1 | Run |
| Page | Python has no chains, and looks at other places | dictobject.c, line 1223: "Open addressing is preferred over chaining" |
| Page | At most one entry in a place | dictobject.c, lines 73 to 74: an active slot "holds an active (key, value) pair" |
| Page | The order depends on the hash code | dictobject.c, line 348: "the probe sequence depends (eventually) on every bit in the hash code" |
| Page | "Many keep chains" | HashMap.java, line 648. Research, from V8's source: JavaScript's `Map` in Node does too |
| Prerequisites | Python's limit is two thirds | dictobject.c, line 576 |

## Quiz

Two questions for `quiz-banks/datastructures.quiz.json`. The bank has 31 questions and ends at `datastructures-q31`. #273 adds q32 and q33, so this story's questions keep their numbers even if they are added first. Both are single-choice, `intermediate`, and reference `Hash Tables`, an exact label in `moduleNavigation.ts`. They use none of the story's keys.

**datastructures-q34**

- Scenario: "A hash table has 4 buckets and keeps a chain in each bucket. The two different keys `pen` and `desk` are in the same bucket."
- Prompt: "What does this alone say about their hash codes?"
- Options:
  1. "They are equal, because the keys are in the same bucket"
  2. **"They lead to the same bucket number in this table, but they can be different"** (correct, index 1)
  3. "They must be different, because the table keeps two entries"
  4. "One of them was changed when the second key was added"
- Explanation: "The table works out the bucket number from the hash code and the number of buckets. Different hash codes can give the same bucket number. With the formula of Java's `String.hashCode`, `pen` is 110873 and `desk` is 3079833, and `& 3` gives 1 for both. Two keys can also have equal hash codes. The table then keeps both entries, because it compares the keys too. Adding a key never changes the hash code of another."
- Tags: `hash-tables`, `collisions`, `hash-code`

**datastructures-q35**

- Scenario: "A hash table works out the bucket number as `hash & (number of buckets - 1)`. It has 4 buckets. The key `jam` has the hash code 104982 and is in bucket 2. Then the table doubles to 8 buckets."
- Prompt: "In which bucket is `jam` now? For a positive hash code, `& 7` gives the remainder after dividing by 8."
- Options:
  1. "Bucket 2, because its hash code has not changed"
  2. "Bucket 4, because all bucket numbers double"
  3. **"Bucket 6"** (correct, index 2)
  4. "Bucket 0, because the new array starts empty and fills from the front"
- Explanation: "104982 & 7 is 6, because 104982 = 8 × 13122 + 6. The hash code is the same, but the bucket number also depends on the number of buckets. When a table like this doubles from 4 to 8, a key from bucket 2 goes to bucket 2 or to bucket 2 + 4 = 6."
- Tags: `hash-tables`, `resizing`, `load-factor`

All numbers in both questions come from a run (`keys.mjs`), and Java gives the same hash code for `jam`.

## UNSOURCED

- Until the corrections pull request adds the proposed text, beats 2, 3 and 6 to 11 are outside the report. They rest on the run and on the sources above.
- How common the wrong ideas under "Aha beats" are. They are not measured.

## Approved decisions

The owner approved these with the spec on 2026-12-28:

1. **Beat 9 shows the last binary digits**, in the caption and in the small table of three lines, on this beat only. The bucket numbers 1 and 5 alone don't explain *why* the two keys separate, and that is the question of the story.
2. **The old array's links show as text (`→ tea`) after an entry has moved.** The program never empties the old places, so hiding the links would be wrong. Arrows would run across both arrays. #273 shows a deleted node's links in the same way.
3. **The right half of the drawing is empty on beats 1 to 6.** So during the resize only the entries move, and nothing that is already drawn changes size.
