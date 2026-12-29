# Only one loop. Why does it get so slow?

- Module / section: bigo › Common Complexities
- Story id: `only-one-loop`
- Question: Only one loop. Why does it get so slow?
- Sources: `docs/RESEARCH/Big-O Notation_ Visualization and Optimization.md` › 1.3 (the rules), 2.5 (quadratic time), 3.1 (how to analyze a function) and 3.2 (hash tables). Four of its sentences contradict the story and are corrected first, see "Prerequisites". Runs of the story's code, the ECMAScript standard and NIST's definitions supply the rest, see "Claim sources". Quiz: supports `bigo-q02`, `bigo-q15` and `bigo-q20`; two new questions, `bigo-q32` and `bigo-q33`.
- Status: approved by the owner on 2026-12-29
- Ticket: #284

## Decided by the owner

1. **Focus "The hidden loop".** Two functions with one `for` loop each check whether a name is on a list twice. `seen.includes(name)` is a loop too, so one of them is O(n²). The other asks a Set. The title is "Only one loop. Why does it get so slow?"
2. **Example "4 names, then 8".** Ana, Ben, Cleo and Dan step by step, all different. Then 8 names, in one beat per function, a table for 4, 8, 16 and 32, and one early stop at the end. The page says "about four times". The real factors are 4.67, 4.29 and 4.13, and they get closer to 4.
3. **The drawing is "Names and a grid".** The code stands beside it with the current line marked. It shows the names with the current one marked, what `seen` holds (a list or a Set), and one square for each comparison that ran. There is one row per name, so the squares form a triangle. The Set version has one square per name. Two counters, comparisons and lookups, always stand in the same place. The table comes near the end. No chart and no curve.
4. **2D only.**
5. The story **stands above the class buttons** on Common Complexities. It replaces the cards "Visualization" and "Interactive Demo" of all six classes. The six buttons, each class's comparison and real example, the slider, the comparison of all six classes and the tables stay. The unused file `TurtleMetaphor.tsx` goes too.
6. **Two quiz questions**: `bigo-q32` on copying a list in a loop, and `bigo-q33` on the best case of a search.
7. **One Big-O corrections pull request comes first**, with all 76 corrections that remain. These are the 80 of the research without C1, C2, C6 and C7, which are in the cards that go. With this spec, the owner added X1 to X3 and the deletion of the hidden page, see approved decisions 2 and 3.

The owner also approved the outline: the 11 beats below, in this order. The page also says that a comparison and a lookup are different kinds of work, that a lookup in a Set is fast on average and not always, and that it counts and gives no times. Below the story stand a Playground link with the written-out loop and a link to the exercise "Contains Duplicate". The owner knows that the story shows that exercise's solution.

**The takeaway**, shown under the story (approved with this spec, approved decision 1): "Count the work, not the `for` loops. `includes` goes through the list, so one loop with `includes` inside is O(n²) in the worst case. The same loop with a Set is O(n) on average."

## Prerequisites

The corrections pull request (decision 7) is merged before the story is built. All lines were checked against `origin/main` at 41308fb. `S/` is `src/features/bigo/components/sections/`, `V/` is `src/features/bigo/components/visualizations/2d/`. Page text is shown as a visitor reads it, without HTML tags.

**How to read the tables.** The ids are those of the research. **★** marks a text that the story would contradict: 20 of the 76. The last column says how sure the correction is:

- **Run**: I ran the new code, or the counts behind the new text (`facts.mjs`, `check.mjs`), or the research did, and then it says so.
- **Doc**: a named source says it.
- **Read**: it follows from reading the code. It wasn't run.

X1 to X3 aren't in the research. I found them while checking, and they go into the same pull request (approved decision 3).

### New shared code

Two small files, each with a test. The tools and pages below use them.

**Sample 1**, `src/features/bigo/utils/operationCounts.ts`:

```ts
const SUPERSCRIPT = '⁰¹²³⁴⁵⁶⁷⁸⁹';

/** 2^n as a text: exact up to n = 30, then "more than" the power of ten below it. */
export function powerOfTwoText(n: number): string {
  if (n <= 30) return (2 ** n).toLocaleString('en-US');
  const exponent = String(Math.floor(n * Math.log10(2)));
  return `more than 10${exponent.replace(/\d/g, (digit) => SUPERSCRIPT[Number(digit)])}`;
}

/** The most elements that a binary search looks at. */
export const binarySearchLooks = (n: number): number => Math.floor(Math.log2(n)) + 1;

/** The most comparisons that a merge sort makes if it always halves the list. */
export function mergeSortComparisons(n: number): number {
  const levels = Math.ceil(Math.log2(n));
  return n * levels - 2 ** levels + 1;
}

export interface OperationCount {
  value: number;
  text: string;
}

/** What one of the tools' algorithms does for n elements: counted, never timed. */
export function countOperations(algorithm: string, n: number): OperationCount {
  const count = (value: number, unit: string): OperationCount => ({
    value,
    text: `${value.toLocaleString('en-US')} ${unit}`,
  });
  switch (algorithm) {
    case 'Linear Search':
      return count(n, 'looks at most');
    case 'Binary Search':
      return count(binarySearchLooks(n), 'looks at most');
    case 'Bubble Sort':
      return count((n * (n - 1)) / 2, 'comparisons');
    case 'Merge Sort':
      return count(mergeSortComparisons(n), 'comparisons at most');
    case 'Hash Table Lookup':
      return count(1, 'lookup');
    case 'Power Set Generation':
      return { value: 2 ** n, text: `${powerOfTwoText(n)} subsets` };
    default:
      throw new Error(`No count for ${algorithm}`);
  }
}
```

**Sample 2**, `src/features/bigo/utils/bigONotation.ts`:

```ts
const POWERS: Record<string, string> = { '²': '^2', '³': '^3', ⁿ: '^n' };

/** One spelling for an answer: "O(n^2)" equals "O(n²)", and "O(n*W)" equals "O(nW)". */
const normalize = (answer: string): string =>
  answer
    .toLowerCase()
    .replace(/[²³ⁿ]/g, (sign) => POWERS[sign])
    .replace(/[\s*×·]/g, '');

export const isSameBigO = (a: string, b: string): boolean => normalize(a) === normalize(b);
```

### `S/CommonComplexities.tsx`

| Id | Line | Current text | New text | Source |
|---|---|---|---|---|
| C8 | 199 | "Solving the traveling salesman problem with brute force" | "Trying every subset of n items" | Run (research): 5 cities have 120 orders, which is n!. The report says factorial too, line 99 |
| X1 | 390 | `Math.ceil(Math.log2(demoInput))` | `binarySearchLooks(demoInput)` | Run: for n = 1, the page shows 0, and a binary search looks at 1 element. For n = 64, it shows 6, and the most is 7. This is the formula of C7, which also stands in the comparison below the slider |
| X1 | 396 | `demoInput * Math.ceil(Math.log2(demoInput))` | `demoInput * binarySearchLooks(demoInput)` | The same: today it shows 0 for n = 1 |
| C9 | 402, 417 | `Math.pow(2, Math.min(demoInput, 20))`; `{operations.toLocaleString()}` | `2 ** demoInput`; `{complexity.bigO === 'O(2^n)' ? powerOfTwoText(demoInput) : operations.toLocaleString()}` | Run: at n = 100, the page shows 1,048,576. The new text is "more than 10³⁰" |
| X1 | 424 | A new line after this one, below the six cards | "Each number is one example of its class. For O(log n), it is the most looks of a binary search. For O(n log n), it is n times that. For O(n²), it is n × n." | Read: the page doesn't say what its numbers count |
| C10 | 461-462, 494, 497 | `Math.pow(2, 26)`, `Math.pow(2, 36)`; `'∞'` | `Infinity` for both; `'No practical limit'` | Run: at 10⁸ operations per second, log₂ n reaches the limit only at n = 2^(10⁸) |
| C11 | 467 | `3.6e9` | `3.6e11` | Run: 10⁸ × 3600 |
| C12 | 472 | `2e8` | `1.08e10` | Run: n log₂ n = 3.6 × 10¹¹ at n = 10,800,938,300 |
| C13 ★ | 477 | `60000` | `600000` | Run: √(3.6 × 10¹¹) |
| C14 | 482 | `36` | `38` | Run: log₂(3.6 × 10¹¹) = 38.4 |
| C15 | 524 | "Hash Table Lookup:" | "Hash Table Lookup (on average):" | Doc: [ECMA-262](https://tc39.es/ecma262/multipage/keyed-collections.html) promises an average only |
| C16 | 541 | "Binary Search Tree: Insert/lookup/delete operations" | "Binary Search Tree, if it is balanced: Insert/lookup/delete operations" | Doc: [algs4 3.2](https://algs4.cs.princeton.edu/32bst/), the time follows the height |
| C17 | 559 | "String Operations: Length, substring search" | "Searching a text: Finding one character" | Read: the length is stored. A simple search for a longer text is O(n·m) |
| C8 | 601 | "TSP Brute Force: Try all possible routes" | "Power Set: List every subset of n items" | As line 199. The list names O(2^n), and routes are O(n!) |
| L1 | 643, 652, 767 | `console.log('Navigate to Algorithm Analysis')`, `console.log('Navigate to Real-World Applications')` | `openBigOSection('Algorithm Analysis')` in 643 and 767, `openBigOSection('Real-World Applications')` in 652 | Read |
| C5 ★ | 717 | "Constants matter:" | "Constants are dropped:" | Doc: [NIST, big-O](https://xlinux.nist.gov/dads/HTML/bigOnotation.html) |
| C3 ★ | 735-736 | "Single loop", "Usually O(n)" | "Single loop, constant work inside", "O(n)" | Run: one loop with `includes` makes n(n − 1)/2 comparisons |
| C4 | 743-744 | "Nested loops", "Typically O(n²)" | "Two nested loops over n, constant work inside", "O(n²)" | Run: an inner loop with 64 turns makes 64n, which is O(n) |

### `S/CoreConcepts.tsx`

| Id | Line | Current text | New text | Source |
|---|---|---|---|---|
| C8 | 103 | "Solving the traveling salesman problem with brute force" | "Trying every subset of n items" | As above |
| C18 ★ | 163-165 | "Big-O notation describes the worst-case asymptotic behavior of a function. It provides an upper bound on the growth rate of an algorithm's running time or space usage." | "Big-O notation gives an upper bound on how a function grows. The function can be the worst case, the best case or the average case of an algorithm's time or space." | Doc: [NIST, big-O](https://xlinux.nist.gov/dads/HTML/bigOnotation.html). The definition doesn't mention inputs |
| C18 ★ | 179 | "Worst-case analysis" | "Not the same as the worst case" | The same |
| C19 ★ | 205-207 | "Big-Omega notation describes the best-case asymptotic behavior of a function. It provides a lower bound on the growth rate of an algorithm's running time or space usage." | "Big-Omega notation gives a lower bound on how a function grows. The function can be the worst case, the best case or the average case of an algorithm's time or space." | Doc: [NIST, Ω](https://xlinux.nist.gov/dads/HTML/omegaCapital.html) |
| C19 ★ | 221 | "Best-case analysis" | "Not the same as the best case" | The same |
| C22 | 311 | "⊆" | "=" | Doc: [NIST, Θ](https://xlinux.nist.gov/dads/HTML/theta.html). Θ is both bounds together, so the two sets are equal |
| C20 ★ | 333-335, 345-347, 357-359 | "O(notation)"; "Ω(notation)"; "Often Θ(notation)" | Remove the three boxes. New line below the three cards: "A case picks the inputs. O, Ω and Θ then bound how its cost grows. So each case can be described with each of the three." | Doc: NIST, as C18 |
| C21 | 355 | "The expected time/space an algorithm takes over all possible inputs" | "The expected time/space an algorithm takes over all possible inputs. It depends on how likely each input is" | Doc: [NIST, average case](https://xlinux.nist.gov/dads/HTML/averagecase.html) |
| C25 | 456-457 | "Recursive algorithms create call trees. Each level multiplies the work of the previous level." | "Recursive algorithms create call trees. Add up the work of all calls." | Read: in merge sort, each level does about the same work |
| C8 | 600-601 | "Subset sum, traveling salesman (brute force)" | "Subset sum, power set (brute force)" | As above |
| X1 | 641, 647 | `Math.round(Math.log2(n))` | `binarySearchLooks(n)` | Run: for n = 10, this table shows 3 and 30, and Common Complexities shows 4 and 40. With one formula, both show 4 and 40 |
| C24 | 653 | `{Math.pow(2, Math.min(n, 20))}` | `{powerOfTwoText(n)}`, without the comment "Cap at 2^20 for display" | Run: at n = 10,000, the table shows n² as larger than 2^n. The new texts are "1,024", "more than 10³⁰", "more than 10³⁰¹" and "more than 10³⁰¹⁰" |
| X1 | 661 | "Operations required for different input sizes and complexity classes" | "Example counts for each class. O(log n) is the most looks of a binary search, and O(n log n) is n times that" | Read |
| L2 | 707, 716, 837 | `console.log('Navigate to Common Complexities')`, `console.log('Navigate to Algorithm Analysis')` | `openBigOSection('Common Complexities')` in 707 and 837, `openBigOSection('Algorithm Analysis')` in 716 | Read |
| C23 ★ | 738, 741 | "Upper bound (worst case)"; "Lower bound (best case)" | "Upper bound"; "Lower bound" | As C18 |

### `S/Introduction.tsx`

| Id | Line | Current text | New text | Source |
|---|---|---|---|---|
| T4 ★ | 52 | "Performance Profiling" | "Growth by Size" | The tool no longer shows times |
| C30 | 67-75 | "Algorithms Analyzed", "Performance Insights", "Learning Hours Saved" | Remove the whole `StatsGrid` and its import | Read: nothing supports 50+, 1000+ and 100+. One card would be left, and the page names the classes in its sidebar |
| C29 | 72 | `{ label: 'Complexity Classes', value: '7' },` | Goes with the grid | Read: the module has six |
| T4 ★ | 86-88 | "Compare algorithms side-by-side, profile performance across input sizes, and explore visual metaphors that make complexity intuitive." | "Compare the counts of algorithms side by side, see how one of them grows with the input, and explore visual metaphors that make complexity intuitive." | As line 52 |
| T2 ★ | 93-101 | `isActive={true}`, `onComparisonComplete={(result) => {` | `<AlgorithmComparer inputSize={100} />` | See "The two tools on the Introduction" |
| T4 ★ | 105-114 | `isActive={true}`, `onProfileComplete={(data) => {` | `<PerformanceProfiler inputSizes={[10, 50, 100, 500, 1000]} />` | The same |
| C29 | 165 | "Explore the seven essential complexity classes with interactive metaphors." | "Explore six common complexity classes, and find a loop that hides in one line." | Read |
| C27 | 224-225 | "A linear search that works fine with 100 items becomes unusable with 1 million items." | "A linear search needs up to 100 looks for 100 items, and up to 1 million for 1 million items." | Run (research): 1 million took 0.48 ms, which isn't unusable |
| C28 | 243-244 | "O(n log n) sorting algorithms handle millions of items efficiently, while O(n²) sorts struggle with thousands." | "O(n log n) sorting algorithms handle millions of items efficiently, while O(n²) sorts become slow much earlier." | Run (research): the page's bubble sort took 14 ms for 5,000 items and 81 ms for 10,000 |
| C26 ★ | 261 | "Big-O measures worst-case performance" | "Big-O gives an upper bound on growth" | As C18 |

### `S/AlgorithmAnalysis.tsx`

| Id | Line | Current text | New text | Source |
|---|---|---|---|---|
| C33 | 104 | `while (left <= right) // log₂(n) iterations` | `while (left <= right) // at most ⌊log₂ n⌋ + 1 iterations` | Run: true for every n from 1 to 3000 |
| C33 | 110 | "Always O(log n) regardless of element position" | "Worst case: O(log n). Best case: O(1), when the middle element is the target" | Run: 1 look at best, 7 at most for 100 |
| C32 | 142 | "Inner loop runs approximately n times per outer iteration" | "The inner loop runs n-1 times at first, then one time less in each round" | Read, and Run: 4950 comparisons for 100 items |
| C32 | 143 | `for (let j = 0; j < arr.length - i - 1; j++) // Inner: ~n times` | `for (let j = 0; j < arr.length - i - 1; j++) // Inner: n-i-1 times` | The same. Line 137 says it too |
| C31 ★ | 149 | "Always O(n²) - quadratic time" | "Always n(n-1)/2 comparisons, so Θ(n²)" | Run: 4950 for 100 items, sorted and reversed |
| C31 ★ | 150 | `// Best case: O(n) - already sorted\n// Worst case: O(n²) - reverse sorted` | `// Sorted or reversed: the same number of comparisons\n// This code never stops early` | The same |
| C43 ★ | 408-410 | "algorithm A does 100 operations for each element and algorithm B does one operation for each pair of elements. At n = 10 the O(n²) algorithm is ten times faster." | "algorithm A does 100 operations for each element and algorithm B does n operations for each element. At n = 10 the O(n²) algorithm does a tenth of the operations." | Run: 10 elements have 45 pairs, not 100. The table counts operations, not time |
| L3 | 563, 698 | `console.log('Navigate to Real-World Applications')` | `openBigOSection('Real-World Applications')` | Read |
| C34 ★ | 627-628 | "Single loop", "Usually O(n)" | "Single loop, constant work inside", "O(n)" | As C3 |
| C35 | 676 | "Recursion: Call tree height" | "Recursion: Add up the work of all calls" | Run: `fibonacci(20)` makes 21,891 calls at a depth of 20 |

`AlgorithmAnalysis.test.tsx` stays green: it checks none of these texts.

### `S/RealWorldApplications.tsx`

| Id | Line | Current text | New text | Source |
|---|---|---|---|---|
| C36 | 50-51 | "O(n²) always"; "Educational purposes, nearly sorted data" | "O(n²), or O(n) on sorted data if it stops early"; "Educational purposes" | Doc: [NIST, bubble sort](https://xlinux.nist.gov/dads/HTML/bubblesort.html), "until no swaps are done" |
| C38 | 64 | "A database needs to sort 1 million customer records by purchase history. Quick sort is chosen for its speed, but with a random pivot to avoid worst-case performance." | "Suppose a database has to sort 1 million customer records by purchase history. A quick sort would be fast, and a random pivot makes its worst case very unlikely." | Read: no source for a real case |
| C38 | 116 | "A search engine indexes billions of web pages. Binary search is used on sorted indexes, while hash tables provide O(1) lookups for frequently accessed data." | "Suppose a search engine has a sorted index of web pages. A binary search finds an entry in O(log n), and a hash table finds the most wanted ones in O(1) on average." | The same |
| C37 | 163 | "O(log n) operations" | "O(log n) if balanced, O(n) worst" | Doc: [algs4 3.2](https://algs4.cs.princeton.edu/32bst/) |
| C38 | 170 | "A social media platform stores user relationships. Hash tables provide O(1) user lookups, while graphs with adjacency lists efficiently represent friend connections." | "Suppose a social media platform stores who is connected to whom. A hash table finds a user in O(1) on average, and an adjacency list holds each user's connections." | The same. The research missed this one |
| C38 | 222 | "A financial trading system processes millions of transactions per second. O(n²) algorithms are replaced with O(n) or O(n log n) solutions to handle the volume." | "Suppose a trading system gets more transactions every year. With an O(n) or O(n log n) algorithm in place of an O(n²) one, the work grows much more slowly than the square of the volume." | The same |

### `S/CodingChallenges.tsx`

| Id | Line | Current text | New text | Source |
|---|---|---|---|---|
| C39 | 326-331 | `const timeCorrect =`, `const spaceCorrect =` | `const timeCorrect = isSameBigO(userAnswer.timeComplexity, currentChallenge.correctTimeComplexity);` and the same for space | Run: today "O(n^2)", "O(2^n)" and "O(n*W)" count as wrong |
| C39 | 550-551, 559-560 | `userAnswer.timeComplexity.toLowerCase()`; `userAnswer.spaceComplexity.toLowerCase()` | `{isSameBigO(userAnswer.timeComplexity, currentChallenge.correctTimeComplexity) ? (` and the same for space | The same |
| C41 | 400 | "Best Streak" | "Current Streak" | Read: no best value is stored |
| C40 | 603, 620-628 | `md:grid-cols-3`; "Accuracy", "Correct answers ratio" | `md:grid-cols-2`; remove the card | Read: it is points divided by the number of challenges × 20, not a share of right answers |
| L5 | 644 | "Advanced Topics" | "Advanced Concepts" | Read: line 647 opens Advanced Concepts |
| C41 | 723-725 | "Streak bonus: Consecutive correct answers" | Remove the line | Read: no bonus is added |

ADR 0005 (decision 10) keeps the score and the streak of this page on purpose, so they stay.

### `S/AdvancedConcepts.tsx`

| Id | Line | Current text | New text | Source |
|---|---|---|---|---|
| C42 | 271 | "NP-Hard: At least as hard as NP-complete" | "NP-Hard: At least as hard as every problem in NP" | Read, from [NIST, NP-complete](https://xlinux.nist.gov/dads/HTML/npcomplete.html) |
| L4 | 320, 329, 338 | `console.log('Navigate to Core Concepts')`, `console.log('Navigate to Algorithm Analysis')`, `console.log('Navigate to Practice Challenges')` | `openBigOSection('Core Concepts')`, `openBigOSection('Algorithm Analysis')`, `openBigOSection('Practice Challenges')` | Read |
| L4 | 424-426 | "Continue your journey into the depths of computational complexity theory."; "Explore More"; `console.log('Continue advanced learning')` | "Find the time and space complexity of eight short programs."; "Open Practice Challenges"; `openBigOSection('Practice Challenges')` | Read: the button names no target. The page has eight challenges |

`openBigOSection` comes from `src/features/bigo/utils/sectionNavigation.ts`. `CommonComplexities`, `CoreConcepts`, `AlgorithmAnalysis` and `AdvancedConcepts` need the import.

### The two tools on the Introduction

**The fault.** `AlgorithmComparer` and `PerformanceProfiler` run no algorithm. Each waits with `setTimeout` for a length of time that somebody chose, and then shows the wait as "ms". At n = 1000, the comparer shows 2003 ms for bubble sort and 10,011 ms for merge sort, and names merge sort the winner (Run, research).

| Id | Line | Current text | New text | Source |
|---|---|---|---|---|
| T1 | `V/interactive/AlgorithmComparer.tsx`, 25 | `['linear', 'binary']` | `['linearsearch', 'binarysearch']` | Run (research): the ids match no algorithm, so the tool starts empty |
| X3 | `V/interactive/AlgorithmComparer.tsx`, 70 | "Constant time key-value access" | "Key-value access, constant time on average" | Doc: ECMA-262, as C15 |
| T2 ★ | `V/interactive/AlgorithmComparer.tsx`, 101, 338 | `setTimeout(resolve, 1 / animationSpeed)`; `{result.time.toFixed(1)}ms` | Remove. The behaviour is below | Run (research) |
| T5 ★ | `V/interactive/AlgorithmComparer.tsx`, 120 | `operations = size * size;` | `countOperations('Bubble Sort', n)` | Run: 499,500 for n = 1000, not 1,000,000 |
| T3 | `V/interactive/AlgorithmComparer.tsx`, 218-223 | `// Auto-run comparison when component becomes active` | Remove. The counts are worked out while drawing | Run (research): 3 runs in 30 s without a click |
| X3 | `V/interactive/PerformanceProfiler.tsx`, 76 | "Constant time key-value access" | "Key-value access, constant time on average" | As above |
| T4 ★ | `V/interactive/PerformanceProfiler.tsx`, 104, 374-386, 412-418, 432, 438 | `setTimeout(resolve, 1 / animationSpeed)`; `{/* Time line (dashed) */}`; "Time (ms)"; "Time (ms)"; `{point.timeMs.toFixed(1)}` | Remove. The behaviour is below | Read: the same code as T2 |
| T5 ★ | `V/interactive/PerformanceProfiler.tsx`, 123 | `operations = size * size;` | `countOperations('Bubble Sort', n)` | As above |

**What both have in common after the change:**

- No timer, no effect, no `async`, no "Run" button, no progress layer. The numbers come from `countOperations` during the render, so each change shows at once.
- The props `isActive`, `animationSpeed`, `interactive` and the callbacks go. `inputSize`, `inputSizes` and `className` stay. `showGraph` goes too, because the graph always shows. `algorithm` and `onAlgorithmChange` go because nobody passes them.
- The fixed height `h-96` and the `absolute` positions go. The parts stand below each other in normal flow, so nothing covers anything.
- The lists of six algorithms stay as they are, apart from X3.

**`AlgorithmComparer`, from top to bottom:**

| Part | Text and behaviour |
|---|---|
| Heading | "Algorithm Comparison", below it "Count the operations for the same n, side by side" |
| Slider | "Input Size: 100", from 10 to 1000 in steps of 10, as today |
| Buttons | "Select Algorithms to Compare:" and the six buttons, as today, with `aria-pressed`. Linear Search and Binary Search are selected at the start |
| Results | Heading "Operations for n = 100:". One row per selected algorithm, in the order of the buttons: name, class, and `countOperations(name, n).text`, for example "7 looks at most" |
| Sentence, with two or more selected | "Fewest here: Binary Search, with 7 looks at most. The units differ, so watch how each number grows when you move the slider." |
| Instead of it, with fewer than two | "Select at least two algorithms to compare them." |

The fewest is never a tie: for every n from 10 to 1000, the order is Hash Table Lookup, Binary Search, Linear Search, Merge Sort, Bubble Sort, Power Set Generation (Run). The green box "🏆 Winner!" and the button "Clear Results" go.

**`PerformanceProfiler`, from top to bottom:**

| Part | Text and behaviour |
|---|---|
| Heading | "Growth by Input Size", below it "See how the operations of one algorithm grow with n" |
| Select | "Select Algorithm:", as today, without "Choose algorithm...". Linear Search is selected at the start |
| Info | Name, description, "Time: O(n)" and "Space: O(1)", as today |
| Graph | One solid line with a dot at each of the sizes 10, 50, 100, 500 and 1000. The axes are "Operations" and "Input Size". The `svg` gets `viewBox="0 0 600 300"` and the full width in place of a fixed width. No legend |
| Below the graph | "Only the dots are counted. The line connects them." |
| Table | "Size", "Operations", "Complexity", with one row per size. The operations are `countOperations(name, size).text` |

| Counts to test | n = 10 | n = 100 | n = 1000 |
|---|---|---|---|
| Linear Search | 10 looks at most | 100 looks at most | 1,000 looks at most |
| Binary Search | 4 looks at most | 7 looks at most | 10 looks at most |
| Bubble Sort | 45 comparisons | 4,950 comparisons | 499,500 comparisons |
| Merge Sort | 25 comparisons at most | 573 comparisons at most | 8,977 comparisons at most |
| Hash Table Lookup | 1 lookup | 1 lookup | 1 lookup |
| Power Set Generation | 1,024 subsets | more than 10³⁰ subsets | more than 10³⁰¹ subsets |

Two new tests, one per tool: the counts above, the sentence for fewer than two, that no text contains "ms", and that a change shows without a click on a run button.

### The other tools

| Id | Line | Current text | New text | Source |
|---|---|---|---|---|
| T6 | `V/metaphors/LibrarianMetaphor.tsx`, 45 | `takes ~${Math.ceil(Math.log2(inputSize))} steps` | `takes at most ${binarySearchLooks(inputSize)} steps` | Run, as X1. No page shows this text today, because nobody passes `onComplexityCalculated` |
| T7 | `V/metaphors/DynamicArrayVisualization.tsx`, 152-153, 162 | `const cost = i + 1 <= capacity / 2 ? 1 : capacity / 2;`; `Math.min(cost * 10, 40)` | Sample 3 below | Run: the appends that copy cost 5, 9 and 17, and all others cost 1. Read: today, every bar in the newer half is red |
| T9 | `V/metaphors/UnionFindVisualization.tsx`, 93 | `node.id === rootA ? { ...node, parent: rootA } : node` | `node.id === rootA ? { ...node, parent: rootB } : node` | Read: today, line 93 changes nothing. It stays hidden, because T8 keeps all ranks at 0. Run: with both new texts, 300 random series of unions are right |
| T8 | `V/metaphors/UnionFindVisualization.tsx`, 97-101 | `node.id === rootB ? { ...node, parent: rootA, rank: node.rank + 1 } : node` | Sample 4 below | Read: today, the set that goes gets the higher rank. The new code ran with T9 |
| T11 | `V/metaphors/TSPVisualization.tsx`, 74-85, 309 | `if (!bestPath \|\| distance < bestPath.distance) {`; `'(Optimal)'` | Sample 5 below. In line 309, `isRunning ? '(best so far)' : '(Optimal)'` | Read: `bestPath` keeps its old value in the loop, so each route replaces the best one. With the page's five cities, the last route is a best one by luck. Run: the new loop finds the shortest route for 30 random sets of cities |
| T10 | `V/metaphors/TSPVisualization.tsx`, 316-317 | "TSP grows exponentially with city count. For"; "possible routes to check!" | Sample 6 below | Run: 5 cities have 12 round trips and 120 orders. Today it says 10 |
| T12 | `V/casestudies/SocialFeedVisualization.tsx`, 149 | `// O(1) - just sort by timestamp` | `// The score is the timestamp` | Read: line 209 sorts for every option |
| T12 | `V/casestudies/SocialFeedVisualization.tsx`, 182, 188, 194, 200 | `complexity: 'O(1)',`; `complexity: 'O(n)',` | `complexity: 'O(n log n)',` in all four | Read: n scores, then a sort |
| T12 | `V/casestudies/SocialFeedVisualization.tsx`, 333, 337 | "O(1) Chronological:"; "O(n) Engagement:" | "Chronological:"; "Engagement:" | The same |
| T13 | `V/casestudies/SocialFeedVisualization.tsx`, 342-348 | "Facebook processes 100+ billion feed ranking decisions daily. A 10ms improvement in ranking algorithm = 1 million CPU hours saved per day!" | Remove the box | Read: no source. 10¹¹ × 10 ms are also only 278,000 hours |
| T14 | `V/casestudies/NetworkRoutingVisualization.tsx`, 143, 158 | `// O((V+E)log V) - Dijkstra's algorithm`; `// Priority queue operations` | `// O(V²) - Dijkstra's algorithm, scanning for the nearest node`; `// One scan for the nearest node` | Read: lines 160 to 168 look at every unvisited node |
| T14 | `V/casestudies/NetworkRoutingVisualization.tsx`, 203 | "Priority queue based shortest path" | "Shortest path, always from the nearest node" | The same |
| T14 | `V/casestudies/NetworkRoutingVisualization.tsx`, 484 | "From O(n!) brute force to O((V+E)log V) optimized routing" | "From O(n!) brute force to Dijkstra's algorithm, O(V²) in this simple version" | The same. The research missed this line |
| T14 | `V/casestudies/NetworkRoutingVisualization.tsx`, 583-584 | "O((V+E)log V) - priority queue, finds shortest path" | "O(V²) here, because it scans all nodes for the nearest one. A priority queue makes it O((V+E) log V)" | The same |
| X2 | `V/casestudies/NetworkRoutingVisualization.tsx`, 532, 544 | "Algorithm Performance:"; `${result.time}ms` | "Estimated work, in made-up units:"; `${result.time} units` | Read: the code adds 5 per node and 3 per update. Nothing is timed, as in T2 |
| T15 | `V/casestudies/SearchEngineVisualization.tsx`, 302 | "From O(n²) brute force to O(k) inverted index lookups" | "From reading every document to one index lookup per search word" | Read: the scan reads all words of every document, once per search word. That is neither n² nor n·m with the page's letters |
| X2 | `V/casestudies/SearchEngineVisualization.tsx`, 330, 342 | "Search Performance:"; `${result.time}ms` | "Estimated work, in made-up units:"; `${result.time} units` | Read, as above |
| T16 | `V/casestudies/SearchEngineVisualization.tsx`, 391-397 | "Google processes 3.5 billion searches daily. Inverted indexes reduce search from hours to milliseconds - enabling the modern web!" | Remove the box | Read: no source |

**Sample 3**, `DynamicArrayVisualization.tsx`. A new state holds the real cost of each append, in order:

```tsx
const [costs, setCosts] = useState<number[]>([]);
```

| After line | New line |
|---|---|
| 38 | `setCosts([1, 1, 1]);` |
| 60 | `setCosts([...costs, capacity + 1]);` |
| 69 | `setCosts([...costs, 1]);` |
| 79 | `setCosts([]);` |

Line 152 becomes `{costs.slice(0, 20).map((cost, i) => {`, line 153 goes, and the height in line 162 becomes `` `${cost * 2.5}px` ``. The bars are then in proportion, and the highest of the first 20, 17, is 42.5px high.

**Sample 4**, `UnionFindVisualization.tsx`, lines 97 to 101. The root that stays gets the higher rank:

```ts
      setNodes((prev) =>
        prev.map((node) => {
          if (node.id === rootB) return { ...node, parent: rootA };
          if (node.id === rootA) return { ...node, rank: node.rank + 1 };
          return node;
        })
      );
```

**Sample 5**, `TSPVisualization.tsx`, lines 74 to 85:

```ts
    let best: Path | null = null;
    for (const perm of allPermutations) {
      setCurrentPath([...perm]);
      const distance = calculateDistance(perm);
      setCurrentDistance(distance);
      setIterations((prev) => prev + 1);

      if (best === null || distance < best.distance) {
        best = { cities: [...perm], distance, isOptimal: true };
        setBestPath(best);
      }

      await new Promise((resolve) => setTimeout(resolve, 500)); // Animation delay
    }
```

**Sample 6**, `TSPVisualization.tsx`. Two constants before the `return`:

```ts
  // Each round trip appears once per start city and direction
  const orders = cities.reduce((product, _, i) => product * (i + 1), 1);
  const roundTrips = cities.length > 2 ? orders / (2 * cities.length) : 1;
```

The text in lines 316 and 317, after "NP-Complete:": "The number of routes grows factorially with the number of cities. For 5 cities, there are 12 different round trips. The brute force tries 120 orders, because each trip appears with every start city and in both directions." The numbers 5, 12 and 120 are `cities.length`, `roundTrips` and `orders`.

### The quiz and the exercises

| Id | Line | Current text | New text | Source |
|---|---|---|---|---|
| Q1 ★ | `quiz-banks/bigo.quiz.json`, 38 | "Which proposed changes can reduce the asymptotic time complexity of duplicate detection?" | "Which proposed changes reduce the asymptotic time complexity and still find every duplicate?" | Read: stopping after 50 checks is O(1), so today the second option is right too |
| Q1 ★ | `quiz-banks/bigo.quiz.json`, 50 | "Early stopping, batching, or fixed parallelism do not fundamentally repair quadratic worst-case growth." | "Stopping after 50 checks can miss duplicates, so it no longer solves the task. Batches and a fixed number of threads change only the constant factor." | The same |
| Q3 | `quiz-banks/bigo.quiz.json`, 179 | "Which candidate runtimes all simplify to O(n^2)?" | "Which candidate runtimes are Theta(n^2)?" | Doc: NIST, big-O. 7n log n + n is O(n²) too |
| Q3 | `quiz-banks/bigo.quiz.json`, 192 | "Only expressions with a dominant quadratic term simplify to O(n^2). n(n - 1)(n - 2) is cubic, and 7n log n + n is O(n log n)." | "Only expressions with a dominant quadratic term are Theta(n^2). n(n - 1)(n - 2) is cubic, and 7n log n + n is Theta(n log n)." | The same |
| Q4 | `quiz-banks/bigo.quiz.json`, 245-246 | "Introduction", "Core Concepts" | "Algorithm Analysis" | Read: only that page says that loops in a row add up |
| Q2 | `quiz-banks/bigo.quiz.json`, 495 | "What is the tightest worst-case upper bound in terms of n for the whole pipeline?" | "If the hash set keeps its O(n) average time, what is the tightest upper bound in terms of n for the whole pipeline?" | Read: in the worst case, the hash set alone can be slower |
| Q5 ★ | `src/features/playground/exercises/exercises.ts`, 112 | "asking the Map for that partner takes one step however many numbers it holds" | "asking the Map for that partner takes one step on average, however many numbers it holds" | Doc: ECMA-262, as C15 |
| Q5 ★ | `src/features/playground/exercises/exercises.ts`, 155 | "can say in one step whether it holds a given value" | "can say in one step, on average, whether it holds a given value" | The same |

All ids, types, orders and correct answers stay.

### The research report

| Id | Line | Current text | New text | Source |
|---|---|---|---|---|
| R1 | 15 | "signifying that Big-O provides an upper bound on the growth rate of a function.5" | "signifying that Big-O provides an upper bound on the growth rate of a function.5 Two more notations belong to it: Ω gives a lower bound, and Θ gives both." | Doc: [Knuth, 1976](https://danluu.com/knuth-big-o.pdf) |
| R2 ★ | 37 | "for an input size of a billion, their growth curves are functionally identical, both being dominated by a linear increase.5" | "10n stays twice 5n at every size. Both double when 'n' doubles, and Big-O describes only that.5" | Read: 10n / 5n = 2 for every n. "but" before it becomes "and" |
| R3 ★ | 71 | "scales directly in a 1:1 relationship with the size of the input.11" | "grows in proportion to the size of the input.11" | Read: 5n is linear too |
| R4 ★ | 90 | "Any nested loop where the inner loop depends on the outer loop is likely to be quadratic." | "Two nested loops over the same 'n' with constant work inside are quadratic, also when the inner one gets one turn shorter each time: n(n-1)/2." | Run |
| R5 | 99 | "This is considered the worst-case scenario for runtime growth.11" | "This is the fastest-growing class in this list.11" | Read: nⁿ grows faster still |
| R6 ★ | 117 | "constant-time lookups.16" | "lookups, which take constant time on average.16" | Doc: ECMA-262 |
| R7 | 127-128 | "Stack \| O(1)", "Queue \| O(1)" | "Stack \| O(n)", "Queue \| O(n)", and below the table: "Stack and queue: O(n) is the access to any element. The element at the open end is reached in O(1)." | Read |
| R8 | 138 | "Bubble Sort \| O(n)" | "Bubble Sort \| O(n) if it stops when a pass makes no swap, else O(n2)" | Run: without a stop, 4950 comparisons for 100 sorted items |
| R9 | 141 | "O(n2) \| O(logn)" | "O(n2) \| O(logn) if the smaller part is sorted first, else O(n)" | Read |
| R10 | 142 | "Heapsort \| O(n)" | "Heapsort \| O(n) if all keys are equal, else O(nlogn)" | Run (research): 29,994 comparisons for 10,000 equal keys, 244,460 for sorted ones |
| R11 | 151, 155 | "elements of gamification such as progress bars and completion badges should be incorporated.24"; "This use of metaphor is vital for forming correct mental models" | The same, each followed by a note. Line 151: "(Decided otherwise for this site: see ADR 0005.)" Line 155: "(Decided otherwise for this site: new visualizations draw the concept itself, see AGENTS.md.)" | Doc: ADR 0005, AGENTS.md |

**Text the report needs**, new, after line 111:

> **Loops in calls.** A call can be a loop. `includes` compares the value with the elements of the array "in ascending order" until it finds it or reaches the end ([ECMA-262, indexed collections](https://tc39.es/ecma262/multipage/indexed-collections.html)). So `for (const name of names)` with `seen.includes(name)` inside is a loop in a loop, although the code shows one `for`. The same holds for `indexOf`, and for copying a list with `[...list, x]`.
>
> **Counting pairs.** If each of n different names is compared with all names before it, that makes 0 + 1 + … + (n − 1) = n(n − 1)/2 comparisons: 6 for 4 names, 28 for 8, 120 for 16, 496 for 32. For every n from 2 on, this lies between n²/4 and n²/2, so it is Θ(n²) ([NIST, Θ](https://xlinux.nist.gov/dads/HTML/theta.html)). If n doubles, the count grows about four times. The factor is 4.67 from 4 to 8, and it gets closer to 4.
>
> **Bounds and cases.** O gives an upper bound, Ω a lower bound, and Θ both. The worst, best and average case pick the inputs. These are two separate choices ([NIST, big-O](https://xlinux.nist.gov/dads/HTML/bigOnotation.html)). If the first two names are equal, the function above stops after one comparison. That is its best case, O(1). Its worst case is Θ(n²).
>
> **What a Set promises.** The standard asks for access times that are, on average, "sublinear on the number of elements" ([ECMA-262, Set objects](https://tc39.es/ecma262/multipage/keyed-collections.html)). It doesn't promise O(1). V8 uses a hash table ([ordered-hash-table.h](https://github.com/v8/v8/blob/main/src/objects/ordered-hash-table.h)), where a lookup takes constant time on average.

### Changed from the research

The research has the right idea in all 76 cases. I changed the text or the place in these:

| Id | What I changed | Why |
|---|---|---|
| C4 | "constant work inside" added | Two nested loops over n with `includes` inside are not O(n²) |
| C8 | The TSP entry in line 601 becomes the power set | A list for O(2^n) needs an example that is O(2^n) |
| C9, C24 | One function writes both numbers, with the exact power of ten | "more than 10³⁰⁰" for n = 10,000 is true, but far off: it is 10³⁰¹⁰ |
| C10 | O(1) in the same table also says "No practical limit" | One table, one wording |
| C29, C30 | The whole grid goes | Only one card would be left |
| C32 | Also the code comment in line 143 | It says "~n times" too |
| C36 | "nearly sorted data" goes | One small item at the end still needs almost all rounds, also with an early stop |
| C38 | A fourth place, line 170 | The same kind of sentence |
| T5, C6 | Merge sort gets its exact most, 573 for 100 | n × ⌈log₂ n⌉ is only a rough bound |
| T10 | The text also explains 120 orders | The tool counts 120 iterations |
| T11 | "(best so far)" while it runs | Before the end, nobody knows that a route is the best |
| T14 | Also line 484 | It names the same bound |
| T15 | No formula | See the table |
| L4 | The text and the label of the button change too | "Explore More" doesn't say where it leads |
| Q1 | Also the question itself | Stopping after 50 checks does lower the class |
| Q3 | Also the explanation | It uses O where it means Θ |

I agree with the other corrections as they are.

**C7 and the slider.** C7 itself goes with its card. Its formula stands a second time, in the comparison below the slider (lines 390 and 396), and Core Concepts has a third version of it. X1 replaces all of them with ⌊log₂ n⌋ + 1, the most looks of a binary search.

### Size, and my advice

About 25 files: 7 pages, 9 tools, the quiz bank, the exercises, the report, and 6 new files (two helpers and four tests). I estimate 650 added and 900 removed lines, mostly from the two tools. `AdvancedTopics.tsx` goes too (approved decision 2), so 980 removed lines come on top.

**I would keep one pull request.** The marked texts stand in all groups, also in the two tools, so a split wouldn't let the story start earlier. But I would make three commits, so that each can be reviewed alone: texts, quiz and report; the tools; the buttons. The changes on seven pages need before and after screenshots.

### Looked at and left alone

- **The metaphors** on the Introduction (`TeleporterMetaphor`, `LibrarianMetaphor`, `ConveyorBeltMetaphor`) and each class's everyday comparison. AGENTS.md rules metaphors out for new work, and these are old.
- **Unused files**: `SorterMetaphor`, `PopulationExplosionMetaphor`, `CombinatorialExplosionMetaphor`, `V/core/ComplexityAnalyzer.ts`. No page shows them.
- **The waits in the route and search tools** (`setTimeout` in `runRouting` and `runSearch`). They pace the animation and aren't shown as results.
- **`S/AlgorithmAnalysis.tsx` 631-632**, "Nested loops", "Often O(n²)". "Often" is right.
- **`AdvancedConcepts.tsx` 88 to 91** ("1000+", "Millions"). Nothing in the repository supports these numbers. They aren't on the research's list, and I don't propose them here.
- **`PNPSpaceVisualization` and `DatabaseIndexingVisualization`**. I didn't check the first. The second belongs to #353.

## Code

One program with both functions, 20 lines. The panel shows it on all beats:

```js
function hasRepeatArray(names) {
  const seen = [];
  for (const name of names) {
    if (seen.includes(name)) return true;
    seen.push(name);
  }
  return false;
}

function hasRepeatSet(names) {
  const seen = new Set();
  for (const name of names) {
    if (seen.has(name)) return true;
    seen.add(name);
  }
  return false;
}

const names = ['Ana', 'Ben', 'Cleo', 'Dan'];
console.log(hasRepeatArray(names), hasRepeatSet(names));
```

### Checked on 2026-12-29

Node v26.12.1, Windows 11, one machine. The scripts are in the session's scratchpad, in `r284/spec/` and `r284/verify/`.

| Check | Result |
|---|---|
| This program, unchanged (`check.mjs`) | It prints `false false` |
| The same two functions with a watched list and a watched Set (`check.mjs`) | Each of the snapshots below equals the record at its moment. 6 comparisons and 4 lookups for 4 names, 28 and 8 for 8, 120 and 16 for 16, 496 and 32 for 32, 1 and 2 for the list of beat 11 |
| The Playground program in the repository's own tracer (`trace.mjs`) | 56 steps for 4 names, 146 for 8. See "The Playground example" |

**What the runs don't show.** The watched list counts a comparison each time `includes` reads an element. The standard says that `includes` compares in this order. An engine may compare several elements at once, as V8 does for some lists, so this is a count of the work and not of machine steps. The story gives no times.

**What `line` means.** It is the line that has just run for the marked name. On beat 1, it is the list that both functions get. On beats 2 to 8 and 11, the snapshot is the moment after line 4 or line 13. So `seen` holds only the names before the marked one. Beats 9 and 10 show no run, and line 4 stays marked, because the comparisons come from there. Five beats have a short text under the code:

| Beat | Line | Text under the code |
|---|---|---|
| 7 | 4 | "The list in line 19 now has eight names." |
| 8 | 13 | "The list in line 19 now has eight names." |
| 9 | 4 | "No code is running. Line 4 makes the comparisons in the table, and line 13 the lookups." |
| 10 | 4 | "No code is running. Line 4 is marked because its comparisons give the first function its O(n²)." |
| 11 | 4 | "The list in line 19 is now ['Ana', 'Ana', 'Ben', 'Cleo']." |

The code in the panel never changes. Beats 7 to 11 use other lists than line 19, and the text says so.

## The model

### What is simplified

- **A square is one comparison that ran**, and a box in the column "lookup" is one call of `seen.has`. Adding a name to the list or the Set isn't counted. It is one more step per name in both functions, so it doesn't change the classes.
- **How a Set finds a name** isn't drawn. The page says that a lookup is a different kind of work. The Data Structures module explains hash tables.
- **Only the end of each run** is shown for 8 names, not each of its 8 rounds.
- **Lists of 16 and 32 names** stand only in the table.
- **The names are short texts.** Comparing two long texts can itself take many steps.

### Types

The shared `Snapshot` has a stack and a heap, and no comparisons. So the story has its own types, in `src/features/bigo/utils/onlyOneLoopStory.ts`. **`src/shared/snapshot` doesn't change.**

```ts
export type ShotId = 'overview' | 'comparisons' | 'lookups';

/** One comparison that ran: the name in `row` against the earlier name `with`. */
export interface Comparison {
  row: number;
  with: number;
  same: boolean;
}
/** One call of `seen.has` for the name in `row`. */
export interface Lookup {
  row: number;
  found: boolean;
}
export interface StoryBeat {
  id: string;
  title: string;
  caption: string;
  line: number;
  shot: ShotId;
  focus: string[];
  /** The function that is running, or null when no code runs. */
  runs: 'hasRepeatArray' | 'hasRepeatSet' | null;
  names: string[];
  /** Index of the name that the loop is at. */
  current: number | null;
  /** What `seen` holds, or null when no code runs. Whether it is a list or a Set follows from `runs`. */
  seen: string[] | null;
  /** null: this function hasn't run on this list yet, so its counter shows no number. */
  comparisons: Comparison[] | null;
  lookups: Lookup[] | null;
  /** The sizes whose rows the table shows. */
  table: number[];
  /** Whether the table also shows the formula and the classes. */
  classes: boolean;
}
```

- **Focus keys:** `names`, `name-3`, `cmp-3-0` (row 3 against name 0), `look-3`, `row-16`, `classes`, and `comparisons` and `lookups` for the counters.
- **Not stored, but derived:** both counters, the column names, the numbers in the table, and the words "list" and "Set".
- `STORY_CODE` is the program above. `PLAYGROUND_CODE` is the program under "The Playground example".

**The counters.** A counter shows a number only when its function has run, or is running, on the list of this beat. Before that it shows a dash and not 0, because 0 would be a result. On beat 2, 0 is the result: `includes` ran and had nothing to compare.

| Beat | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| comparisons | – | 0 | 1 | 3 | 6 | 6 | 28 | 28 | 28 | 28 | 1 |
| lookups | – | – | – | – | – | 4 | – | 8 | 8 | 8 | 2 |

### Files

| File | What happens |
|---|---|
| `src/features/bigo/utils/onlyOneLoopStory.ts` and its test | New: the beat model |
| `V/onlyOneLoopGeometry.ts` and its test | New: the positions and the colours |
| `V/OnlyOneLoop2D.tsx` | New: the view |
| `S/OnlyOneLoopStory.tsx` and its test | New: the section shell |
| `S/CommonComplexities.tsx` and a new test | Changed, see "What changes on the page" |
| `V/metaphors/TurtleMetaphor.tsx`, `V/metaphors/index.ts` | Deleted, and its two exports in lines 7 and 24 |
| `src/components/shared/SectionLayout.tsx` | The prop `fullWidth`, if no other story has added it yet |
| `src/shared/components/viz/StoryControls.tsx` | `'emerald'` is added to `Accent` |
| `src/features/playground/utils/examples.ts` and its test | One example |
| `quiz-banks/bigo.quiz.json` | q32 and q33 |

Reused as they are: `StoryCodePanel`, `StoryCaption`, `StoryControls`, `TryInPlaygroundLink`, `PracticeInPlaygroundLink`, `useStoryPlayback`, `useStoryViewer`, `usePhoneScreen`, `useReducedMotion`, `storyLayout.ts`. No `StoryConsole`: the only output comes at the very end and proves nothing.

**The accent.** #354 adds the prop `accent` to `StoryControls` with `'indigo' | 'orange'`. This story adds one entry, written out whole:

```ts
emerald: {
  primary: 'bg-emerald-700 text-white hover:bg-emerald-800',
  current: 'bg-emerald-700',
  done: 'bg-emerald-300',
},
```

White on `emerald-700` has a contrast of 5.5:1. On `emerald-600`, it would have only 3.8:1.

### The Playground example

The tracer can't see inside `includes`: it shows that line as one step. So the example has the inner loop written out, with the two counters. The page says that this is the work of `includes`.

```js
let compared = 0;
let lookups = 0;

function hasRepeatArray(names) {
  const seen = [];
  for (const name of names) {
    for (const old of seen) {
      compared++;
      if (old === name) return true;
    }
    seen.push(name);
  }
  return false;
}

function hasRepeatSet(names) {
  const seen = new Set();
  for (const name of names) {
    lookups++;
    if (seen.has(name)) return true;
    seen.add(name);
  }
  return false;
}

const names = ['Ana', 'Ben', 'Cleo', 'Dan'];
hasRepeatArray(names);
hasRepeatSet(names);
console.log(names.length, compared, lookups);
```

| Field | Value |
|---|---|
| `id` | `only-one-loop-story` |
| `label` | "Story: The Hidden Loop" |
| `description` | "The loop inside `includes`, written out, and a Set for the same job. Both count their work." |
| `language`, `suggestedLens` | `javascript`, `stack-heap` |
| `source` | `kind: 'story'`, label "Only one loop. Why does it get so slow?", href `/bigo?section=common-complexities` |

- **Run** in the repository's own tracer: it prints `4 6 4` after 56 steps. With 8 names, it prints `8 28 8` after 146. With 34 names, it still finishes, with 1901 steps. With 35, it stops at the limit of 2000 and prints nothing.
- **No `step` is needed.** The link opens the example at its start, and in #347 `step` is optional. So this story doesn't wait for #347.
- **ADR 0004:** it is a trace in the one Playground, without the story's captions. The story's own code never claims to be a trace.
- **Tests that change:** `examples.test.ts` pins the first 5 examples and looks up section paths only in `javascript`. The new example becomes the sixth story, so the test needs 6, the new id, and the module of each link. The comment in `examples.ts` and its import list need the new file too.

### Order of the pull requests

| Pull request or ticket | Shares with this story | Order |
|---|---|---|
| The Big-O corrections | `S/CommonComplexities.tsx`, the quiz bank | First (decision 7) |
| #354 (`refactor/scenario-shell`, open) | `StoryCaption.tsx`, and `accent` in `StoryControls.tsx` | Before this story |
| #283 | The same object `ACCENT`, with `purple` | Any order. The second one keeps both entries |
| #279, and later #273, #274, #275 | `fullWidth` in `SectionLayout.tsx` | Any order. The first one adds it, with the same name |
| #347 | `TryInPlaygroundLink.tsx` | Any order |
| `feat/python-heap-objects` | `examples.ts` | Any order. The second one keeps both changes |

For the corrections pull request: **#353** changes one heading in `S/AdvancedConcepts.tsx` (line 192) and the whole text of `DatabaseIndexingVisualization.tsx`. The corrections touch neither place, so any order works. #275's Big-O corrections are in #353, and #274 changes no Big-O file. #352 shares no file.

## Shots

| Shot | Shows | Beats |
|---|---|---|
| overview | The whole drawing, nothing dimmed | 1, 9, 10, 11 |
| comparisons | The names, the squares, `seen` and the counter of comparisons. The column "lookup" is paler | 2, 3, 4, 5, 7 |
| lookups | The names, the column "lookup", `seen` and the counter of lookups. The squares are paler | 6, 8 |

The view is 2D, so a shot never moves or zooms the drawing. "Paler" applies to boxes and outlines only. Text keeps its full contrast.

## Beats

"Line" is the marked line of the code.

| # | Id | Line | Shot | Focus | Title | Caption |
|---|---|---|---|---|---|---|
| 1 | `two-functions` | 19 | overview | `names` | Two functions, one loop each | Both functions answer the same question: is a name on the list twice? Each has one `for` loop. The first keeps the names it has seen in a list, the second in a Set. Here are four names, all different. Which function does more work? |
| 2 | `ana` | 4 | comparisons | `name-0` `comparisons` | Ana: nothing to compare with | `hasRepeatArray` starts with Ana. Line 4 asks whether Ana is in `seen`. That list is still empty, so `includes` compares nothing, and the counter says 0. Next, line 5 adds Ana to the list. |
| 3 | `ben` | 4 | comparisons | `name-1` `cmp-1-0` | Ben is compared with Ana | Ben is next. Now `seen` holds one name, so `includes` compares Ben with Ana. They are different. That is one comparison, drawn as one square in Ben’s row. |
| 4 | `cleo` | 4 | comparisons | `name-2` `cmp-2-0` `cmp-2-1` | Cleo is compared with two names | Now `seen` holds Ana and Ben. `includes` compares Cleo with Ana, then with Ben. That is two more comparisons, three in total. Line 4 runs once for each name, but each time it has more to do. |
| 5 | `dan` | 4 | comparisons | `name-3` `cmp-3-0` `cmp-3-1` `cmp-3-2` | includes is a loop too | Dan is compared with all three names before. `includes` goes through `seen` from the start, until it finds the name or reaches the end. So it is a loop too, although the code shows no second `for`. One line, three comparisons. The total is 6. |
| 6 | `set-four` | 13 | lookups | `look-0` `look-1` `look-2` `look-3` | The Set needs one lookup per name | `hasRepeatSet` does the same job, but it asks a Set. A Set is made for this question. On average, it answers without going through all its names. So each name costs one lookup, four in total. A lookup is a different kind of work than a comparison. |
| 7 | `eight-names` | 4 | comparisons | `comparisons` | Eight names, 28 comparisons | Now the list has eight names, again all different. The `for` loop takes twice as many turns. But each name is compared with all the names before it, so the rows keep getting longer. The total goes from 6 to 28. |
| 8 | `set-eight` | 13 | lookups | `lookups` | Eight names, eight lookups | The Set version gets the same eight names. Each name is still one lookup. Twice the names, twice the lookups: 8 instead of 4. The triangle beside them still shows the 28 comparisons of the first function. |
| 9 | `the-table` | 4 | overview | `row-4` `row-8` `row-16` `row-32` | Twice the names, about four times the comparisons | The table adds lists of 16 and 32 names, all different. From row to row, the names double, and so do the lookups. The comparisons grow about four times: from 6 to 28, to 120, to 496. The longer the list, the closer this gets to four. |
| 10 | `the-classes` | 4 | overview | `classes` | What O(n²) and O(n) say | For n different names, the first function makes n(n − 1)/2 comparisons, about half of n². Big-O drops the half: O(n²). The Set version makes n lookups. With a hash table, as in Node.js, a lookup takes constant time on average. So this version is O(n) on average. |
| 11 | `early-stop` | 4 | overview | `name-1` `cmp-1-0` `look-1` | One quick run proves nothing | This list starts with Ana twice. The first comparison finds the repeat, and the function stops. The Set version stops after two lookups. That was a quick run, not a quick function: the next list may have no repeat. In the worst case, the first function is still O(n²). |

### Full snapshots

`runs` is the function in the title of the drawing. "–" stands for `null`. The names are Ana, Ben, Cleo, Dan, and then Eva, Finn, Gus, Hana. `sizes` is the field `table`.

| Beat | runs | names | current | seen | comparisons by row | lookups | sizes | classes |
|---|---|---|---|---|---|---|---|---|
| 1 | – | Ana, Ben, Cleo, Dan | – | – | – | – | none | no |
| 2 | `hasRepeatArray` | Ana, Ben, Cleo, Dan | 0 (Ana) | empty | 0 | – | none | no |
| 3 | `hasRepeatArray` | Ana, Ben, Cleo, Dan | 1 (Ben) | Ana | 0, 1 | – | none | no |
| 4 | `hasRepeatArray` | Ana, Ben, Cleo, Dan | 2 (Cleo) | Ana, Ben | 0, 1, 2 | – | none | no |
| 5 | `hasRepeatArray` | Ana, Ben, Cleo, Dan | 3 (Dan) | Ana, Ben, Cleo | 0, 1, 2, 3 | – | none | no |
| 6 | `hasRepeatSet` | Ana, Ben, Cleo, Dan | 3 (Dan) | Ana, Ben, Cleo | 0, 1, 2, 3 | no, no, no, no | none | no |
| 7 | `hasRepeatArray` | all eight | 7 (Hana) | Ana, Ben, Cleo, Dan, Eva, Finn, Gus | 0, 1, 2, 3, 4, 5, 6, 7 | – | none | no |
| 8 | `hasRepeatSet` | all eight | 7 (Hana) | Ana, Ben, Cleo, Dan, Eva, Finn, Gus | 0, 1, 2, 3, 4, 5, 6, 7 | no, no, no, no, no, no, no, no | none | no |
| 9 | – | all eight | – | – | 0, 1, 2, 3, 4, 5, 6, 7 | no, no, no, no, no, no, no, no | 4, 8, 16, 32 | no |
| 10 | – | all eight | – | – | 0, 1, 2, 3, 4, 5, 6, 7 | no, no, no, no, no, no, no, no | 4, 8, 16, 32 | yes |
| 11 | `hasRepeatArray` | Ana, Ana, Ben, Cleo | 1 (Ana) | Ana | 0, 1 | no, yes | none | no |

"0, 1, 2" means: no square in the first row, one in the second, two in the third. Each square stands for the name in its row against one earlier name, from the first one on. All of them are different (`same: false`), except the single one on beat 11.

## Aha beats

| Beat | Naive model it breaks | Helper that proves it |
|---|---|---|
| **#5 `dan`** | "One `for` in the code means one step per name" | `comparisonsInRow(beat, r)` is `r` for each of the four rows, although `STORY_CODE` has one `for` per function. The total is 6, more than the 4 names |
| **#9 `the-table`** | "Twice the names, twice the work" | From row to row, `lookupsFor(n)` doubles exactly, and `comparisonsFor(n)` grows by 4.67, 4.29 and 4.13. Each factor is closer to 4 than the one before |

Beat 11 breaks a third one, "it was fast, so it is a fast function". It is a consequence and not a new rule.

Helpers, all pure:

- `comparisonsInRow(beat, row)`: the number of squares in a row.
- `comparisonsFor(n)`: n(n − 1)/2. `lookupsFor(n)`: n. Both are for n different names.
- `counterText(list)`: the length as a text, or "–" for `null`.
- `lineNote(beat)`: the text under the code. `isFocused(beat, key)`.

## What the beat model's tests must prove

Both functions are plain JavaScript, so the tests can run `STORY_CODE` itself. They pass in a list whose `includes` reads are counted, and a Set whose `has` calls are counted.

Besides the usual checks (11 beats, unique ids, lines from 1 to 20, existing focus keys, titles of at most 8 words, captions of at most 60):

1. One test per aha beat, as in the table above.
2. **Snapshots equal the run.** For beats 2 to 8 and 11, run the function on the beat's names and stop after line 4 or 13 for the marked name. `seen` and the pairs or lookups are equal.
3. **The table equals the run** for 4, 8, 16 and 32 different names, not only the formula.
4. **`null` and 0 differ.** `comparisons` is `null` only on beat 1, and an empty list on beat 2. `lookups` is `null` on beats 1 to 5 and 7.
5. **Four names:** what stands on beats 2 to 5 is still there on the next beat, at the same place.
6. **The numbers in the captions** (6, 28, 8, 4, 120, 496) equal the counters and the table.
7. **Early stop:** on beat 11, the only square is `same: true`, and both functions return `true`. The other lists return `false`.
8. **The words.** Every caption that says O(n) for the Set version also says "on average".
9. **`PLAYGROUND_CODE`** prints `4 6 4`. The Playground's own example test runs it in the tracer.

## The 2D view on desktop and on a phone

One row per name, with the squares to the right and the column "lookup" behind them. The rows and squares have the same size on both screens. Only the counters and the shared place move.

| Units | Desktop | Phone |
|---|---|---|
| `viewBox` | 590 × 284 | 410 × 460 |
| Title; headings; column names: y | 16; 34; 52 | 16; 34; 52 |
| Triangle at the current name: x | 8 to 16 | 8 to 16 |
| Names: x | 22 | 22 |
| First row: y, and the step per row | 62, 27 | 62, 27 |
| First square: x, the step, the size | 68, 30, 22 × 22 | 68, 30, 22 × 22 |
| Column "lookup": x, box | 286, 32 × 22 | 286, 32 × 22 |
| Word "comparisons", and its number: x, y | 346, 34; 346, 58 | 328, 60; 328, 84 |
| Word "lookups", and its number: x, y | 474, 34; 474, 58 | 328, 122; 328, 146 |
| Shared place: x from, to, first text at y | 346, 584, 92 | 22, 388, 306 |
| Boxes of `seen`: first at y, step to the right, step down | 102, 56, 30 | 316, 56, 30 |
| Table: step per row; right edges of the numbers | 24; 472, 584 | 24; 216, 388 |
| Text; the two counters | 12; 20 | 12; 20 |

What is drawn:

- **Title:** the running function, for example `hasRepeatArray(names)`, in the code font. On beat 1, it says "before the first run", on beats 9 and 10 "after both runs".
- **Names:** one per row. A filled triangle points at the current name.
- **A comparison** is a square in the row of the current name, in the column of the earlier name. With four names, the columns are named, and each square has "≠" or "=". The 28 squares for eight names have no sign and no column names, but every row has its name.
- **A lookup** is a box in the column "lookup". With four names, it says "no" or "yes", the answer of `seen.has`.
- **Counters:** the words "comparisons" and "lookups" with the number below. They stand at the same place on all beats.
- **The shared place** has two uses, never at once. While a function runs, it shows "seen is a list" or "seen is a Set" with one box per name, and on beat 2 "seen is a list, still empty". On beats 9 and 10, it shows the table. On beat 1, it is empty.
- **The table** has the columns "names", "comparisons" and "lookups". On beat 10, two rows come below: "n", "n(n − 1)/2", "n", and "Big-O", "O(n²)", "O(n) on average".
- **With four names, rows 5 to 8 stay empty**, so nothing jumps when the eight names come.

The largest labelled grid is 4 by 3, as the beat-model skill asks. `seen` has up to 7 boxes, in rows of 4.

**Colours**, on the white viewer. They are constants in the geometry file.

| Role | Colours | Contrast |
|---|---|---|
| Names, numbers, title | `#0f172a` on `#ffffff` | 17.9 |
| Headings, column names | `#475569` on `#ffffff` | 7.6 |
| Comparison: sign on fill, outline | `#1e3a8a` on `#dbeafe`, `#1d4ed8` | 8.5, 6.7 |
| Lookup: word on fill, outline | `#064e3b` on `#d1fae5`, `#047857` | 8.6, 5.5 |
| Match: sign or word on fill, outline | `#78350f` on `#fef3c7`, `#b45309` | 8.1, 5.0 |
| A name in `seen`: text on fill, outline | `#0f172a` on `#f1f5f9`, `#475569` | 16.3, 7.6 |
| Focus: outline of 2 units, and the triangle | `#b45309` | 5.0 |

**No state depends on colour alone:** a comparison and a lookup stand in different columns with their own heading, a match says "=" or "yes", the current name has the triangle, and focus has a thicker outline.

**Motion.** New squares and boxes fade in, in place, row by row. Nothing travels. With `useReducedMotion`, everything appears at once.

**Checked by script** (`geo.mjs`, `check.mjs`), all 11 beats in both layouts: nothing overlaps, every sign fits in its box, and nothing leaves the drawing. The tightest pair is the column names "Ben" and "Cleo", with 4.2 units between them. The text widths are Helvetica's plus 12%, and 0.61 em for the code font.

**Label size**, with the formulas in `storyLayout.ts` and `inset: 2`. These sizes are **computed, not rendered**:

| Page width | Layout | 12-unit label | Drawing |
|---|---|---|---|
| 360 | phone | 10.0px | 342 × 384px |
| 375 | phone | 10.4px | 357 × 401px |
| 390 | phone | 10.9px | 372 × 417px |
| 430 | phone | 12.1px | 412 × 462px |
| 639 | phone | 18.2px | 621 × 697px |
| 640 | desktop | 10.0px | 492 × 237px |
| 768 | desktop | 12.6px | 620 × 298px |
| 1023 | desktop | 17.8px | 875 × 421px |
| 1024 | desktop | 12.0px | 588 × 283px |
| 1280 | desktop | 17.2px | 844 × 406px |
| 1440 | desktop | 20.4px | 1004 × 483px |
| 1535 | desktop | 22.4px | 1099 × 529px |
| 1536 | desktop | 13.7px | 674 × 324px |
| 1920 | desktop | 13.7px | 674 × 324px |

`storyLayout.ts` has no formula for 640 to 1023px. There, the page has no sidebar and takes 146px from the width. From 1024px, `BigOPage.tsx` pads with `lg:px-8`, so the story is 16px narrower than the formula says. The table takes both into account.

Requirements:

1. 12-unit labels are at least 10px at every width in the table.
2. The `viewBox` is the same on all 11 beats.
3. On a phone, the whole drawing shows without scrolling inside it, and the page doesn't scroll sideways. Below `sm`: `usePhoneScreen` and `STORY_PHONE_BLEED`. The code may scroll sideways in its own panel.
4. Code and caption use `STORY_SPLIT`: above the drawing, and beside it from 1536px.
5. The drawing has `role="img"` and a label with the beat's title, the running function, the current name, what `seen` holds, both counters and, on beats 9 and 10, the rows of the table.

**Not measured:** text widths in a browser, and whether the drawing and its caption fit on one phone screen.

## What changes on the page

All lines in `S/CommonComplexities.tsx` are those before the corrections.

| Lines | Change |
|---|---|
| 17, 18 | The fields `visualization` and `interactiveDemo` go, and with them both entries in each of the six classes |
| 240-241 | "Explore the most common algorithmic complexities through interactive metaphors, visualizations, and real-world examples." becomes "Six complexity classes, each with a comparison and a real example. First, a loop that hides in one line." |
| 266 | "Interactive Metaphors" becomes "Everyday Comparisons" |
| 268 | The entry "Visual Comparisons" with "∞" goes |
| 329-351 | The slider card moves into the right column, in place of the two cards. Its heading "🎮 Try It Yourself" becomes "Input Size". Below the slider: "The growth rates below use this size." |
| 355-367 | The cards "Visualization" and "Interactive Demo" go |
| 757 | `SectionLayout` gets `fullWidth={<OnlyOneLoopStory />}`: below the page's title, above the class buttons, across the full width |

**The story card, from top to bottom:**

1. Heading: "Only one loop. Why does it get so slow?"
2. Intro: "Both functions check whether a name is on a list twice. Each square is one comparison or one lookup that ran. The page counts, it doesn't measure time. A comparison and a lookup are different kinds of work, so compare how the two numbers grow, not the numbers themselves."
3. Code, caption, drawing and controls.
4. The takeaway.
5. "A lookup in a Set is fast on average, not always. The language only promises that it doesn't slow down in step with the size of the Set."
6. The Playground link, and next to it: "There, the loop inside `includes` is written out. Add more names to the list and watch the two counts. It works with up to 34 names."
7. "Now you:" and the link "Practice in the Playground: Contains Duplicate". It uses `exerciseCards().find((card) => card.id === 'contains-duplicate')` and `PracticeInPlaygroundLink`, as `S/Introduction.tsx` does for "Two Sum" in lines 19 and 207-214. The exercise's own list `teaches` stays as it is.

The pull request needs before and after screenshots of the page, on a desktop and a phone (ADR 0006).

## Checked: does anything else become wrong or break?

- **The slider** still has a use: it drives the growth rates below it.
- **Imports.** No page uses `TurtleMetaphor`. The six inline pictures use no component of their own.
- **Tests.** `CommonComplexities` has no test today. `examples.test.ts` must change, see "The Playground example".
- **Links.** The section keeps its label, so the buttons and the quiz references that lead here still work.
- **Quiz.** I read all 31 questions. Before the corrections, q02 and q07 are wrong or unclear on this subject. After them, none contradicts the story. q20 asks the same thing with an allowlist, and its answer agrees.
- **README**, line 73: "Stories exist today in the JavaScript and Git modules" becomes wrong with this story, or with another one before it. Whichever is merged first adapts the sentence.
- **The report**, lines 85 to 91, keeps the Thorough Turtle as an analogy. It is a source text and not a page.
- **Data Structures.** `ComplexityAnalysis.tsx` (line 307, "Quadratic: Nested loops over input") and `Sets.tsx` (line 31, "O(1) Membership") are shorter than the story, but they don't contradict it. I propose no change here.
- **Progress.** The story earns nothing and stores nothing (ADR 0005).

## Deliberately left out

- **Times, and a chart or a curve** (decisions 2 and 3). The research measured both functions, but the numbers belong to one machine.
- **How a Set works inside**, and a Set with many collisions. The page says "on average".
- **Memory.** Both functions keep up to n names, so it doesn't separate them.
- **Sorting first**, the third common solution. It is O(n log n) and needs a second story.
- **Ω and Θ** in the story. The corrected Core Concepts page has them. The report's new text gives the exact class, Θ(n²).
- **Other hidden loops**, such as `indexOf` or copying a list. `bigo-q32` asks about one of them.
- **A list with a repeat at the end.** It makes all comparisons of the worst case and still returns `true`. It would add a case and no new idea.
- **3D** (decision 4).

## Claim sources

**Run** is a run listed under "Code", or `facts.mjs`. **Doc** is a source linked here. **Report** is the research report named at the top.

| Beat | Claim | Source |
|---|---|---|
| 1 | Both functions answer the same question | Run: `false false` for the four names, and `true` from both for the list of beat 11 |
| 2 | `includes` on an empty list compares nothing | Run: 0. Doc: [ECMA-262, indexed collections](https://tc39.es/ecma262/multipage/indexed-collections.html) |
| 3, 4 | One comparison for Ben, two for Cleo, in the order of the list | Run. Doc: the same, "in ascending order" |
| 5 | `includes` goes from the start until it finds the name or reaches the end | Doc: the same, "compares searchElement to the elements of the array, in ascending order" and "if found at any position, returns true" |
| 6 | A Set answers without going through all its names, on average | Doc: [ECMA-262, Set objects](https://tc39.es/ecma262/multipage/keyed-collections.html), "on average, provide access times that are sublinear on the number of elements in the collection". Report, 3.2, with R6 |
| 7 | 28 comparisons | Run |
| 8 | 8 lookups | Run |
| 9 | 120 and 496, about four times, closer to four | Run: 4.67, 4.29, 4.13. In general, the factor is 4 + 2/(n − 1) |
| 10 | n(n − 1)/2 is about half of n², and Big-O drops the half | Run: it is between n²/4 and n²/2 for every n from 2 to 1,000,000. Doc: [NIST, big-O](https://xlinux.nist.gov/dads/HTML/bigOnotation.html). Report, 1.3 |
| 10 | Node.js has a hash table for a Set | Source: V8, [ordered-hash-table.h](https://github.com/v8/v8/blob/main/src/objects/ordered-hash-table.h) |
| 10 | With a hash table, a lookup takes constant time on average | Report, 3.2, with R6 |
| 11 | 1 comparison and 2 lookups, then both stop | Run |
| 11 | The worst case is still O(n²) | Run: n(n − 1)/2 for a list without a repeat. No list can need more, because each name is compared at most once with each earlier one |
| Page | The language promises less than O(1) | Doc: the same page on Set objects. "Sublinear" is weaker than constant |

## Quiz

Two questions for `quiz-banks/bigo.quiz.json`. The bank has 31 questions and ends at `bigo-q31`. Both are single-choice. All references are exact labels in `moduleNavigation.ts`.

**bigo-q32**

- Difficulty: `advanced`
- References: `Common Complexities`, `Algorithm Analysis`
- Scenario: "A report builds its result with result = [...result, row] inside one loop over n rows. For 100 rows, it copies 4,950 elements in total."
- Prompt: "About how many elements does it copy for 200 rows?"
- Options:
  0. "Still 4,950"
  1. "About 9,900"
  2. "About 495,000"
  3. **"About 19,900"** (correct, index 3)
- Explanation: "The spread copies the whole result so far, so it is a loop inside the loop. That makes 0 + 1 + ... + (n - 1) = n(n - 1)/2 copies: 4,950 for 100 rows and 19,900 for 200. Twice the rows, about four times the copies. result.push(row) copies nothing here."
- Tags: `hidden-loop`, `quadratic`, `arrays`
- Run (`facts.mjs`): 4,950 and 19,900.

**bigo-q33**

- Difficulty: `expert`
- References: `Core Concepts`
- Scenario: "A linear search looks at a list from the start and stops at the target. In this run, the target is the first element."
- Prompt: "Which statement is right?"
- Options:
  0. **"In the best case it makes 1 comparison for every n. That is O(1), and O(n) is also true, but loose"** (correct, index 0)
  1. "Big-O describes only the worst case, so it can't describe this run"
  2. "The best case must be written with Omega, and the worst case with O"
  3. "The search is now O(1) for every input"
- Explanation: "Best and worst case pick the input. O, Omega and Theta then bound how the cost grows, and each can describe any case. The best case is Theta(1), so O(1) is right, and O(n) is a true upper bound that says less. For a target that is missing, the search still makes n comparisons."
- Tags: `best-case`, `big-o`, `bounds`
- Run (`facts.mjs`): 1 comparison at n = 10, 100, 1000 and 10,000. The rest follows from [NIST, big-O](https://xlinux.nist.gov/dads/HTML/bigOnotation.html).

**Neither gives the story's example away.** q32 has another call and other numbers, and asks for the same rule. q33 is about a search and about the notation. Today no question has its answer at index 3.

## UNSOURCED

- **"Constant time on average" for a hash table** rests on the report. The standard promises less, and V8's file shows the hash table but no bound.
- How common the wrong ideas under "Aha beats" are. They aren't measured.
- **Other engines than V8.** I looked at no other one. The counts don't depend on the engine, but the sentence on beat 10 names Node.js only.
- Corrections marked **Read** weren't run. The new samples in React components were run as plain functions, not in a browser.
- Until the corrections pull request adds the proposed text, beats 5, 9 and 11 are outside the report. They rest on the runs and the sources above.

## Approved decisions

The owner approved these with the spec on 2026-12-29:

1. **The takeaway** is: "Count the work, not the `for` loops. `includes` goes through the list, so one loop with `includes` inside is O(n²) in the worst case. The same loop with a Set is O(n) on average."
2. **The hidden page `advanced-topics` is deleted** in the corrections pull request: `S/AdvancedTopics.tsx` (980 lines), with lines 12 and 46-47 of `BigOPage.tsx`. No menu entry leads to it, and it has several errors. The old address `/bigo?section=advanced-topics` then opens the Introduction.
3. **X1 to X3 go into the same corrections pull request.** X1 is the formula of C7 in two other places, X2 is invented "ms" in two more tools, and X3 is a missing "on average". The same files change anyway.
