import { beforeAll, describe, expect, it } from 'vitest';
import {
  CELL,
  SCENARIO,
  SCENARIO_PATHS,
  blocks,
  bottleneck,
  busyOf,
  formatTime,
  getTranscript,
  isFocused,
  linksOf,
  numbersLine,
  placeText,
  routeFor,
  type ScenarioBeat,
} from './theNewsletterAtNoonScenario';
import { simulate, type Shop, type Stretch } from './theNewsletterAtNoonSim';

const ALL = SCENARIO_PATHS.flatMap((p) => p.beats);
const beat = (id: string) => ALL.find((b) => b.id === id)!;
const words = (text: string) => text.trim().split(/\s+/).length;
const ROUTES = [routeFor(['scale-up']), routeFor(['scale-out'])];
const PLACES = [
  'visitors',
  'balancer',
  'serverA',
  'serverB',
  'cache',
  'waiting',
  'database',
  'numbers',
];

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu'];
const seconds = (time: string) => {
  const [, day, h, m, s = '0'] = time.match(/^(\w{3}) (\d\d):(\d\d)(?::(\d\d))?$/)!;
  return ((DAYS.indexOf(day) * 24 + Number(h)) * 60 + Number(m)) * 60 + Number(s);
};

// ---------------------------------------------------------------------------
// The simulation

const S = 1_000;
const MONDAY: Shop = {
  rate: 25,
  servers: ['A'],
  cores: 2,
  cache: 'absent',
  database: 'running',
  popular: 'old',
};
const WITH_CACHE: Shop = { ...MONDAY, servers: ['A', 'B'], cache: 'running' };
const newsletter = (at: number) => ({ at, rate: 100, popular: 'new' });

let simulated: Record<string, Stretch>;
let databaseMinute: Stretch;
let cacheMinute: Stretch;
let oneServerAndCache: Stretch;

beforeAll(() => {
  const [ordinary, spike, row, alarm, two, over] = simulate(
    MONDAY,
    [newsletter(10 * S), { at: 200 * S, servers: ['A', 'B'] }, { at: 300 * S, rate: 25 }],
    [9, 11, 13, 130, 250, 350].map((s) => ({ from: s * S }))
  );
  const [night] = simulate(
    { ...MONDAY, rate: 5, cores: 8, database: 'away' },
    [],
    [{ from: 9 * S }]
  );
  const [up, upAway, upMinute, upAgain] = simulate(
    { ...MONDAY, cores: 8 },
    [newsletter(10 * S), { at: 100 * S, database: 'away' }, { at: 160 * S, database: 'running' }],
    [{ from: 50 * S }, { from: 120 * S }, { from: 100 * S, length: 60 * S }, { from: 200 * S }]
  );
  const [ask, first, works, stopped, away, minute, again] = simulate(
    WITH_CACHE,
    [
      newsletter(100 * S),
      { at: 200 * S, servers: ['B'] },
      { at: 300 * S, servers: ['A', 'B'] },
      { at: 400 * S, cache: 'away' },
      { at: 460 * S, cache: 'running' },
    ],
    [
      { from: 90 * S },
      { from: 100 * S },
      { from: 130 * S },
      { from: 230 * S },
      { from: 430 * S },
      { from: 400 * S, length: 65 * S },
      { from: 480 * S },
    ]
  );
  [oneServerAndCache] = simulate(
    { ...WITH_CACHE, servers: ['A'] },
    [newsletter(100 * S)],
    [{ from: 130 * S }]
  );
  databaseMinute = upMinute;
  cacheMinute = minute;
  simulated = {
    'ordinary-morning': ordinary,
    newsletter: spike,
    'row-grows': row,
    alarm,
    // Server B gets nothing yet, so the shop is the one of the alarm.
    'second-server': alarm,
    'no-change': two,
    'measure-all': two,
    'spike-over': over,
    'night-change': night,
    'thursday-up': up,
    'same-query': up,
    'database-away': upAway,
    'one-machine': upAgain,
    'ask-cache-first': ask,
    'first-second': first,
    'cache-works': works,
    'server-a-stops': stopped,
    'cache-away': away,
    'more-parts': again,
  };
});

const written = (b: ScenarioBeat): Stretch => ({
  in: b.second.in,
  A: b.servers.A.requests,
  B: b.servers.B.requests,
  asked: b.cache.asked,
  found: b.cache.found,
  queries: b.database.queries,
  cores: b.database.cores,
  waiting: b.waiting,
  answered: b.second.answered,
  errors: b.second.errors,
  msPerAnswer: b.second.msPerAnswer,
});

// ---------------------------------------------------------------------------

describe('The newsletter at noon: shape', () => {
  it('has three paths of 8, 5 and 6 beats with unique ids', () => {
    expect(SCENARIO_PATHS.map((p) => [p.id, p.beats.length])).toEqual([
      ['main', 8],
      ['scale-up', 5],
      ['scale-out', 6],
    ]);
    expect(new Set(ALL.map((b) => b.id)).size).toBe(19);
  });

  it('has one choice, on the last beat of main, whose options lead to the paths', () => {
    expect(ALL.filter((b) => b.choice).map((b) => b.id)).toEqual(['spike-over']);
    for (const option of beat('spike-over').choice!.options) {
      const path = SCENARIO_PATHS.find((p) => p.id === option.path)!;
      expect(path.from).toEqual({ beat: 'spike-over', option: option.id });
      expect(path.beats.at(-1)!.outcome).toBeTruthy();
    }
    expect(ALL.filter((b) => b.outcome)).toHaveLength(2);
  });

  it('keeps titles to 8 words and captions to 60', () => {
    for (const b of ALL) {
      expect(words(b.title), b.id).toBeLessThanOrEqual(8);
      expect(words(b.caption), b.id).toBeLessThanOrEqual(60);
    }
  });

  it('names only its cast and its places', () => {
    const cast = SCENARIO.cast.map((m) => m.id);
    for (const b of ALL) {
      expect(cast).toContain(b.actor);
      b.entries.forEach((e) => expect(cast).toContain(e.actor));
      b.focus.forEach((key) => expect(PLACES).toContain(key));
      expect(b.focus.every((key) => isFocused(b, key))).toBe(true);
    }
    expect(Object.keys(CELL)).toHaveLength(6);
  });
});

describe('The newsletter at noon: every second', () => {
  it('equals a simulation of the shop', () => {
    for (const b of ALL)
      expect({ id: b.id, ...written(b) }).toEqual({ id: b.id, ...simulated[b.id] });
  });

  it.each(ROUTES.map((route, i) => [['scale-up', 'scale-out'][i], route] as const))(
    'holds together on the way to %s',
    (_name, route) => {
      let full = false;
      route.forEach((b, i) => {
        if (i) expect(seconds(b.time)).toBeGreaterThan(seconds(route[i - 1].time));

        for (const server of [b.servers.A, b.servers.B])
          if (server.state !== 'running') expect(server.requests).toBe(0);
        if (b.cache.state !== 'running') expect([b.cache.asked, b.cache.found]).toEqual([0, 0]);
        else if (!b.waiting) expect(b.cache.asked - b.cache.found).toBe(b.database.queries);
        if (b.database.state !== 'running') {
          expect(b.database.queries).toBe(0);
          expect(b.database.cores.every((c) => c === 0)).toBe(true);
        }
        expect(b.servers.A.requests + b.servers.B.requests).toBe(b.second.in);
        expect(b.waiting).toBeLessThanOrEqual(200);

        full ||= b.waiting === 200;
        if (b.second.errors) expect(full || b.database.state === 'away').toBe(true);
      });
    }
  );

  it('has 2 cores until the database gets a larger machine', () => {
    for (const { id, beats } of SCENARIO_PATHS)
      for (const b of beats) expect(b.database.cores, b.id).toHaveLength(id === 'scale-up' ? 8 : 2);
  });

  it('ends every beat with the numbers of its second', () => {
    for (const route of ROUTES)
      route.forEach((b, i) => {
        const last = getTranscript(route, i).at(-1)!;
        expect(last).toMatchObject({ beat: b.id, time: b.time, output: numbersLine(b) });
      });
    expect(ALL.flatMap((b) => b.entries)).toHaveLength(40);
    expect(numbersLine(beat('alarm'))).toBe('in 100, answered 50, errors 50, 2.0 s per answer');
    expect(numbersLine(beat('night-change'))).toBe('in 5, answered 0, errors 5');
  });

  it('writes what the machines did in the entries', () => {
    const outputs = (id: string) => beat(id).entries.map((e) => e.output);
    const b = beat('measure-all');
    expect(outputs('measure-all')[0]).toBe(
      `app server A: ${busyOf(b, 'serverA')}% busy, app server B: ${busyOf(b, 'serverB')}% busy, ` +
        `database: ${busyOf(b, 'database')}% busy, ${b.waiting} waiting`
    );
    for (const id of ['first-second', 'cache-works']) {
      const { asked, found } = beat(id).cache;
      expect(outputs(id)).toContain(`${found} found, ${asked - found} not found`);
    }
  });

  it('loses a whole minute without the database, and half of it without the cache', () => {
    expect(databaseMinute.in).toBe(6_000);
    expect(databaseMinute.answered).toBe(0);
    // The four queries that were running at that moment fail too.
    expect(databaseMinute.errors).toBe(6_004);
    expect(cacheMinute.errors).toBeGreaterThan(2_850);
    expect(cacheMinute.errors).toBeLessThan(2_950);
  });
});

describe('The newsletter at noon: captions', () => {
  /** The table of assumptions in the spec, and what follows from it. */
  const ASSUMED: Record<string, (string | number)[]> = {
    'ordinary-morning': [40],
    // 12:00, and the traffic of 100.
    newsletter: ['12:00'],
    // The first one has waited almost 2 seconds. 45 ms was the time before.
    'row-grows': [100 - 50, 2, 45],
    alarm: [2],
    'no-change': [50],
    // The next newsletter.
    'spike-over': [100],
    'thursday-up': [40],
    'same-query': [40, 2],
    'database-away': [6_000, 60],
    // The app server: one request in 5 ms. The database: 8 queries in 40 ms.
    'one-machine': [1_000 / 5, (8 * 1_000) / 40],
    'ask-cache-first': [60],
    // Ten popular products, 20 requests for others, 2 × 25 queries per second.
    'first-second': [10, 20, 50],
    'cache-away': [2, 2_900],
    // Queries per second without a cache.
    'more-parts': [100],
  };

  const own = (b: ScenarioBeat): string[] => [
    ...[
      b.second.in,
      b.second.answered,
      b.second.errors,
      b.waiting,
      b.database.queries,
      b.database.cores.length,
      b.cache.asked,
      b.cache.found,
      b.cache.asked - b.cache.found,
      busyOf(b, 'serverA'),
      busyOf(b, 'serverB'),
      busyOf(b, 'database'),
    ].map(String),
    ...(b.second.msPerAnswer === undefined
      ? []
      : [formatTime(b.second.msPerAnswer).split(' ')[0].replace(/\.0$/, '')]),
    // Queries of 40 ms that fill a second of one core.
    `${b.database.cores.filter((c) => c === 100).length}`,
  ];

  it('uses no number that the example does not have', () => {
    for (const b of ALL) {
      const known = new Set([...own(b), ...(ASSUMED[b.id] ?? []).map(String)]);
      const used = b.caption.match(/\d[\d,.:]*\d|\d/g) ?? [];
      for (const n of used) expect([...known], `${b.id}: ${n}`).toContain(n.replace(',', ''));
    }
  });
});

describe('The newsletter at noon: what surprises', () => {
  it('no-change: a second app server changes nothing for the visitors', () => {
    const before = beat('alarm');
    const after = beat('no-change');
    expect(numbersLine(after)).toBe(numbersLine(before));
    expect([busyOf(before, 'serverA'), busyOf(after, 'serverA')]).toEqual([50, 25]);
    expect([bottleneck(before), bottleneck(after)]).toEqual(['database', 'database']);
    expect(bottleneck(beat('ordinary-morning'))).toBeUndefined();
  });

  it('same-query: more cores do not make one query faster', () => {
    expect(beat('same-query').second.msPerAnswer).toBe(45);
    expect(beat('ordinary-morning').second.msPerAnswer).toBe(45);
    expect(beat('alarm').second.msPerAnswer).toBeGreaterThan(2_000);
    expect([beat('same-query').waiting, beat('alarm').waiting]).toEqual([0, 200]);
  });

  it('cache-works: the cache does the work, not the second server', () => {
    const { answered, errors, queries, found } = oneServerAndCache;
    expect({ answered, errors, queries, found }).toEqual({
      answered: 100,
      errors: 0,
      queries: beat('cache-works').database.queries,
      found: beat('cache-works').cache.found,
    });
  });

  it('cache-away: without the cache, it is Monday again', () => {
    const { answered, errors } = beat('alarm').second;
    expect(beat('cache-away').second).toMatchObject({ answered, errors });
    expect(bottleneck(beat('cache-away'))).toBe('database');
  });
});

describe('The newsletter at noon: helpers', () => {
  it('draws one block for every 10 requests, and one for the rest', () => {
    expect(blocks(beat('ordinary-morning'))).toBe(0);
    expect(blocks(beat('newsletter'))).toBe(10);
    expect(blocks(beat('cache-away'))).toBe(20);
  });

  it('writes times as the page does', () => {
    expect([formatTime(765), formatTime(1_765), formatTime(2_035)]).toEqual([
      '765 ms',
      '1.8 s',
      '2.0 s',
    ]);
  });

  it('says what each place does', () => {
    const says = (id: string, place: Parameters<typeof placeText>[1]) =>
      placeText(beat(id), place)[1];
    expect(says('ordinary-morning', 'balancer')).toBe('none');
    expect(says('ordinary-morning', 'serverA')).toBe('12.5% busy');
    expect(says('second-server', 'balancer')).toBe('all to A');
    expect(says('second-server', 'serverB')).toBe('starting');
    expect(says('no-change', 'balancer')).toBe('in turn');
    expect(says('server-a-stops', 'balancer')).toBe('all to B');
    expect(says('server-a-stops', 'serverA')).toBe('stopped');
    expect(says('first-second', 'cache')).toBe('68 of 100 found');
    expect(says('cache-away', 'cache')).toBe('away');
    expect(placeText(beat('first-second'), 'database')).toEqual([
      'database, 2 cores',
      '62.5% busy, 32 queries',
    ]);
    expect(placeText(beat('night-change'), 'database')).toEqual(['database, 8 cores', 'away']);
  });

  it('links only the machines that got requests', () => {
    const links = (id: string) =>
      linksOf(beat(id)).map((l) => `${l.from}>${l.to}${l.perSecond ? ` ${l.perSecond}` : ''}`);
    expect(links('ordinary-morning')).toEqual(['visitors>serverA 25', 'serverA>waiting']);
    expect(links('second-server')).toEqual([
      'visitors>balancer 100',
      'balancer>serverA 100',
      'serverA>waiting',
    ]);
    expect(links('cache-works')).toEqual([
      'visitors>balancer 100',
      'balancer>serverA 50',
      'serverA>cache',
      'serverA>waiting',
      'balancer>serverB 50',
      'serverB>cache',
      'serverB>waiting',
    ]);
    expect(links('server-a-stops')).not.toContain('serverA>cache');
    expect(links('database-away')).toEqual(['visitors>serverA 100']);
    expect(links('cache-away')).not.toContain('serverA>cache');
  });
});
