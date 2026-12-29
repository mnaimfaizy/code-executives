import { describe, expect, it } from 'vitest';
import {
  PLAYGROUND_CODE,
  STORY_BEATS,
  STORY_CODE,
  comparisonsFor,
  comparisonsInRow,
  counterText,
  isFocused,
  lookupsFor,
  seenText,
  tableRows,
  type Comparison,
  type FunctionName,
  type Lookup,
  type StoryBeat,
} from './onlyOneLoopStory';

const LINES = STORY_CODE.split('\n');
const beat = (id: string): StoryBeat => STORY_BEATS.find((b) => b.id === id)!;
const words = (text: string) => text.split(/\s+/).length;

// ---- Runs of the shown code -------------------------------------------------------------

/** What has happened when `seen` has just been asked about one name. */
interface Moment {
  seen: string[];
  comparisons: Comparison[];
  lookups: Lookup[];
}
interface Run {
  result: boolean;
  moments: Moment[];
}

/**
 * Runs one function of STORY_CODE, unchanged, on `names`. It gets a Set that records each `has`,
 * and while it runs, `includes` records each element that it reads, in the standard's order.
 */
function run(name: FunctionName, names: string[]): Run {
  const moments: Moment[] = [];
  const comparisons: Comparison[] = [];
  const lookups: Lookup[] = [];
  const record = (seen: string[]) =>
    moments.push({ seen, comparisons: [...comparisons], lookups: [...lookups] });

  class WatchedSet extends Set<string> {
    override has(value: string): boolean {
      const found = super.has(value);
      lookups.push({ row: moments.length, found });
      record([...this]);
      return found;
    }
  }
  const load = new Function(
    'Set',
    'console',
    `${STORY_CODE}\nreturn { hasRepeatArray, hasRepeatSet };`
  );
  const functions = load(WatchedSet, { log: () => undefined }) as Record<
    FunctionName,
    (names: string[]) => boolean
  >;
  // Loading runs line 20 once
  moments.length = comparisons.length = lookups.length = 0;

  const original = Array.prototype.includes;
  Array.prototype.includes = function (this: string[], value: string) {
    const row = moments.length;
    let found = false;
    for (let i = 0; i < this.length && !found; i++) {
      found = this[i] === value;
      comparisons.push({ row, with: i, same: found });
    }
    record([...this]);
    return found;
  };
  try {
    return { result: functions[name](names), moments };
  } finally {
    Array.prototype.includes = original;
  }
}
const last = ({ moments }: Run): Moment => moments[moments.length - 1];
const different = (n: number) => Array.from({ length: n }, (_, i) => `name ${i}`);

/** Runs a program and returns what it prints. */
function output(code: string): string[] {
  const printed: string[] = [];
  new Function('console', code)({ log: (...args: unknown[]) => printed.push(args.join(' ')) });
  return printed;
}

// ---- The beats --------------------------------------------------------------------------

describe('the beats of Only One Loop', () => {
  it('are 11, with unique ids, short titles and captions, and lines of the code', () => {
    expect(STORY_BEATS).toHaveLength(11);
    expect(new Set(STORY_BEATS.map(({ id }) => id)).size).toBe(11);
    expect(LINES).toHaveLength(20);
    for (const { id, title, caption, line } of STORY_BEATS) {
      expect(words(title), id).toBeLessThanOrEqual(8);
      expect(words(caption), id).toBeLessThanOrEqual(60);
      expect(line, id).toBeGreaterThanOrEqual(1);
      expect(line, id).toBeLessThanOrEqual(20);
      expect(caption.split('`').length % 2, `${id}: backticks in pairs`).toBe(1);
    }
  });

  it('mark the line that asks `seen`, and the list on the first beat', () => {
    expect(LINES[3]).toContain('seen.includes(name)');
    expect(LINES[12]).toContain('seen.has(name)');
    expect(LINES[18]).toBe("const names = ['Ana', 'Ben', 'Cleo', 'Dan'];");
    for (const { id, runs, line } of STORY_BEATS.slice(1))
      expect(line, id).toBe(runs === 'hasRepeatSet' ? 13 : 4);
    expect(STORY_BEATS[0].line).toBe(19);
  });

  it('say so under the code wherever the list is not the one of line 19, or nothing runs', () => {
    for (const { id, names, lineNote } of STORY_BEATS.slice(1)) {
      const asShown = LINES[18].includes(`[${names.map((name) => `'${name}'`).join(', ')}]`);
      expect(Boolean(lineNote), id).toBe(!asShown);
    }
    expect(beat('early-stop').lineNote).toContain(
      `[${beat('early-stop')
        .names.map((name) => `'${name}'`)
        .join(', ')}]`
    );
  });

  it('focus only what is there', () => {
    for (const b of STORY_BEATS) {
      const there = [
        'names',
        'comparisons',
        'lookups',
        ...b.names.map((_, i) => `name-${i}`),
        ...(b.comparisons ?? []).map((c) => `cmp-${c.row}-${c.with}`),
        ...(b.lookups ?? []).map(({ row }) => `look-${row}`),
        ...b.table.map((n) => `row-${n}`),
        ...(b.classes ? ['classes'] : []),
      ];
      expect(b.focus.length, b.id).toBeGreaterThan(0);
      for (const key of b.focus) {
        expect(there, `${b.id}: ${key}`).toContain(key);
        expect(isFocused(b, key)).toBe(true);
      }
      expect(isFocused(b, 'nothing')).toBe(false);
    }
  });

  it('keep what the first four names have shown', () => {
    const four = STORY_BEATS.slice(1, 5);
    four.slice(1).forEach((b, i) => {
      expect(b.names).toBe(four[i].names);
      expect(b.comparisons).toEqual(expect.arrayContaining(four[i].comparisons!));
      expect(b.seen!.slice(0, four[i].seen!.length)).toEqual(four[i].seen);
    });
  });

  it('never say that the Set version is O(n) without “on average”', () => {
    const texts = STORY_BEATS.flatMap(({ caption }) => caption.split(/(?<=\.) /));
    const set = texts.filter((text) => /O\(n\)/.test(text));
    expect(set.length).toBeGreaterThan(0);
    for (const text of set) expect(text).toContain('on average');
    const [, , lookups] = tableRows(beat('the-classes')).find(({ key }) => key === 'big-o')!.cells;
    expect(lookups).toBe('O(n) on average');
  });
});

describe('the snapshots', () => {
  it.each(STORY_BEATS.filter(({ runs }) => runs).map((b) => [b.id, b] as const))(
    '%s equals the run of the shown code',
    (_, b) => {
      const moment = run(b.runs!, b.names).moments[b.current!];
      expect(b.seen).toEqual(moment.seen);
      if (b.runs === 'hasRepeatArray') expect(b.comparisons).toEqual(moment.comparisons);
      else expect(b.lookups).toEqual(moment.lookups);
    }
  );

  it('show the other function’s whole run on the same list, or nothing', () => {
    for (const b of STORY_BEATS) {
      const array = last(run('hasRepeatArray', b.names)).comparisons;
      const set = last(run('hasRepeatSet', b.names)).lookups;
      if (b.comparisons && b.runs !== 'hasRepeatArray') expect(b.comparisons).toEqual(array);
      if (b.lookups) expect(b.lookups, b.id).toEqual(set);
    }
  });

  it('tell “not run yet” from “nothing to compare”', () => {
    expect(STORY_BEATS.filter((b) => b.comparisons === null).map(({ id }) => id)).toEqual([
      'two-functions',
    ]);
    expect(beat('ana').comparisons).toEqual([]);
    expect(STORY_BEATS.flatMap((b, i) => (b.lookups === null ? [i + 1] : []))).toEqual([
      1, 2, 3, 4, 5, 7,
    ]);
    expect(STORY_BEATS.map((b) => counterText(b.comparisons)).join(' ')).toBe(
      '– 0 1 3 6 6 28 28 28 28 1'
    );
    expect(STORY_BEATS.map((b) => counterText(b.lookups)).join(' ')).toBe('– – – – – 4 – 8 8 8 2');
  });

  it('stop early only on the last list', () => {
    for (const { id, names } of STORY_BEATS)
      for (const name of ['hasRepeatArray', 'hasRepeatSet'] as const)
        expect(run(name, names).result, `${id}, ${name}`).toBe(id === 'early-stop');
    expect(beat('early-stop').comparisons).toEqual([{ row: 1, with: 0, same: true }]);
    const others = STORY_BEATS.filter(({ id }) => id !== 'early-stop');
    expect(others.flatMap((b) => b.comparisons ?? []).some(({ same }) => same)).toBe(false);
  });

  it('name what `seen` is', () => {
    expect(seenText(beat('two-functions'))).toBeNull();
    expect(seenText(beat('ana'))).toBe('seen is a list, still empty');
    expect(seenText(beat('dan'))).toBe('seen is a list');
    expect(seenText(beat('set-four'))).toBe('seen is a Set');
  });
});

describe('the aha beats', () => {
  it('dan: one `for` per function, but a row gets longer with each name', () => {
    const dan = beat('dan');
    expect(dan.names.map((_, row) => comparisonsInRow(dan, row))).toEqual([0, 1, 2, 3]);
    const [array, set] = STORY_CODE.split('function hasRepeatSet');
    for (const code of [array, set]) expect(code.match(/\bfor \(/g)).toHaveLength(1);
    expect(dan.comparisons!.length).toBeGreaterThan(dan.names.length);
  });

  it('the-table: twice the names, twice the lookups, about four times the comparisons', () => {
    const sizes = beat('the-table').table;
    expect(sizes).toEqual([4, 8, 16, 32]);
    const factors = sizes.slice(1).map((n, i) => {
      expect(n).toBe(2 * sizes[i]);
      expect(lookupsFor(n)).toBe(2 * lookupsFor(sizes[i]));
      return comparisonsFor(n) / comparisonsFor(sizes[i]);
    });
    expect(factors.map((factor) => factor.toFixed(2))).toEqual(['4.67', '4.29', '4.13']);
    expect(factors.every((factor, i) => factor > 4 && (i === 0 || factor < factors[i - 1]))).toBe(
      true
    );
  });

  it.each([4, 8, 16, 32])('counts for %i different names what the code really does', (n) => {
    expect(last(run('hasRepeatArray', different(n))).comparisons).toHaveLength(comparisonsFor(n));
    expect(last(run('hasRepeatSet', different(n))).lookups).toHaveLength(lookupsFor(n));
  });
});

describe('the words', () => {
  it('give the numbers of the counters and the table', () => {
    const numbers = (id: string) => (beat(id).caption.match(/\d+/g) ?? []).map(Number);
    expect(numbers('dan')).toEqual([comparisonsFor(4)]);
    expect(beat('set-four').caption).toContain('four in total');
    expect(numbers('eight-names')).toEqual([comparisonsFor(4), comparisonsFor(8)]);
    expect(numbers('set-eight')).toEqual([lookupsFor(8), lookupsFor(4), comparisonsFor(8)]);
    expect(numbers('the-table')).toEqual([16, 32, ...[4, 8, 16, 32].map(comparisonsFor)]);
    expect(beat('early-stop').caption).toContain('after two lookups');
    expect(beat('early-stop').lookups).toHaveLength(2);
  });
});

describe('the code', () => {
  it('prints false for both functions, as shown', () => {
    expect(output(STORY_CODE)).toEqual(['false false']);
  });

  it('has a Playground version that counts the same work', () => {
    expect(output(PLAYGROUND_CODE)).toEqual(['4 6 4']);
    const eight = `['${beat('eight-names').names.join("', '")}']`;
    expect(output(PLAYGROUND_CODE.replace(/\['Ana'.*\]/, eight))).toEqual(['8 28 8']);
  });
});
