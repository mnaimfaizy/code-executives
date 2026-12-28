import { beforeAll, describe, expect, it } from 'vitest';
import {
  LINKS,
  STORY_BEATS,
  STORY_CODE,
  TIERS,
  beatAfter,
  depthOf,
  hopText,
  hopsBetween,
  isFocused,
  isOld,
  linksOf,
  secondsLeft,
  storedBy,
  tierText,
  type CacheEntry,
  type Hop,
  type ServerId,
  type StoryBeat,
  type TierId,
} from './doesEveryRequestReachTheDatabaseStory';

const LINES = STORY_CODE.split('\n');
const at = (id: string) => STORY_BEATS.findIndex((beat) => beat.id === id);
const beatOf = (id: string) => STORY_BEATS[at(id)];
const words = (text: string) => text.split(/\s+/).length;
const ids = STORY_BEATS.map((beat): [string, StoryBeat, number] => [beat.id, beat, at(beat.id)]);

describe('the Does Every Request Reach the Database? beats', () => {
  it('are eleven, with unique ids, short titles and captions', () => {
    expect(STORY_BEATS).toHaveLength(11);
    expect(new Set(STORY_BEATS.map((beat) => beat.id)).size).toBe(11);
    for (const beat of STORY_BEATS) {
      expect(words(beat.title), beat.id).toBeLessThanOrEqual(8);
      expect(words(beat.caption), beat.id).toBeLessThanOrEqual(60);
      // Backticks come in pairs, or the caption would show one
      expect(beat.caption.split('`').length % 2, beat.id).toBe(1);
    }
  });

  it('focus only on tiers, and on fields that a tier shows', () => {
    for (const beat of STORY_BEATS) {
      const fields = TIERS.flatMap((tier) => tierText(beat, tier).map((line) => line.field));
      for (const key of beat.focus)
        expect([...TIERS, ...fields], `${beat.id}: ${key}`).toContain(key);
    }
    expect(isFocused(beatOf('store'), 'cache.entry')).toBe(true);
    expect(isFocused(beatOf('store'), 'cache')).toBe(false);
  });

  it('have line 0 only on the first beat, else a line of the function that the request needs', () => {
    expect(STORY_BEATS.filter((beat) => beat.line === 0)).toEqual([STORY_BEATS[0]]);
    expect(LINES).toHaveLength(13);
    for (const beat of STORY_BEATS.slice(1)) {
      const [from, to] = beat.caller!.name === 'the shop' ? [10, 12] : [1, 7];
      expect(beat.line, beat.id).toBeGreaterThanOrEqual(from);
      expect(beat.line, beat.id).toBeLessThanOrEqual(to);
      expect(LINES[beat.line - 1].trim(), beat.id).toBeTruthy();
    }
    expect(LINES[0]).toContain('getProduct');
    expect(LINES[9]).toContain('changePrice');
  });
});

describe('the aha beats', () => {
  it('database-read: the cache never asks the database, a server does', () => {
    expect(hopsBetween(STORY_BEATS, 'cache', 'database')).toEqual([]);
    const toDatabase = STORY_BEATS.flatMap(({ hops }) => hops).filter((h) => h.to === 'database');
    expect(toDatabase.map(({ from }) => from)).toEqual(['serverA', 'serverA', 'serverB']);
  });

  it('hit: another server stored the entry, and the database is not asked', () => {
    const hit = beatOf('hit');
    expect(storedBy(STORY_BEATS, at('hit'))).toBe('serverA');
    expect(hit.hops.find(({ from }) => from === 'cache')!.to).toBe('serverB');
    expect(hit.hops.some(({ from, to }) => from === 'database' || to === 'database')).toBe(false);
    expect(hit.reads).toBe(1);
    expect(storedBy(STORY_BEATS, at('miss'))).toBeUndefined();
    expect(storedBy(STORY_BEATS, at('refill'))).toBe('serverB');
  });

  it('price-change: the entry keeps the old price', () => {
    const beat = beatOf('price-change');
    expect(isOld(beat)).toBe(true);
    expect([beat.cache[0].price, beat.database.price]).toEqual([1000, 900]);
    expect(STORY_BEATS.filter(isOld)).toEqual([beat]);
  });
});

describe('the rules of the model', () => {
  it('make the hops a real walk: one step deeper, or one step back', () => {
    const reached = new Set<TierId>();
    for (const { id, hops } of STORY_BEATS)
      for (const { from, to, kind } of hops) {
        const label = `${id}: ${from} to ${to}`;
        expect(depthOf(to) - depthOf(from), label).toBe(kind === 'request' ? 1 : -1);
        if (from === 'client') reached.clear();
        else expect(reached, label).toContain(from);
        if (kind === 'request') reached.add(to);
      }
  });

  it('let `waiting` follow from the hops so far', () => {
    let waiting: TierId[] = [];
    for (const beat of STORY_BEATS) {
      for (const { from, to, kind, op } of beat.hops) {
        if (op !== 'http') continue;
        if (kind === 'request') waiting = [...new Set([...waiting, from, to])];
        else waiting = waiting.filter((tier) => tier !== from && !(to === 'client' && tier === to));
      }
      expect(beat.waiting, beat.id).toEqual(waiting);
    }
    const none = STORY_BEATS.flatMap((beat, i) => (beat.waiting.length ? [] : [i + 1]));
    expect(none).toEqual([1, 6, 8, 10, 11]);
  });

  it('count the database reads', () => {
    let reads = 0;
    const counts = STORY_BEATS.map(({ hops }) => {
      reads += hops.filter(({ op, kind }) => op === 'read' && kind === 'request').length;
      return reads;
    });
    expect(STORY_BEATS.map((beat) => beat.reads)).toEqual(counts);
    expect(counts).toEqual([0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 2]);
  });

  it('take a hit as deep as a miss, but with fewer hops below the servers', () => {
    const deepest = (id: string) =>
      Math.max(...beatOf(id).hops.flatMap(({ from, to }) => [depthOf(from), depthOf(to)]));
    expect([deepest('hit'), deepest('miss'), deepest('database-read')]).toEqual([3, 3, 3]);
    const below = (beats: string[]) =>
      beats
        .flatMap((id) => beatOf(id).hops)
        .filter(({ from, to }) => Math.max(depthOf(from), depthOf(to)) === 3).length;
    expect(below(['hit'])).toBe(2);
    expect(below(['miss', 'database-read', 'store'])).toBe(5);
  });

  it('change the price before the entry goes', () => {
    const [before, change, gone] = ['hit', 'price-change', 'delete'].map(beatOf);
    expect([before, change, gone].map((beat) => beat.database.price)).toEqual([1000, 900, 900]);
    expect([before, change, gone].map((beat) => beat.cache.length)).toEqual([1, 1, 0]);
  });

  it('use only numbers in a caption that the beat has', () => {
    for (const beat of STORY_BEATS) {
      const known = [
        beat.database.price,
        beat.reads,
        beat.database.id,
        ...beat.cache.flatMap((entry) => [entry.price, entry.ttl, secondsLeft(beat, entry)]),
      ];
      const text = beat.caption.replace(/[Vv]isitor \d/g, '');
      for (const number of text.match(/\d+/g) ?? [])
        expect(known, `${beat.id}: ${number}`).toContain(Number(number));
    }
  });
});

describe('the texts and links', () => {
  it('give each hop its number, on the link that it uses', () => {
    const links = linksOf(beatOf('refill'));
    expect(links.map(({ id, hops }) => [id, hops.map(({ n }) => n)])).toEqual([
      ['client-balancer', [1, 9]],
      ['balancer-serverB', [2, 8]],
      ['serverB-cache', [3, 4, 7]],
      ['serverB-database', [5, 6]],
    ]);
    expect(hopText(links[2].hops[2], '↓')).toBe('7 ↓ store 900, 60 s');
    for (const { upper, lower } of LINKS) expect(depthOf(lower) - depthOf(upper)).toBe(1);
  });

  it('show in each box what the tier holds', () => {
    const texts = (id: string, tier: TierId) => tierText(beatOf(id), tier).map(({ text }) => text);
    expect(texts('tiers', 'client')).toEqual(['client', 'no request yet']);
    expect(texts('tiers', 'cache')).toEqual(['shared cache', 'empty']);
    expect(texts('pick-a', 'balancer')).toEqual(['load balancer']);
    expect(texts('price-change', 'client')).toEqual(['client: the shop', 'waits']);
    expect(texts('price-change', 'serverA')).toEqual(['server A', 'runs changePrice']);
    expect(texts('price-change', 'serverB')).toEqual(['server B', 'idle']);
    expect(texts('price-change', 'cache')).toEqual([
      'shared cache',
      'product:42 (old)',
      '1000, 40 s left',
    ]);
    expect(texts('price-change', 'database')).toEqual([
      'database',
      'product 42: 900',
      'reads so far: 1',
    ]);
    expect(texts('delete', 'client')).toEqual(['client: the shop', 'change confirmed']);
    expect(texts('refill', 'client')).toEqual(['client: visitor 1', 'sees 900']);
    expect(texts('refill', 'cache')).toEqual(['shared cache', 'product:42', '900, 60 s left']);
  });
});

describe('a beat after some of its hops', () => {
  const holds = ({ caller, running, cache, database, reads, waiting }: StoryBeat) => ({
    caller,
    running,
    cache,
    database,
    reads,
    waiting,
  });

  it.each(ids)('starts where the last one ended: %s', (_, beat, i) => {
    if (beat.hops.length === 0) return;
    const { running, cache, database, reads, waiting } = holds(STORY_BEATS[i - 1]);
    expect(beatAfter(i, 0)).toMatchObject({ cache, database, reads, waiting });
    expect(beatAfter(i, 0).running).toEqual(running);
    expect(beatAfter(i, 0).caller).toEqual({ name: beat.caller!.name });
  });

  it.each(ids)('ends as the beat: %s', (_, beat, i) => {
    expect(holds(beatAfter(i, beat.hops.length))).toEqual(holds(beat));
  });

  it('changes a box with the hop that changes it', () => {
    const steps = Array.from({ length: 10 }, (_, shown) => beatAfter(at('refill'), shown));
    expect(steps.map(({ reads }) => reads)).toEqual([1, 1, 1, 1, 1, 2, 2, 2, 2, 2]);
    expect(steps.map(({ cache }) => cache.length)).toEqual([0, 0, 0, 0, 0, 0, 0, 1, 1, 1]);
    expect(steps.map(({ caller }) => Boolean(caller?.result))).toEqual([
      ...Array.from({ length: 9 }, () => false),
      true,
    ]);
  });
});

describe('STORY_CODE, run by two servers with one cache and one database', () => {
  /** What the service asked for, by which server, and the state after it. */
  interface Call {
    server: ServerId;
    op: Hop['op'];
    /** Lines that ran since the last call. */
    lines: number[];
    price?: number;
    cache: CacheEntry[];
    database: number;
    reads: number;
  }
  const calls: Call[] = [];
  const answers: unknown[] = [];
  /** Lines that ran after a request's last call. */
  const rest: number[][] = [];

  beforeAll(async () => {
    let time = 0;
    let lines: number[] = [];
    let server: ServerId = 'serverA';
    let reads = 0;
    let price = 1000;
    const entries = new Map<string, CacheEntry>();
    const live = () => [...entries.values()].filter((e) => e.storedAt + e.ttl > time);
    const log = (op: Hop['op'], given?: number) => {
      calls.push({ server, op, lines, price: given, cache: live(), database: price, reads });
      lines = [];
    };
    const cache = {
      get: async (key: string) => {
        const entry = live().find((e) => e.key === key);
        log('get', entry?.price);
        return entry && { price: entry.price };
      },
      set: async (key: string, product: { price: number }, { ttl }: { ttl: number }) => {
        entries.set(key, { key, price: product.price, storedAt: time, ttl });
        log('store', product.price);
      },
      delete: async (key: string) => {
        entries.delete(key);
        log('delete');
      },
    };
    const db = {
      readProduct: async () => {
        reads++;
        log('read', price);
        return { price };
      },
      updatePrice: async (_id: number, next: number) => {
        price = next;
        log('set-price', next);
      },
    };
    // A note before each line that does something: which lines run is read from the code itself
    const marked = LINES.map((line, i) =>
      line.startsWith('  ') ? `ran(${i + 1}); ${line}` : line
    ).join('\n');
    const { getProduct, changePrice } = new Function(
      'cache',
      'db',
      'ran',
      `${marked}\nreturn { getProduct, changePrice };`
    )(cache, db, (line: number) => lines.push(line)) as {
      getProduct: (id: number) => Promise<{ price: number }>;
      changePrice: (id: number, price: number) => Promise<void>;
    };
    const request = async (seconds: number, by: ServerId, run: () => Promise<unknown>) => {
      [time, server] = [seconds, by];
      answers.push(await run());
      rest.push(lines);
      lines = [];
    };
    await request(0, 'serverA', () => getProduct(42));
    await request(10, 'serverB', () => getProduct(42));
    await request(20, 'serverA', () => changePrice(42, 900));
    await request(25, 'serverB', () => getProduct(42));
  });

  it('asks what the hops below the servers say, and leaves what the beats hold', () => {
    const asked = STORY_BEATS.flatMap((beat, i) =>
      beat.hops.flatMap((hop, h) =>
        depthOf(hop.to) === 3
          ? [{ server: hop.from, op: hop.op, after: beatAfter(i, h + 1), text: hop.text }]
          : []
      )
    );
    expect(asked.map(({ server, op }) => [server, op])).toEqual(
      calls.map(({ server, op }) => [server, op])
    );
    asked.forEach(({ after, text, op }, i) => {
      const { cache, database, reads, price } = calls[i];
      expect(after.cache, text).toEqual(cache);
      expect(after.database.price, text).toBe(database);
      expect(after.reads, text).toBe(reads);
      if (op === 'store') expect(text).toBe(`store ${price}, ${cache[0].ttl} s`);
    });
    // What the cache and the database answered
    const answered = STORY_BEATS.flatMap(({ hops }) => hops).filter((h) => depthOf(h.from) === 3);
    expect(answered.map(({ text }) => text)).toEqual(
      calls
        .filter(({ op }) => op === 'get' || op === 'read')
        .map(({ price }) => (price === undefined ? 'nothing' : `${price}`))
    );
  });

  it('answers with what the callers see', () => {
    expect(answers).toEqual([{ price: 1000 }, { price: 1000 }, undefined, { price: 900 }]);
    const seen = STORY_BEATS.flatMap(({ caller }) => (caller?.result ? [caller.result] : []));
    expect(seen).toEqual([{ price: 1000 }, { price: 1000 }, 'confirmed', { price: 900 }]);
  });

  it('runs the lines that the text under the code names', () => {
    // Lines up to each call, and then up to the answer
    expect(calls.map(({ lines }) => lines)).toEqual([
      ...[[2], [3, 5], [6]],
      ...[[2]],
      ...[[11], [12]],
      ...[[2], [3, 5], [6]],
    ]);
    expect(rest).toEqual([[7], [3], [], [7]]);
    const named = Object.fromEntries(
      STORY_BEATS.map(({ id, line, lineNote }) => [
        id,
        { line, numbers: (lineNote.match(/\d+/g) ?? []).map(Number) },
      ])
    );
    expect(named).toEqual({
      tiers: { line: 0, numbers: [] },
      'pick-a': { line: 1, numbers: [] },
      miss: { line: 2, numbers: [2] },
      'database-read': { line: 5, numbers: [3, 5] },
      store: { line: 6, numbers: [6] },
      answer: { line: 7, numbers: [7] },
      'pick-b': { line: 1, numbers: [] },
      hit: { line: 3, numbers: [2, 3, 3, 5, 7] },
      'price-change': { line: 11, numbers: [11] },
      delete: { line: 12, numbers: [12] },
      refill: { line: 7, numbers: [2, 3, 5, 6, 7] },
    });
  });
});
