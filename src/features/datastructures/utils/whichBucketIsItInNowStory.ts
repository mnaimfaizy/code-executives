/**
 * Which Bucket Is It in Now?: one beat model, rendered by a 2D (SVG) view only.
 * Spec: docs/stories/datastructures/which-bucket-is-it-in-now.md
 *
 * Four keys go into a small hash table, the table doubles, and one key is looked up. Every beat
 * is a full snapshot of the arrays, the entries and the variables. The test traces STORY_CODE
 * and compares.
 */

import type { HeapObject, Slot, Snapshot, StackFrame } from '../../../shared/snapshot';
import { getReachable } from '../../../shared/snapshot';

/** 2D only, and the whole drawing always shows: a shot only says where to look. */
export type ShotId = 'overview' | 'table' | 'resize';
export type Key = 'tea' | 'rice' | 'egg' | 'cake';
/** `first` has 4 buckets, `second` has 8. */
export type ArrayId = 'first' | 'second';

/** Object ids: `first`, `second`, and each entry's key. */
export interface StoryBeat extends Snapshot<HeapObject<'array' | 'object'>> {
  id: string;
  title: string;
  /** Code in a caption or title stands in backticks. */
  caption: string;
  /** 1-based line in STORY_CODE. */
  line: number;
  shot: ShotId;
  /** The call that is running. Absent on beat 1. */
  call?: string;
  /** Keys whose bucket number this beat works out, in the program's order. */
  calculated: Key[];
  /** An object (`egg`, `first`) or a slot (`first.1`, `rice.next`). */
  focus: string[];
}

/** The whole program. The Playground example is this same string. */
export const STORY_CODE = `function hashCode(text) {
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
console.log(get('egg'));`;

/** The part of the program that the code panel shows. */
export interface Excerpt {
  /** First and last line, both 1-based and included. */
  from: number;
  to: number;
}

const EXCERPTS: Excerpt[] = [
  { from: 1, to: 7 },
  { from: 9, to: 10 },
  { from: 12, to: 22 },
  { from: 24, to: 34 },
  { from: 36, to: 46 },
  { from: 48, to: 61 },
];

/** The part of the program that holds this beat's line. */
export const excerptFor = (beat: Pick<StoryBeat, 'line'>): Excerpt =>
  EXCERPTS.find(({ from, to }) => beat.line >= from && beat.line <= to)!;

/** Lines of the longest excerpt: the panel keeps this height, so the drawing never jumps. */
export const EXCERPT_LINES = Math.max(...EXCERPTS.map(({ from, to }) => to - from + 1));

/** What the calls store, and the hash code that `hashCode` gives each key. */
const ENTRIES: Record<Key, { value: number; hash: number }> = {
  tea: { value: 3, hash: 114704 },
  rice: { value: 2, hash: 3500249 },
  egg: { value: 1, hash: 100357 },
  cake: { value: 4, hash: 3045944 },
};

const value = (name: string, text: string | number): Slot => ({ name, value: String(text) });
/** A slot that leads to an object, or holds `null`. */
const link = (name: string, refId?: string): Slot =>
  refId === undefined ? value(name, 'null') : { name, refId };
const text = (key: Key) => `'${key}'`;

/** A call of `set`. `found` once it has the hash code and has looked for the key in vain. */
const setting = (key: Key, found = false): StackFrame => ({
  id: 'set',
  name: `set(${text(key)}, ${ENTRIES[key].value})`,
  slots: [
    value('key', text(key)),
    value('value', ENTRIES[key].value),
    ...(found ? [value('hash', ENTRIES[key].hash), link('entry')] : []),
  ],
});
const hashing = (key: Key): StackFrame => ({
  id: 'hashCode',
  name: `hashCode(${text(key)})`,
  slots: [value('text', text(key)), value('hash', ENTRIES[key].hash)],
});
const placing = (key: Key, index: number, last?: Key): StackFrame => ({
  id: 'place',
  name: 'place({…})',
  slots: [link('entry', key), value('index', index), ...(last ? [link('last', last)] : [])],
});
/** A call of `resize`. `entry` is the entry that its loop has placed last. */
const resizing = (entry?: Key): StackFrame => ({
  id: 'resize',
  name: 'resize()',
  slots: [link('old', 'first'), ...(entry ? [link('entry', entry), link('next')] : [])],
});
const getting = (key: Key): StackFrame => ({
  id: 'get',
  name: `get(${text(key)})`,
  slots: [value('key', text(key)), value('hash', ENTRIES[key].hash), link('entry', key)],
});

/** The chain in each bucket that is not empty. */
type Chains = Record<number, Key[]>;

interface State {
  /** The array of 4. After an entry has moved, its old place still leads to it. */
  first?: Chains;
  /** The array of 8. */
  second?: Chains;
  size: number;
  /** The calls above the global frame, first call first. */
  frames: StackFrame[];
}

const array = (id: ArrayId, length: number, chains: Chains): HeapObject<'array'> => ({
  id,
  label: 'Array',
  kind: 'array',
  slots: Array.from({ length }, (_, i) => link(String(i), chains[i]?.[0])),
  state: 'live',
});

/** One beat's snapshot. The program's own table is the array of 8 as soon as it exists. */
function state({ first, second, size, frames }: State): Pick<StoryBeat, 'frames' | 'objects'> {
  const chains = [...Object.values(first ?? {}), ...Object.values(second ?? {})];
  const nextOf = (key: Key) =>
    chains
      .flatMap((chain) => (chain.includes(key) ? [chain[chain.indexOf(key) + 1]] : []))
      .find((next) => next !== undefined);
  const keys = (Object.keys(ENTRIES) as Key[]).filter((key) => chains.flat().includes(key));
  return {
    frames: [
      {
        id: 'global',
        name: 'global',
        slots: [link('buckets', second ? 'second' : 'first'), value('size', size)],
      },
      ...frames,
    ],
    objects: [
      ...(first ? [array('first', 4, first)] : []),
      ...(second ? [array('second', 8, second)] : []),
      ...keys.map((key): HeapObject<'object'> => ({
        id: key,
        label: 'Object',
        kind: 'object',
        slots: [
          value('key', text(key)),
          value('value', ENTRIES[key].value),
          value('hash', ENTRIES[key].hash),
          link('next', nextOf(key)),
        ],
        state: 'live',
      })),
    ],
  };
}

export const STORY_BEATS: StoryBeat[] = [
  {
    id: 'empty-table',
    title: 'Four empty buckets',
    caption:
      'This is a small hash table for teaching. `buckets` is an array with four places, called buckets, numbered 0 to 3. Each one holds `null`, so the table is empty. We will add four keys. The table grows on the way. Which keys that share a bucket end up apart, and why?',
    line: 10,
    shot: 'overview',
    ...state({ first: {}, size: 0, frames: [] }),
    calculated: [],
    focus: ['first'],
  },
  {
    id: 'hash-code',
    title: 'First, a hash code',
    caption:
      "`set('tea', 3)` must choose a bucket. It starts with `hashCode`, which turns the text `'tea'` into the number 114704. The same text always gives the same number. This is not a bucket number yet: the table has only buckets 0 to 3. Nothing has been stored so far.",
    line: 6,
    shot: 'table',
    call: "set('tea', 3)",
    ...state({ first: {}, size: 0, frames: [setting('tea'), hashing('tea')] }),
    calculated: [],
    focus: ['first'],
  },
  {
    id: 'bucket-number',
    title: 'Then, a bucket number',
    caption:
      '`114704 & 3` gives 0, so tea goes into bucket 0. The 3 is the number of buckets minus one. With four buckets, `& 3` always gives a number from 0 to 3. The entry keeps its hash code, next to its key and its value.',
    line: 16,
    shot: 'table',
    call: "set('tea', 3)",
    ...state({ first: { 0: ['tea'] }, size: 0, frames: [setting('tea', true), placing('tea', 0)] }),
    calculated: ['tea'],
    focus: ['first.0', 'tea'],
  },
  {
    id: 'second-key',
    title: 'Rice goes into bucket 1',
    caption:
      'The same two steps for rice: its hash code is 3500249, and `3500249 & 3` gives 1. Bucket 1 is empty, so the entry goes straight in. Tea and rice are in different buckets.',
    line: 16,
    shot: 'table',
    call: "set('rice', 2)",
    ...state({
      first: { 0: ['tea'], 1: ['rice'] },
      size: 1,
      frames: [setting('rice', true), placing('rice', 1)],
    }),
    calculated: ['rice'],
    focus: ['first.1', 'rice'],
  },
  {
    id: 'collision',
    title: 'Egg gets the same bucket',
    caption:
      '`100357 & 3` is 1 as well. Two keys in one bucket are called a collision. Nothing is overwritten: egg joins the chain, and rice now links to it. Look at the hash codes, 3500249 and 100357. They are different, and still give the same bucket.',
    line: 21,
    shot: 'table',
    call: "set('egg', 1)",
    ...state({
      first: { 0: ['tea'], 1: ['rice', 'egg'] },
      size: 2,
      frames: [setting('egg', true), placing('egg', 1, 'rice')],
    }),
    calculated: ['egg'],
    focus: ['first.1', 'rice.next', 'rice', 'egg'],
  },
  {
    id: 'over-the-limit',
    title: 'Four entries are too many',
    caption:
      'Cake gets bucket 0 and joins the chain behind tea. Now the table has 4 entries. Its limit is three quarters of the number of buckets, which is 3. 4 is more than 3, so the condition is true, and `resize` runs next. With more buckets, the chains can stay short.',
    line: 60,
    shot: 'table',
    call: "set('cake', 4)",
    ...state({
      first: { 0: ['tea', 'cake'], 1: ['rice', 'egg'] },
      size: 4,
      frames: [setting('cake', true)],
    }),
    calculated: ['cake'],
    focus: ['cake', 'tea.next', 'first'],
  },
  {
    id: 'new-array',
    title: 'A new array with eight buckets',
    caption:
      '`buckets` is now a new array with eight places, all empty. `old` still leads to the array with the four entries. With eight buckets, the calculation uses `& 7` instead of `& 3`. So `get` may look in a different bucket from now on, and every entry has to be placed again.',
    line: 26,
    shot: 'resize',
    call: "set('cake', 4)",
    ...state({
      first: { 0: ['tea', 'cake'], 1: ['rice', 'egg'] },
      second: {},
      size: 4,
      frames: [setting('cake', true), resizing()],
    }),
    calculated: [],
    focus: ['first', 'second'],
  },
  {
    id: 'stay-together',
    title: 'Tea and cake stay together',
    caption:
      'The loop places the entries of old bucket 0 again, one at a time. `114704 & 7` is 0, and `3045944 & 7` is 0 too. Both go into new bucket 0 and share a bucket again. More buckets do not always separate two keys. The old array still links to tea.',
    line: 30,
    shot: 'resize',
    call: "set('cake', 4)",
    ...state({
      first: { 0: ['tea'], 1: ['rice', 'egg'] },
      second: { 0: ['tea', 'cake'] },
      size: 4,
      frames: [setting('cake', true), resizing('cake')],
    }),
    calculated: ['tea', 'cake'],
    focus: ['second.0', 'tea', 'cake', 'tea.next'],
  },
  {
    id: 'separate',
    title: 'Rice and egg separate',
    caption:
      '`3500249 & 7` is 1, but `100357 & 7` is 5. In binary, `& 3` keeps the last two digits of a hash code: 01 for both keys. `& 7` keeps three: 001 for rice and 101 for egg. That third digit was always different. Now it counts.',
    line: 30,
    shot: 'resize',
    call: "set('cake', 4)",
    ...state({
      first: { 0: ['tea'], 1: ['rice'] },
      second: { 0: ['tea', 'cake'], 1: ['rice'], 5: ['egg'] },
      size: 4,
      frames: [setting('cake', true), resizing('egg')],
    }),
    calculated: ['rice', 'egg'],
    focus: ['second.1', 'second.5', 'rice', 'egg'],
  },
  {
    id: 'same-hash-codes',
    title: 'No hash code has changed',
    caption:
      '`resize` has finished, and nothing in the program links to the old array any more. Every entry has the same hash code as before. `resize` read the stored numbers and never called `hashCode`. It worked out only the bucket numbers again, and only egg got a different one.',
    line: 60,
    shot: 'overview',
    call: "set('cake', 4)",
    ...state({
      first: { 0: ['tea'], 1: ['rice'] },
      second: { 0: ['tea', 'cake'], 1: ['rice'], 5: ['egg'] },
      size: 4,
      frames: [setting('cake', true)],
    }),
    calculated: [],
    focus: ['tea', 'rice', 'egg', 'cake'],
  },
  {
    id: 'find-egg',
    title: 'Looking up egg',
    caption:
      "`get('egg')` works out the hash code again, 100357, and `100357 & 7` leads to bucket 5. The first entry there has the same hash code and then also the same key, so `get` returns its value, 1. Bucket 1 would not have helped: only rice is there now.",
    line: 41,
    shot: 'overview',
    call: "get('egg')",
    ...state({
      second: { 0: ['tea', 'cake'], 1: ['rice'], 5: ['egg'] },
      size: 4,
      frames: [getting('egg')],
    }),
    calculated: ['egg'],
    focus: ['second.5', 'egg'],
  },
];

const objectOf = (beat: StoryBeat, id: string) => beat.objects.find((o) => o.id === id);
const slotOf = (owner: { slots: Slot[] } | undefined, name: string) =>
  owner?.slots.find((slot) => slot.name === name);

/** The array that `buckets` holds. */
export const tableOf = (beat: StoryBeat): ArrayId =>
  slotOf(beat.frames[0], 'buckets')!.refId as ArrayId;
/** The other array, if the beat has it. */
export const oldArrayOf = (beat: StoryBeat): ArrayId | undefined =>
  (['first', 'second'] as const).find((id) => id !== tableOf(beat) && objectOf(beat, id));

/** Number of buckets of an array. */
export const lengthOf = (beat: StoryBeat, id: ArrayId): number =>
  objectOf(beat, id)?.slots.length ?? 0;

/** The key that a slot leads to: `first.1`, `rice.next`. */
export const linkOf = (beat: StoryBeat, owner: string, slot: string): Key | undefined =>
  slotOf(objectOf(beat, owner), slot)?.refId as Key | undefined;

/** The keys from that place on, following `next`. */
export function chainOf(beat: StoryBeat, id: ArrayId, bucket: number): Key[] {
  const chain: Key[] = [];
  let key = linkOf(beat, id, String(bucket));
  while (key !== undefined) {
    chain.push(key);
    key = linkOf(beat, key, 'next');
  }
  return chain;
}

export interface Place {
  array: ArrayId;
  bucket: number;
  /** 0 for the first entry of the chain. */
  position: number;
}

/**
 * Where an entry is drawn: in the table if `buckets` leads to it, and otherwise in the old
 * array. Undefined if neither leads to it.
 */
export function placeOf(beat: StoryBeat, key: Key): Place | undefined {
  for (const array of [tableOf(beat), oldArrayOf(beat)]) {
    if (!array) continue;
    for (let bucket = 0; bucket < lengthOf(beat, array); bucket++) {
      const position = chainOf(beat, array, bucket).indexOf(key);
      if (position >= 0) return { array, bucket, position };
    }
  }
  return undefined;
}

/** The entries that exist on a beat. */
export const keysOf = (beat: StoryBeat): Key[] =>
  beat.objects.filter((o) => o.kind === 'object').map((o) => o.id as Key);

/** The hash code that the entry stores. */
export const hashOf = (beat: StoryBeat, key: Key): number =>
  Number(slotOf(objectOf(beat, key), 'hash')!.value);
export const valueOf = (beat: StoryBeat, key: Key): string =>
  slotOf(objectOf(beat, key), 'value')!.value!;

/** The program's own calculation. */
export const bucketFor = (hash: number, length: number): number => hash & (length - 1);
export const lastBinaryDigits = (hash: number, count: number): string =>
  bucketFor(hash, 2 ** count)
    .toString(2)
    .padStart(count, '0');

/** Nothing in the program leads to the old array any more. */
export const isOldArrayUnused = (beat: StoryBeat): boolean => {
  const old = oldArrayOf(beat);
  return old !== undefined && !getReachable(beat).has(old);
};

/** The table is full enough to grow: the condition on the last line of `set`. */
const limitOf = (beat: StoryBeat) => lengthOf(beat, tableOf(beat)) * 0.75;
const sizeOf = (beat: StoryBeat) => Number(slotOf(beat.frames[0], 'size')!.value);

/** The lines of the calculation, from the snapshot alone. */
export function calculationText(beat: StoryBeat): string[] {
  const top = beat.frames[beat.frames.length - 1];
  const length = lengthOf(beat, tableOf(beat));
  if (top.id === 'hashCode') return [top.name, `= ${slotOf(top, 'hash')!.value}`];
  if (isOldArrayUnused(beat)) return ['nothing links to', 'the old array'];
  if (top.id === 'resize' && beat.calculated.length === 0) {
    const before = lengthOf(beat, oldArrayOf(beat)!);
    return [`buckets.length: ${before} → ${length}`, `& ${before - 1} → & ${length - 1}`];
  }
  return [
    ...beat.calculated.map((key) => {
      const hash = hashOf(beat, key);
      return `${key}: ${hash} & ${length - 1} = ${bucketFor(hash, length)}`;
    }),
    ...(sizeOf(beat) > limitOf(beat) ? [`size ${sizeOf(beat)} > limit ${limitOf(beat)}`] : []),
    ...(top.id === 'get' ? [`returns ${valueOf(beat, slotOf(top, 'entry')!.refId as Key)}`] : []),
  ];
}

export interface DigitsRow {
  key: Key;
  /** For example `01 = 1`, with the old and with the new number of buckets. */
  before: string;
  after: string;
}

/** Why two keys of one old bucket separate, on the beat that separates them. */
export function digitsTable(beat: StoryBeat): { head: string[]; rows: DigitsRow[] } | undefined {
  const old = oldArrayOf(beat);
  if (!old) return undefined;
  const lengths = [lengthOf(beat, old), lengthOf(beat, tableOf(beat))];
  const buckets = beat.calculated.map((key) => bucketFor(hashOf(beat, key), lengths[1]));
  if (new Set(buckets).size < 2) return undefined;
  const cell = (key: Key, length: number) => {
    const hash = hashOf(beat, key);
    return `${lastBinaryDigits(hash, Math.log2(length))} = ${bucketFor(hash, length)}`;
  };
  return {
    head: lengths.map((length) => `& ${length - 1}`),
    rows: beat.calculated.map((key) => ({
      key,
      before: cell(key, lengths[0]),
      after: cell(key, lengths[1]),
    })),
  };
}

/** A beat with two placements has a state in between. */
export const hasTwoPlacements = (index: number): boolean =>
  STORY_BEATS[index].calculated.length === 2;

/**
 * The state after the first of a beat's two placements: nothing in the arrays leads to the
 * second entry, because `place` has cleared the link to it. Only the variable `next` holds it.
 */
export function afterFirstPlacement(beat: StoryBeat): StoryBeat {
  const [, second] = beat.calculated;
  return {
    ...beat,
    objects: beat.objects.map((object) => ({
      ...object,
      slots: object.slots.map((slot) => (slot.refId === second ? link(slot.name) : slot)),
    })),
  };
}

export const isFocused = (beat: StoryBeat, key: string): boolean => beat.focus.includes(key);
