/**
 * Only One Loop. Why Does It Get So Slow?: one beat model, rendered by a 2D (SVG) view.
 * Spec: docs/stories/bigo/only-one-loop.md
 *
 * Two functions with one `for` loop each check whether a name is on a list twice. One asks a
 * list with `includes`, which is a loop too, and the other asks a Set. Every beat is a full
 * snapshot. The test runs STORY_CODE with a watched list and a watched Set, and compares.
 */

export type ShotId = 'overview' | 'comparisons' | 'lookups';
export type FunctionName = 'hasRepeatArray' | 'hasRepeatSet';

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
  /** Code in a caption stands in backticks. */
  caption: string;
  /** 1-based line of STORY_CODE: the one that has just run for the current name. */
  line: number;
  /** Under the code, where the list isn't the one of line 19 or no code runs. */
  lineNote?: string;
  shot: ShotId;
  /** `names`, `name-3`, `cmp-3-0`, `look-3`, `comparisons`, `lookups`, `row-16` or `classes`. */
  focus: string[];
  /** The function that is running, or null when no code runs. */
  runs: FunctionName | null;
  names: string[];
  /** Index of the name that the loop is at. */
  current: number | null;
  /** What `seen` holds, or null when no code runs. `runs` says whether it is a list or a Set. */
  seen: string[] | null;
  /** null: this function hasn't run on this list yet, so its counter shows no number. */
  comparisons: Comparison[] | null;
  lookups: Lookup[] | null;
  /** The sizes whose rows the table shows. */
  table: number[];
  /** Whether the table also shows the formula and the classes. */
  classes: boolean;
}

export const STORY_CODE = `function hasRepeatArray(names) {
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
console.log(hasRepeatArray(names), hasRepeatSet(names));`;

/** The loop inside `includes`, written out: the tracer shows `includes` itself as one step. */
export const PLAYGROUND_CODE = `let compared = 0;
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
console.log(names.length, compared, lookups);`;

const EIGHT = ['Ana', 'Ben', 'Cleo', 'Dan', 'Eva', 'Finn', 'Gus', 'Hana'];
const FOUR = EIGHT.slice(0, 4);
const TABLE_SIZES = [4, 8, 16, 32];

/** The first `rows` names, each compared with all names before it. */
const allDifferent = (rows: number): Comparison[] =>
  Array.from({ length: rows }, (_, row) =>
    Array.from({ length: row }, (__, earlier) => ({ row, with: earlier, same: false }))
  ).flat();

const notFound = (rows: number): Lookup[] =>
  Array.from({ length: rows }, (_, row) => ({ row, found: false }));

export const STORY_BEATS: StoryBeat[] = [
  {
    id: 'two-functions',
    title: 'Two functions, one loop each',
    caption:
      'Both functions answer the same question: is a name on the list twice? Each has one `for` loop. The first keeps the names it has seen in a list, the second in a Set. Here are four names, all different. Which function does more work?',
    line: 19,
    shot: 'overview',
    focus: ['names'],
    runs: null,
    names: FOUR,
    current: null,
    seen: null,
    comparisons: null,
    lookups: null,
    table: [],
    classes: false,
  },
  {
    id: 'ana',
    title: 'Ana: nothing to compare with',
    caption:
      '`hasRepeatArray` starts with Ana. Line 4 asks whether Ana is in `seen`. That list is still empty, so `includes` compares nothing, and the counter says 0. Next, line 5 adds Ana to the list.',
    line: 4,
    shot: 'comparisons',
    focus: ['name-0', 'comparisons'],
    runs: 'hasRepeatArray',
    names: FOUR,
    current: 0,
    seen: [],
    comparisons: allDifferent(1),
    lookups: null,
    table: [],
    classes: false,
  },
  {
    id: 'ben',
    title: 'Ben is compared with Ana',
    caption:
      'Ben is next. Now `seen` holds one name, so `includes` compares Ben with Ana. They are different. That is one comparison, drawn as one square in Ben’s row.',
    line: 4,
    shot: 'comparisons',
    focus: ['name-1', 'cmp-1-0'],
    runs: 'hasRepeatArray',
    names: FOUR,
    current: 1,
    seen: ['Ana'],
    comparisons: allDifferent(2),
    lookups: null,
    table: [],
    classes: false,
  },
  {
    id: 'cleo',
    title: 'Cleo is compared with two names',
    caption:
      'Now `seen` holds Ana and Ben. `includes` compares Cleo with Ana, then with Ben. That is two more comparisons, three in total. Line 4 runs once for each name, but each time it has more to do.',
    line: 4,
    shot: 'comparisons',
    focus: ['name-2', 'cmp-2-0', 'cmp-2-1'],
    runs: 'hasRepeatArray',
    names: FOUR,
    current: 2,
    seen: ['Ana', 'Ben'],
    comparisons: allDifferent(3),
    lookups: null,
    table: [],
    classes: false,
  },
  {
    id: 'dan',
    title: 'includes is a loop too',
    caption:
      'Dan is compared with all three names before. `includes` goes through `seen` from the start, until it finds the name or reaches the end. So it is a loop too, although the code shows no second `for`. One line, three comparisons. The total is 6.',
    line: 4,
    shot: 'comparisons',
    focus: ['name-3', 'cmp-3-0', 'cmp-3-1', 'cmp-3-2'],
    runs: 'hasRepeatArray',
    names: FOUR,
    current: 3,
    seen: ['Ana', 'Ben', 'Cleo'],
    comparisons: allDifferent(4),
    lookups: null,
    table: [],
    classes: false,
  },
  {
    id: 'set-four',
    title: 'The Set needs one lookup per name',
    caption:
      '`hasRepeatSet` does the same job, but it asks a Set. A Set is made for this question. On average, it answers without going through all its names. So each name costs one lookup, four in total. A lookup is a different kind of work than a comparison.',
    line: 13,
    shot: 'lookups',
    focus: ['look-0', 'look-1', 'look-2', 'look-3'],
    runs: 'hasRepeatSet',
    names: FOUR,
    current: 3,
    seen: ['Ana', 'Ben', 'Cleo'],
    comparisons: allDifferent(4),
    lookups: notFound(4),
    table: [],
    classes: false,
  },
  {
    id: 'eight-names',
    title: 'Eight names, 28 comparisons',
    caption:
      'Now the list has eight names, again all different. The `for` loop takes twice as many turns. But each name is compared with all the names before it, so the rows keep getting longer. The total goes from 6 to 28.',
    line: 4,
    lineNote: 'The list in line 19 now has eight names.',
    shot: 'comparisons',
    focus: ['comparisons'],
    runs: 'hasRepeatArray',
    names: EIGHT,
    current: 7,
    seen: EIGHT.slice(0, 7),
    comparisons: allDifferent(8),
    lookups: null,
    table: [],
    classes: false,
  },
  {
    id: 'set-eight',
    title: 'Eight names, eight lookups',
    caption:
      'The Set version gets the same eight names. Each name is still one lookup. Twice the names, twice the lookups: 8 instead of 4. The triangle beside them still shows the 28 comparisons of the first function.',
    line: 13,
    lineNote: 'The list in line 19 now has eight names.',
    shot: 'lookups',
    focus: ['lookups'],
    runs: 'hasRepeatSet',
    names: EIGHT,
    current: 7,
    seen: EIGHT.slice(0, 7),
    comparisons: allDifferent(8),
    lookups: notFound(8),
    table: [],
    classes: false,
  },
  {
    id: 'the-table',
    title: 'Twice the names, about four times the comparisons',
    caption:
      'The table adds lists of 16 and 32 names, all different. From row to row, the names double, and so do the lookups. The comparisons grow about four times: from 6 to 28, to 120, to 496. The longer the list, the closer this gets to four.',
    line: 4,
    lineNote:
      'No code is running. Line 4 makes the comparisons in the table, and line 13 the lookups.',
    shot: 'overview',
    focus: ['row-4', 'row-8', 'row-16', 'row-32'],
    runs: null,
    names: EIGHT,
    current: null,
    seen: null,
    comparisons: allDifferent(8),
    lookups: notFound(8),
    table: TABLE_SIZES,
    classes: false,
  },
  {
    id: 'the-classes',
    title: 'What O(n²) and O(n) say',
    caption:
      'For n different names, the first function makes n(n − 1)/2 comparisons, about half of n². Big-O drops the half: O(n²). The Set version makes n lookups. With a hash table, as in Node.js, a lookup takes constant time on average. So this version is O(n) on average.',
    line: 4,
    lineNote:
      'No code is running. Line 4 is marked because its comparisons give the first function its O(n²).',
    shot: 'overview',
    focus: ['classes'],
    runs: null,
    names: EIGHT,
    current: null,
    seen: null,
    comparisons: allDifferent(8),
    lookups: notFound(8),
    table: TABLE_SIZES,
    classes: true,
  },
  {
    id: 'early-stop',
    title: 'One quick run proves nothing',
    caption:
      'This list starts with Ana twice. The first comparison finds the repeat, and the function stops. The Set version stops after two lookups. That was a quick run, not a quick function: the next list may have no repeat. In the worst case, the first function is still O(n²).',
    line: 4,
    lineNote: "The list in line 19 is now ['Ana', 'Ana', 'Ben', 'Cleo'].",
    shot: 'overview',
    focus: ['name-1', 'cmp-1-0', 'look-1'],
    runs: 'hasRepeatArray',
    names: ['Ana', 'Ana', 'Ben', 'Cleo'],
    current: 1,
    seen: ['Ana'],
    comparisons: [{ row: 1, with: 0, same: true }],
    lookups: [
      { row: 0, found: false },
      { row: 1, found: true },
    ],
    table: [],
    classes: false,
  },
];

/** The number of squares in a row: how many earlier names this one was compared with. */
export const comparisonsInRow = (beat: StoryBeat, row: number): number =>
  (beat.comparisons ?? []).filter((comparison) => comparison.row === row).length;

/** For n different names, each compared with all names before it. */
export const comparisonsFor = (n: number): number => (n * (n - 1)) / 2;
/** For n different names, one each. */
export const lookupsFor = (n: number): number => n;

/** A dash where the function hasn't run: 0 would be a result. */
export const counterText = (list: readonly unknown[] | null): string =>
  list === null ? '–' : String(list.length);

export const isFocused = (beat: StoryBeat, key: string): boolean => beat.focus.includes(key);

/** What `seen` is while a function runs, in words. */
export function seenText(beat: StoryBeat): string | null {
  if (!beat.seen) return null;
  const kind = beat.runs === 'hasRepeatSet' ? 'a Set' : 'a list';
  return `seen is ${kind}${beat.seen.length ? '' : ', still empty'}`;
}

/** The table's rows, as they are written. */
export const tableRows = (beat: StoryBeat): { key: string; cells: [string, string, string] }[] => [
  ...beat.table.map((n): { key: string; cells: [string, string, string] } => ({
    key: `row-${n}`,
    cells: [String(n), String(comparisonsFor(n)), String(lookupsFor(n))],
  })),
  ...(beat.classes
    ? [
        { key: 'formula', cells: ['n', 'n(n − 1)/2', 'n'] as [string, string, string] },
        { key: 'big-o', cells: ['Big-O', 'O(n²)', 'O(n) on average'] as [string, string, string] },
      ]
    : []),
];
