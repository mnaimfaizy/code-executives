/**
 * Beat model of "The box is empty. Why does an answer still come?" (RxJS, #283). Pure data: no
 * React, no three.js. Spec: docs/stories/rxjs/the-box-is-empty.md.
 *
 * RxJS isn't installed here, so the beats are authored. Whoever changes the code or a time must run
 * the program again with RxJS 7.8.2 (the spec, "Checked on 2026-12-29").
 */

export const STORY_CODE = `const { Subject, timer, map, filter, switchMap, tap } = require('rxjs');

function search(term) {
  console.log('search', term);
  return timer(300).pipe(
    map(() => \`answer for \${term}\`),
    tap({ unsubscribe: () => console.log('stopped', term) }),
  );
}
const typed = new Subject();
typed.pipe(
  map((text) => text.toLowerCase()),
  filter((text) => text.length >= 2),
  switchMap((term) => search(term)),
).subscribe((answer) => console.log(answer));

setTimeout(() => typed.next('R'), 100);
setTimeout(() => typed.next('RX'), 200);
setTimeout(() => typed.next('RXJS'), 400);
setTimeout(() => typed.next(''), 600);`;

export type ShotId = 'overview' | 'chain' | 'searches';

/** The lines of the drawing, from top to bottom. */
export const LINES = ['typed', 'mapped', 'filtered', 'search-rx', 'search-rxjs', 'output'] as const;
export type LineId = (typeof LINES)[number];

/** A text on a line. Its cell is its line and its time, so it never moves. */
export interface TimedValue {
  id: string;
  line: 'typed' | 'mapped' | 'filtered' | 'output';
  at: number;
  text: string;
}

/** A text that `filter` didn't pass on. */
export interface FilteredOut {
  id: string;
  at: number;
  text: string;
}

export interface Search {
  id: 'search-rx' | 'search-rxjs';
  term: string;
  startedAt: number;
  dueAt: number;
  /** Absent while the search runs. */
  end?: { at: number; reason: 'answered' | 'stopped' };
}

export interface StoryBeat {
  id: string;
  title: string;
  /** What stands in backticks is code. */
  caption: string;
  /** 1-based line of `STORY_CODE` that runs or has just run. */
  line: number;
  shot: ShotId;
  /** Ids of values, of filtered texts and of searches, and `output` for the output line itself. */
  focus: string[];
  /** The time of the beat, in ms. */
  now: number;
  values: TimedValue[];
  filteredOut: FilteredOut[];
  searches: Search[];
  /** What this beat adds to the console. */
  prints: string[];
}

const value = (line: TimedValue['line'], at: number, text: string): TimedValue => ({
  id: `${line}-${at}`,
  line,
  at,
  text,
});
const stopped = (at: number, text: string): FilteredOut => ({ id: `stop-${at}`, at, text });

const T1 = value('typed', 100, 'R');
const T2 = value('typed', 200, 'RX');
const T4 = value('typed', 400, 'RXJS');
const T6 = value('typed', 600, '');
const M1 = value('mapped', 100, 'r');
const M2 = value('mapped', 200, 'rx');
const M4 = value('mapped', 400, 'rxjs');
const M6 = value('mapped', 600, '');
const F2 = value('filtered', 200, 'rx');
const F4 = value('filtered', 400, 'rxjs');
const OUT = value('output', 700, 'answer for rxjs');
const S1 = stopped(100, 'r');
const S6 = stopped(600, '');
const RX: Search = { id: 'search-rx', term: 'rx', startedAt: 200, dueAt: 500 };
const RX_STOPPED: Search = { ...RX, end: { at: 400, reason: 'stopped' } };
const RXJS: Search = { id: 'search-rxjs', term: 'rxjs', startedAt: 400, dueAt: 700 };
const RXJS_ANSWERED: Search = { ...RXJS, end: { at: 700, reason: 'answered' } };

export const STORY_BEATS: readonly StoryBeat[] = [
  {
    id: 'subscribed',
    title: 'Nothing is typed, nothing is searched',
    caption:
      'Line 15 subscribes to the chain. From now on, each text that comes into `typed` goes to `map`, then to `filter`, then to `switchMap`. Nothing has been typed yet. So the lines are empty, and no search exists.',
    line: 15,
    shot: 'overview',
    focus: ['output'],
    now: 0,
    values: [],
    filteredOut: [],
    searches: [],
    prints: [],
  },
  {
    id: 'first-letter',
    title: 'map passes its result on at once',
    caption:
      'After 100 ms, the text in the box is `R`. `map` turns it into `r`. Both boxes stand at 100 ms, because `map` waits for nothing. It gets a text and passes the result on in the same moment.',
    line: 12,
    shot: 'chain',
    focus: ['typed-100', 'mapped-100'],
    now: 100,
    values: [T1, M1],
    filteredOut: [],
    searches: [],
    prints: [],
  },
  {
    id: 'too-short',
    title: 'filter stops the short text',
    caption:
      '`filter` passes a text on only if it has at least 2 characters. `r` has 1, so `filter` stops it. Nothing goes further, not even a notice. `switchMap` never learns that there was a text, and no search starts.',
    line: 13,
    shot: 'chain',
    focus: ['stop-100'],
    now: 100,
    values: [T1, M1],
    filteredOut: [S1],
    searches: [],
    prints: [],
  },
  {
    id: 'rx-passes',
    title: 'The second text passes',
    caption:
      'At 200 ms, the text in the box is `RX`. `map` makes it `rx`. It has 2 characters, so `filter` passes it on unchanged. For the first time, a text reaches `switchMap`.',
    line: 13,
    shot: 'chain',
    focus: ['typed-200', 'mapped-200', 'filtered-200'],
    now: 200,
    values: [T1, M1, T2, M2, F2],
    filteredOut: [S1],
    searches: [],
    prints: [],
  },
  {
    id: 'rx-search-starts',
    title: 'switchMap starts a search',
    caption:
      '`switchMap` calls `search` with `rx` and subscribes to the result. This starts the search, still at 200 ms. Here, a search is only a timer of 300 ms. So its answer is due at 500 ms. The dashes show the time that is left.',
    line: 5,
    shot: 'searches',
    focus: ['search-rx'],
    now: 200,
    values: [T1, M1, T2, M2, F2],
    filteredOut: [S1],
    searches: [RX],
    prints: ['search rx'],
  },
  {
    id: 'rxjs-passes',
    title: 'A new text while rx still runs',
    caption:
      'At 400 ms, the text in the box is `RXJS`. `map` makes it `rxjs`, and `filter` passes it on. The search for `rx` is still running. Its answer is due in 100 ms. What does `switchMap` do with the old search?',
    line: 13,
    shot: 'chain',
    focus: ['typed-400', 'mapped-400', 'filtered-400'],
    now: 400,
    values: [T1, M1, T2, M2, F2, T4, M4, F4],
    filteredOut: [S1],
    searches: [RX],
    prints: [],
  },
  {
    id: 'old-search-stops',
    title: 'First, switchMap stops the old search',
    caption:
      'A new text has reached `switchMap`. Before anything else, it unsubscribes from the search for `rx`. That clears the timer, and the program prints `stopped rx`. No answer for `rx` will come. It was the next text that stopped this search, not an answer.',
    line: 14,
    shot: 'searches',
    focus: ['filtered-400', 'search-rx'],
    now: 400,
    values: [T1, M1, T2, M2, F2, T4, M4, F4],
    filteredOut: [S1],
    searches: [RX_STOPPED],
    prints: ['stopped rx'],
  },
  {
    id: 'rxjs-search-starts',
    title: 'Then it starts the new search',
    caption:
      'Only now does `switchMap` call `search` with `rxjs`. This is still the same moment, 400 ms. The answer is due at 700 ms. Because the old search is stopped first, never more than one search runs.',
    line: 5,
    shot: 'searches',
    focus: ['search-rxjs'],
    now: 400,
    values: [T1, M1, T2, M2, F2, T4, M4, F4],
    filteredOut: [S1],
    searches: [RX_STOPPED, RXJS],
    prints: ['search rxjs'],
  },
  {
    id: 'box-cleared',
    title: 'The box is cleared, the search runs on',
    caption:
      "At 600 ms, the box is cleared. The new text is empty: `''`. It has 0 characters, so `filter` stops it. `switchMap` hears nothing, so it stops nothing. The search for `rxjs` keeps running, although the box is empty now.",
    line: 13,
    shot: 'overview',
    focus: ['typed-600', 'stop-600', 'search-rxjs'],
    now: 600,
    values: [T1, M1, T2, M2, F2, T4, M4, F4, T6, M6],
    filteredOut: [S1, S6],
    searches: [RX_STOPPED, RXJS],
    prints: [],
  },
  {
    id: 'answer-arrives',
    title: 'An answer comes, the box is empty',
    caption:
      'At 700 ms, the search for `rxjs` is done. `switchMap` passes its answer on, and line 15 prints `answer for rxjs`. The box has been empty for 100 ms. On a real page, results would now stand under an empty search box.',
    line: 15,
    shot: 'searches',
    focus: ['search-rxjs', 'output-700'],
    now: 700,
    values: [T1, M1, T2, M2, F2, T4, M4, F4, T6, M6, OUT],
    filteredOut: [S1, S6],
    searches: [RX_STOPPED, RXJS_ANSWERED],
    prints: ['answer for rxjs'],
  },
  {
    id: 'the-rule',
    title: 'Only a text that arrives stops it',
    caption:
      "`switchMap` stops the old search only when a new text reaches it. The empty text never did, because `filter` stopped it. The output stays open. No search runs any more, but `typed` hasn't completed, so another text could still come.",
    line: 14,
    shot: 'overview',
    focus: ['stop-600', 'output'],
    now: 700,
    values: [T1, M1, T2, M2, F2, T4, M4, F4, T6, M6, OUT],
    filteredOut: [S1, S6],
    searches: [RX_STOPPED, RXJS_ANSWERED],
    prints: [],
  },
];

/** The text in the search box now. */
export const boxText = (beat: StoryBeat): string =>
  beat.values.filter((v) => v.line === 'typed').at(-1)?.text ?? '';

/** The last text that `switchMap` has heard of. */
export const lastReached = (beat: StoryBeat): TimedValue | undefined =>
  beat.values.filter((v) => v.line === 'filtered').at(-1);

export const runningSearches = (beat: StoryBeat): Search[] => beat.searches.filter((s) => !s.end);

/** Why `filter` stopped a text. */
export const stopReason = (text: string): string =>
  `${text.length} ${text.length === 1 ? 'character' : 'characters'}, stopped`;

/** What stands at one time on one line. */
export interface Moment {
  line: LineId;
  kind: 'value' | 'filtered-out' | 'started' | 'answered' | 'stopped';
}

/** Everything that stands at this time, from top to bottom. */
export function sameMoment(beat: StoryBeat, at: number): Moment[] {
  const moments: Moment[] = [
    ...beat.values
      .filter((v) => v.at === at)
      .map((v) => ({ line: v.line, kind: 'value' as const })),
    ...beat.filteredOut
      .filter((s) => s.at === at)
      .map(() => ({ line: 'filtered' as const, kind: 'filtered-out' as const })),
    ...beat.searches.flatMap((s): Moment[] => {
      if (s.startedAt === at) return [{ line: s.id, kind: 'started' }];
      return s.end?.at === at ? [{ line: s.id, kind: s.end.reason }] : [];
    }),
  ];
  return moments.sort((a, b) => LINES.indexOf(a.line) - LINES.indexOf(b.line));
}

/** Every line printed up to a beat, and how many of them the beat itself printed. */
export function consoleAt(index: number): { lines: string[]; fresh: number } {
  return {
    lines: STORY_BEATS.slice(0, index + 1).flatMap((b) => b.prints),
    fresh: STORY_BEATS[index].prints.length,
  };
}

const LINE_NOTES: Record<string, string> = {
  'old-search-stops': 'Line 14 unsubscribes. The function in line 7 then prints the stop.',
  'answer-arrives': 'Line 6 makes the answer, and line 15 prints it.',
  'the-rule': 'No code is running. Line 14 is marked because the rule is about it.',
};

/** The text under the code, where the marked line needs one. */
export const lineNote = (beat: StoryBeat): string | undefined => LINE_NOTES[beat.id];

export const isFocused = (beat: StoryBeat, key: string): boolean => beat.focus.includes(key);
