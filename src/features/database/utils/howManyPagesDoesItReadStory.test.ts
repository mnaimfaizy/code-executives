import { describe, expect, it } from 'vitest';
import {
  STORY_BEATS,
  STORY_CODE,
  buildIndex,
  counterText,
  growthFor,
  indexPagesOf,
  isIndexPage,
  lookupPages,
  matchesOnReadPages,
  pathLinks,
  scanPages,
  tablePageOf,
  type StoryBeat,
} from './howManyPagesDoesItReadStory';

const LINES = STORY_CODE.split('\n');
const index = (id: string) => STORY_BEATS.findIndex((beat) => beat.id === id);
const beatOf = (id: string) => STORY_BEATS[index(id)];
const words = (text: string) => text.split(/\s+/).length;
/** The beats with pages: the last one shows only bars. */
const PAGES = STORY_BEATS.filter((beat) => !beat.growth);
const FIRST = STORY_BEATS[0];
const WITH_INDEX = beatOf('create-index');
const NUMBERS = Array.from({ length: 36 }, (_, i) => 101 + i);

describe('the How Many Pages Does It Read? beats', () => {
  it('are eleven, with unique ids, short titles and captions, and lines in the script', () => {
    expect(STORY_BEATS).toHaveLength(11);
    expect(new Set(STORY_BEATS.map((beat) => beat.id)).size).toBe(11);
    for (const beat of STORY_BEATS) {
      expect(words(beat.title), beat.id).toBeLessThanOrEqual(8);
      expect(words(beat.caption), beat.id).toBeLessThanOrEqual(60);
      expect(LINES[beat.line - 1]?.trim(), beat.id).toBeTruthy();
      expect(beat.caption.split('`').length % 2, beat.id).toBe(1);
      expect(beat.title + beat.caption).not.toContain("'");
    }
  });

  it('focus, read and lead only to what the beat holds', () => {
    for (const beat of STORY_BEATS) {
      const pages = [...beat.table, ...indexPagesOf(beat)].map((page) => page.id);
      const numbers = [
        ...beat.table.flatMap((page) => page.rows.map((key) => `${page.id}.${key}`)),
        ...indexPagesOf(beat).flatMap((page) =>
          ('entries' in page
            ? page.entries.map((e) => e.key)
            : page.branches.map((b) => b.firstKey)
          ).map((key) => `${page.id}.${key}`)
        ),
      ];
      const bars = beat.growth?.map(({ rows }) => `growth.${rows}`) ?? [];
      for (const key of beat.focus) expect([...pages, ...numbers, ...bars], beat.id).toContain(key);
      for (const id of beat.read) expect(pages, beat.id).toContain(id);
      expect(new Set(beat.read).size, beat.id).toBe(beat.read.length);
      if (beat.leadsTo) {
        expect(pages).toContain(beat.leadsTo);
        expect(beat.read).not.toContain(beat.leadsTo);
      }
    }
  });

  it('mark a line in the statement that the query names', () => {
    // A statement ends with a semicolon
    const statementAt = (line: number) => {
      let from = line - 1;
      while (from > 0 && !LINES[from - 1].endsWith(';')) from--;
      let to = line - 1;
      while (!LINES[to].endsWith(';')) to++;
      return LINES.slice(from, to + 1).join('\n');
    };
    const created = LINES.findIndex((text) => text.startsWith('CREATE INDEX')) + 1;
    for (const beat of STORY_BEATS) {
      if (!beat.query) continue;
      const { from, to } = beat.query;
      const statement = statementAt(beat.line);
      expect(statement).toContain('SELECT * FROM orders');
      expect(statement).toContain(from === to ? `= ${from}` : `BETWEEN ${from} AND ${to}`);
      // The same query stands before and after CREATE INDEX
      expect(beat.line > created, beat.id).toBe(beat.query.kind === 'lookup');
      expect(beat.index !== undefined, beat.id).toBe(beat.query.kind === 'lookup');
    }
    expect(WITH_INDEX.line).toBe(created);
    expect(beatOf('growth').line).toBe(beatOf('fetch-row').line);
  });
});

describe('the table and the index', () => {
  it('has the same 36 rows on the same 12 pages from beat 1 to beat 10', () => {
    expect(PAGES).toHaveLength(10);
    for (const beat of PAGES) expect(beat.table).toEqual(FIRST.table);
    expect(FIRST.table.map((page) => page.rows.length)).toEqual(Array(12).fill(3));
    expect(FIRST.table.flatMap((page) => page.rows).sort()).toEqual(NUMBERS);
  });

  it('builds the index of each beat from its table', () => {
    for (const beat of PAGES.slice(3)) expect(beat.index).toEqual(buildIndex(beat.table));
    for (const beat of PAGES.slice(0, 3)) expect(beat.index).toBeUndefined();
    const { middle, bottom } = WITH_INDEX.index!;
    expect([1, middle.length, bottom.length]).toEqual([1, 2, 6]);
    const entries = bottom.flatMap((page) => page.entries);
    expect(entries.map((entry) => entry.key)).toEqual(NUMBERS);
    for (const { key, tablePage } of entries) expect(tablePage).toBe(tablePageOf(FIRST, key));
  });
});

describe('the pages that are read', () => {
  it('are the start of a real walk, and `leadsTo` is its next page', () => {
    for (const beat of STORY_BEATS.filter((b) => b.query)) {
      const { kind, from, to } = beat.query!;
      const walk = kind === 'scan' ? scanPages(beat) : lookupPages(beat, from, to);
      expect(beat.read, beat.id).toEqual(walk.slice(0, beat.read.length));
      if (beat.leadsTo) expect(beat.leadsTo, beat.id).toBe(walk[beat.read.length]);
      // One page leads to the next only while a single number is looked up
      const goesOn = kind === 'lookup' && from === to && beat.read.length < walk.length;
      expect(beat.leadsTo !== undefined, beat.id).toBe(goesOn);
    }
  });

  it('are 4 for every one of the 36 numbers', () => {
    for (const key of NUMBERS) expect(lookupPages(WITH_INDEX, key, key), `${key}`).toHaveLength(4);
  });

  it('give the counters of the spec', () => {
    expect(PAGES.map((beat) => beat.read.length)).toEqual([0, 1, 12, 0, 1, 2, 3, 4, 5, 13]);
    expect(counterText(beatOf('fetch-row'))).toEqual(['pages read: 4', 'full scan: 12']);
  });

  it('show the matching rows of the spec', () => {
    const range = [118, 119, 120, 121, 122, 123, 124, 125];
    expect(PAGES.map(matchesOnReadPages)).toEqual([
      [],
      [125],
      [125],
      [],
      [],
      [],
      [],
      [125],
      [],
      range,
    ]);
  });
});

describe('the arrows', () => {
  const followed = (beat: StoryBeat) =>
    pathLinks(beat)
      .filter((link) => link.followed)
      .map(({ from, to, arrived }) => `${from} ${arrived ? '→' : '⇢'} ${to}`);

  it('are thick where the search went, and open towards a page not read yet', () => {
    expect(followed(WITH_INDEX)).toEqual([]);
    expect(followed(beatOf('top-page'))).toEqual(['top ⇢ middle.2']);
    expect(followed(beatOf('middle-page'))).toEqual(['top → middle.2', 'middle.2 ⇢ bottom.5']);
    expect(followed(beatOf('location'))).toEqual([
      'top → middle.2',
      'middle.2 → bottom.5',
      'bottom.5 ⇢ table.1',
    ]);
    expect(followed(beatOf('fetch-row'))).toEqual([
      'top → middle.2',
      'middle.2 → bottom.5',
      'bottom.5 → table.1',
    ]);
  });

  it('go down once for a range and then along the bottom, with none to the table', () => {
    for (const id of ['range', 'scan-wins'])
      expect(followed(beatOf(id))).toEqual([
        'top → middle.1',
        'middle.1 → bottom.3',
        'bottom.3 → bottom.4',
        'bottom.4 → bottom.5',
      ]);
  });

  it('show every branch once the index exists', () => {
    for (const beat of PAGES)
      expect(pathLinks(beat).filter((link) => link.kind === 'branch')).toHaveLength(
        beat.index ? 8 : 0
      );
  });
});

describe('the aha beats', () => {
  it('first-match: the row is on the first page, and the scan still reads all 12', () => {
    const beat = beatOf('first-match');
    expect(tablePageOf(beat, 125)).toBe(scanPages(beat)[0]);
    expect(scanPages(beat)).toHaveLength(12);
  });

  it('location: an entry holds a number and a page, so the lookup ends on a table page', () => {
    const beat = beatOf('location');
    const entry = beat.index!.bottom[4].entries[0];
    expect(entry).toEqual({ key: 125, tablePage: 'table.1' });
    const pages = lookupPages(beat, 125, 125);
    expect(pages).toHaveLength(4);
    expect(pages.map(isIndexPage)).toEqual([true, true, true, false]);
    // `bottom.5` also holds 126, so no second 125 can follow
    expect(beat.index!.bottom[4].entries[1].key).toBe(126);
  });

  it('scan-wins: 13 pages through the index against 12 for the whole table', () => {
    const beat = beatOf('scan-wins');
    const pages = lookupPages(beat, 118, 125);
    expect(pages).toHaveLength(13);
    expect(scanPages(beat)).toHaveLength(12);
    const table = pages.filter((id) => !isIndexPage(id));
    expect(table).toHaveLength(8);
    expect(new Set(table).size).toBe(8);
  });
});

describe('growth', () => {
  it('has the numbers that building and walking the larger tables gives', () => {
    for (const { rows, scan, lookup } of beatOf('growth').growth!) {
      const real = growthFor(rows);
      expect(real).toMatchObject({ rows, scan, lookup });
      expect(real.lookups).toHaveLength(rows);
      expect(new Set(real.lookups)).toEqual(new Set([lookup]));
    }
  });

  it('starts with the counts of the drawn table', () => {
    const [first] = beatOf('growth').growth!;
    expect(first.scan).toBe(beatOf('full-scan').read.length);
    expect(first.lookup).toBe(beatOf('fetch-row').read.length);
  });
});

describe('the counts in the captions', () => {
  it.each([
    ['table-pages', ['36 rows', 'three rows', 'order 125']],
    ['full-scan', ['all 12 pages', 'one row']],
    ['create-index', ['nine pages', 'one at the top', 'two in the middle', 'six at the bottom']],
    ['top-page', ['101 and 119', 'one page read']],
    ['middle-page', ['119, 125 and 131', 'fifth bottom page', 'two pages read']],
    ['location', ['table page 1', 'next number is 126', 'three pages read']],
    ['fetch-row', ['4 pages', 'three from the index and one from the table', 'read 12 pages']],
    ['range', ['118 to 125', 'next two', '5 index pages']],
    ['scan-wins', ['8 different pages', 'makes 13', 'with 12']],
    ['growth', ['12, 36, 108', '4, 5, 6']],
  ])('of %s are there', (id, parts) => {
    for (const part of parts) expect(beatOf(id).caption).toContain(part);
  });

  it('agree with the model', () => {
    const { top, middle, bottom } = WITH_INDEX.index!;
    expect(indexPagesOf(WITH_INDEX)).toHaveLength(9);
    expect(top.branches.map((b) => b.firstKey)).toEqual([101, 119]);
    expect(middle[1].branches.map((b) => b.firstKey)).toEqual([119, 125, 131]);
    expect(bottom.findIndex((page) => page.id === middle[1].branches[1].child)).toBe(4);
    const range = beatOf('range').read;
    expect(range.filter(isIndexPage)).toHaveLength(5);
    expect(range.filter((id) => id.startsWith('bottom.'))).toHaveLength(3);
  });
});
