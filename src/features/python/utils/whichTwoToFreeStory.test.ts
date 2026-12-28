import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import {
  STORY_BEATS,
  STORY_CODE,
  badgesOf,
  consoleAt,
  countOf,
  keptIds,
  lineNote,
  workingOf,
  type PageId,
} from './whichTwoToFreeStory';
import { getReachable, getReferences, slotKey } from '../../../shared/snapshot';

const beat = (id: string) => STORY_BEATS.find((b) => b.id === id)!;
const words = (text: string) => text.trim().split(/\s+/).length;
const PAGES: PageId[] = ['home', 'about', 'draft', 'note'];
const live = (id: string) =>
  beat(id)
    .objects.filter((o) => o.state === 'live')
    .map((o) => o.id);

/**
 * The counts read from memory after each line, the same on CPython 3.10.4, 3.11.15, 3.12.13,
 * 3.13.14 and 3.14.6 (docs/stories/python/which-two-to-free.md, "Checked on 2026-12-28"). A dash is
 * a page that isn't there; the 0 of a freed page rests on the documentation.
 */
const MEASURED = [
  '1 - - -',
  '1 1 - -',
  '1 1 1 1',
  '1 1 2 2',
  '1 1 1 1',
  '1 1 1 1',
  '1 1 1 1',
  '1 1 1 1',
  '1 1 1 1',
  '1 1 0 0',
  '1 1 - -',
  '0 0 - -',
];

describe('which two to free: shape', () => {
  it('has 12 beats with unique ids, short titles and captions, and lines of the code', () => {
    expect(STORY_BEATS).toHaveLength(12);
    expect(new Set(STORY_BEATS.map((b) => b.id)).size).toBe(12);
    const lines = STORY_CODE.split('\n');
    expect(lines).toHaveLength(20);
    for (const b of STORY_BEATS) {
      expect(words(b.title), b.id).toBeLessThanOrEqual(8);
      expect(words(b.caption), b.id).toBeLessThanOrEqual(60);
      expect((b.caption.match(/`/g) ?? []).length % 2, b.id).toBe(0);
      expect(lines[b.line - 1], b.id).toBeTruthy();
    }
  });

  it('links and focuses only what is on the beat, in cells that never change', () => {
    const cells = new Map<string, string>();
    for (const b of STORY_BEATS) {
      const ids = b.objects.map((o) => o.id);
      const keys = [...b.frames, ...b.objects].flatMap((e) => [
        e.id,
        ...e.slots.map((s) => slotKey(e.id, s.name)),
      ]);
      for (const ref of getReferences(b)) expect(ids, `${b.id}: ${ref.id}`).toContain(ref.to);
      for (const key of b.focus) expect(keys, `${b.id}: ${key}`).toContain(key);
      for (const { id, cell } of b.objects) {
        const at = `${cell.col},${cell.row}`;
        expect(cells.get(id) ?? at, id).toBe(at);
        cells.set(id, at);
      }
    }
    expect(new Set(cells.values()).size).toBe(4);
  });
});

describe('the counts', () => {
  it('are the measured ones on every beat', () => {
    const counts = STORY_BEATS.map((b) =>
      PAGES.map((id) => (b.objects.some((o) => o.id === id) ? countOf(b, id) : '-')).join(' ')
    );
    expect(counts).toEqual(MEASURED);
  });

  it('do not move while the collector works', () => {
    for (const id of ['copy', 'subtract', 'keep'])
      for (const page of PAGES)
        expect(countOf(beat(id), page), `${id}: ${page}`).toBe(countOf(beat('same-count'), page));
    for (const page of ['home', 'about']) expect(countOf(beat('free'), page)).toBe(1);
  });

  it('are 0 for exactly the pages that are freed', () => {
    for (const b of STORY_BEATS)
      for (const o of b.objects)
        expect(o.state, `${b.id}: ${o.id}`).toBe(countOf(b, o.id) === 0 ? 'collected' : 'live');
  });

  it('go down by one at del, which frees nothing', () => {
    expect(live('names-deleted')).toEqual(live('cycle'));
    expect(live('cycle')).toEqual(PAGES);
    for (const page of ['draft', 'note'])
      expect(countOf(beat('names-deleted'), page)).toBe(countOf(beat('cycle'), page) - 1);
  });
});

describe('the collector', () => {
  const working = (id: string) => PAGES.map((page) => workingOf(beat(id), page));

  it('copies the counts, then subtracts the links between objects', () => {
    expect(working('copy')).toEqual(PAGES.map((page) => countOf(beat('copy'), page)));
    expect(working('subtract')).toEqual([1, 0, 0, 0]);
    expect(working('keep')).toEqual([1, 0, 0, 0]);
    expect(working('free')).toEqual([1, 0, undefined, undefined]);
    for (const b of STORY_BEATS.filter((x) => !x.collector))
      for (const { id } of b.objects) expect(workingOf(b, id), b.id).toBeUndefined();
  });

  it('comes to the same answer from the numbers as the frames give', () => {
    const b = beat('keep');
    expect([...keptIds(b)].sort()).toEqual([...getReachable(b)].sort());
  });

  it('tags pages only once they are decided', () => {
    const tags = STORY_BEATS.map((b) => [...badgesOf(b).values()].map((badge) => badge.tag));
    expect(tags.slice(0, 8).flat().filter(Boolean)).toEqual([]);
    expect(tags.slice(8)).toEqual([
      ['kept', 'kept', 'unreachable', 'unreachable'],
      ['kept', 'kept', 'freed', 'freed'],
      [undefined, undefined],
      ['freed', 'freed'],
    ]);
  });

  it('has a note under the code on its four steps, and after run() has ended', () => {
    expect(STORY_BEATS.flatMap((b, i) => (lineNote(b) ? [[i + 1, lineNote(b)]] : []))).toEqual([
      [7, 'Inside gc.collect(), step 1 of 4: copy the counts.'],
      [8, 'Inside gc.collect(), step 2 of 4: subtract the links.'],
      [9, 'Inside gc.collect(), step 3 of 4: keep what can be reached.'],
      [10, 'Inside gc.collect(), step 4 of 4: free the rest.'],
      [12, 'run() has ended. The program is back on line 20.'],
    ]);
  });
});

describe('the aha beats', () => {
  it('four counts of 1, but only two pages can be reached', () => {
    const b = beat('same-count');
    expect(PAGES.map((page) => countOf(b, page))).toEqual([1, 1, 1, 1]);
    expect([...getReachable(b)].sort()).toEqual(['about', 'home']);
  });

  it('a page with the number 0 is kept', () => {
    const b = beat('keep');
    for (const page of ['about', 'draft', 'note']) expect(workingOf(b, page)).toBe(0);
    expect([...keptIds(b)].sort()).toEqual(['about', 'home']);
  });

  it('count 0 frees a page without the collector', () => {
    const b = beat('count-zero');
    expect(b.collector).toBeUndefined();
    for (const page of ['home', 'about']) expect(countOf(b, page)).toBe(0);
    expect(b.objects.map((o) => o.state)).toEqual(['collected', 'collected']);
  });
});

const hasPython = spawnSync('python3', ['--version']).status === 0;

it.skipIf(!hasPython)('the program prints in Python what the beats print', () => {
  const { stdout } = spawnSync('python3', ['-'], { input: STORY_CODE, encoding: 'utf8' });
  expect(stdout.trim().split(/\r?\n/)).toEqual(consoleAt(11).lines);
  expect(consoleAt(11).fresh).toBe(2);
});
