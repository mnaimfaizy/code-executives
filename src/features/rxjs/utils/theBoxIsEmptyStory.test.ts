import { describe, expect, it } from 'vitest';
import {
  LINES,
  STORY_BEATS,
  STORY_CODE,
  boxText,
  consoleAt,
  lastReached,
  lineNote,
  runningSearches,
  sameMoment,
  stopReason,
  type StoryBeat,
} from './theBoxIsEmptyStory';

const beat = (id: string) => STORY_BEATS.find((b) => b.id === id)!;
const LAST = STORY_BEATS[STORY_BEATS.length - 1];
const CODE = STORY_CODE.split('\n');
const words = (text: string) => text.trim().split(/\s+/).length;
const on = (b: StoryBeat, line: string) => b.values.filter((v) => v.line === line);

describe('the box is empty: shape', () => {
  it('has 11 beats with unique ids, short titles and captions, and lines of the code', () => {
    expect(STORY_BEATS).toHaveLength(11);
    expect(new Set(STORY_BEATS.map((b) => b.id)).size).toBe(11);
    expect(CODE).toHaveLength(20);
    for (const b of STORY_BEATS) {
      expect(words(b.title), b.id).toBeLessThanOrEqual(8);
      expect(words(b.caption), b.id).toBeLessThanOrEqual(60);
      expect((b.caption.match(/`/g) ?? []).length % 2, b.id).toBe(0);
      expect(CODE[b.line - 1], b.id).toBeTruthy();
    }
  });

  it('focuses only what is on the beat', () => {
    for (const b of STORY_BEATS) {
      const keys = [...b.values, ...b.filteredOut, ...b.searches].map((e) => e.id);
      for (const key of b.focus) expect(['output', ...keys], `${b.id}: ${key}`).toContain(key);
      expect(new Set(keys).size, b.id).toBe(keys.length);
    }
  });

  it('shows only the past, and keeps what it showed', () => {
    STORY_BEATS.forEach((b, i) => {
      const times = [
        ...[...b.values, ...b.filteredOut].map((e) => e.at),
        ...b.searches.flatMap((s) => [s.startedAt, ...(s.end ? [s.end.at] : [])]),
      ];
      for (const at of times) expect(at, b.id).toBeLessThanOrEqual(b.now);
      if (i === 0) return;
      const before = STORY_BEATS[i - 1];
      expect(b.now).toBeGreaterThanOrEqual(before.now);
      expect(b.values).toEqual(expect.arrayContaining(before.values));
      expect(b.filteredOut).toEqual(expect.arrayContaining(before.filteredOut));
      for (const old of before.searches) {
        const now = b.searches.find((s) => s.id === old.id)!;
        expect(old.end ? now : { ...now, end: undefined }).toEqual(
          old.end ? old : { ...old, end: undefined }
        );
      }
    });
  });
});

describe('the data follows the code', () => {
  it('types what the four timers type', () => {
    const typed = [...STORY_CODE.matchAll(/typed\.next\('(.*?)'\), (\d+)\)/g)].map((m) => [
      Number(m[2]),
      m[1],
    ]);
    expect(typed).toHaveLength(4);
    expect(on(LAST, 'typed').map((v) => [v.at, v.text])).toEqual(typed);
  });

  it('maps to lower case, and filters by the number in line 13', () => {
    const least = Number(/length >= (\d+)/.exec(CODE[12])![1]);
    for (const b of STORY_BEATS) {
      for (const m of on(b, 'mapped')) {
        const typed = on(b, 'typed').find((v) => v.at === m.at)!;
        expect(m.text, `${b.id} ${m.at}`).toBe(typed.text.toLowerCase());
        const passed = on(b, 'filtered').some((v) => v.at === m.at && v.text === m.text);
        const stopped = b.filteredOut.some((s) => s.at === m.at && s.text === m.text);
        // Only the newest text can stand before the filter.
        if (b.id === 'first-letter') expect([passed, stopped]).toEqual([false, false]);
        else expect([passed, stopped], b.id).toEqual([m.text.length >= least, !passed]);
      }
      expect(on(b, 'mapped')).toHaveLength(on(b, 'typed').length);
      for (const v of [...on(b, 'filtered'), ...b.filteredOut])
        expect(
          on(b, 'mapped').some((m) => m.at === v.at),
          b.id
        ).toBe(true);
    }
  });

  it('gives each search the time in line 5', () => {
    const ms = Number(/timer\((\d+)\)/.exec(CODE[4])![1]);
    for (const b of STORY_BEATS) for (const s of b.searches) expect(s.dueAt - s.startedAt).toBe(ms);
  });

  it('starts a search only from a text that reached switchMap, and runs one at most', () => {
    for (const b of STORY_BEATS) {
      expect(runningSearches(b).length, b.id).toBeLessThanOrEqual(1);
      for (const s of b.searches)
        expect(on(b, 'filtered').map((v) => [v.at, v.text])).toContainEqual([s.startedAt, s.term]);
    }
  });

  it('ends a search for a reason', () => {
    for (const b of STORY_BEATS) {
      const outputs = on(b, 'output').map((v) => [v.at, v.text]);
      const answered = b.searches.filter((s) => s.end?.reason === 'answered');
      expect(outputs).toEqual(answered.map((s) => [s.dueAt, `answer for ${s.term}`]));
      for (const s of answered) expect(s.end!.at).toBe(s.dueAt);
      for (const s of b.searches.filter((x) => x.end?.reason === 'stopped')) {
        expect(s.end!.at).toBeGreaterThan(s.startedAt);
        expect(on(b, 'filtered').map((v) => v.at)).toContain(s.end!.at);
      }
    }
  });

  it('prints the four lines, each on the beat where it happens', () => {
    expect(consoleAt(10)).toEqual({
      lines: ['search rx', 'stopped rx', 'search rxjs', 'answer for rxjs'],
      fresh: 0,
    });
    STORY_BEATS.forEach((b, i) => {
      const before = STORY_BEATS[i - 1]?.searches ?? [];
      const events = b.searches.flatMap((s) => {
        const old = before.find((o) => o.id === s.id);
        if (!old) return [`search ${s.term}`];
        if (old.end || !s.end) return [];
        return [s.end.reason === 'stopped' ? `stopped ${s.term}` : `answer for ${s.term}`];
      });
      expect(b.prints, b.id).toEqual(events);
    });
  });
});

describe('the aha beats', () => {
  it('the next text stops the old search, before its answer and before the new search', () => {
    const b = beat('old-search-stops');
    const [rx] = b.searches;
    expect(rx.end).toEqual({ at: 400, reason: 'stopped' });
    expect(rx.end!.at).toBeLessThan(rx.dueAt);
    expect(runningSearches(b)).toEqual([]);
    expect(STORY_BEATS.findIndex((x) => x.searches.length === 2)).toBe(STORY_BEATS.indexOf(b) + 1);
  });

  it('the box is empty, but switchMap has not heard of it', () => {
    const b = beat('box-cleared');
    expect(boxText(b)).toBe('');
    expect(lastReached(b)).toMatchObject({ at: 400, text: 'rxjs' });
    expect(runningSearches(b).map((s) => s.id)).toEqual(['search-rxjs']);

    const answer = beat('answer-arrives');
    expect(boxText(answer)).toBe('');
    expect(on(answer, 'output').map((v) => v.text)).toEqual(['answer for rxjs']);
  });
});

describe('the helpers', () => {
  it('says why filter stopped a text', () => {
    expect(LAST.filteredOut.map((s) => stopReason(s.text))).toEqual([
      '1 character, stopped',
      '0 characters, stopped',
    ]);
  });

  it('lists what stands at one time, from top to bottom', () => {
    expect(sameMoment(LAST, 400).map((m) => `${m.line} ${m.kind}`)).toEqual([
      'typed value',
      'mapped value',
      'filtered value',
      'search-rx stopped',
      'search-rxjs started',
    ]);
    expect(sameMoment(LAST, 600).map((m) => m.kind)).toEqual(['value', 'value', 'filtered-out']);
    expect(sameMoment(LAST, 500)).toEqual([]);
    expect(LINES).toHaveLength(6);
  });

  it('has a text under the code on beats 7, 10 and 11', () => {
    expect(STORY_BEATS.flatMap((b, i) => (lineNote(b) ? [i + 1] : []))).toEqual([7, 10, 11]);
  });
});
