/**
 * A small simulation of the shop in "The newsletter at noon", with a virtual clock in
 * milliseconds. Only the tests use it: they compare every snapshot of the scenario with it.
 *
 * Simplified as the spec says: all waiting requests stand in one row in front of the database,
 * requests arrive at equal distances, and the machines notice at once that another one is away.
 */
const APP_MS = 5;
const QUERY_MS = 40;
const CACHE_MS = 1;
const GIVE_UP_MS = 2_000;
const KEEP_MS = 60_000;
/** 4 of 5 requests are for one of 10 popular products. The fifth is for a product of its own. */
const POPULAR = 10;

type ServerId = 'A' | 'B';

export interface Shop {
  /** Requests per second. */
  rate: number;
  /** The servers that get requests, in turn. */
  servers: ServerId[];
  cores: number;
  cache: 'absent' | 'running' | 'away';
  database: 'running' | 'away';
  /** Names the ten popular products. A newsletter brings new ones. */
  popular: string;
}

interface Request {
  product: string;
  arrived: number;
}

export interface Stretch {
  in: number;
  A: number;
  B: number;
  asked: number;
  found: number;
  queries: number;
  /** The share of the time in which each core worked, 0 to 100. */
  cores: number[];
  /** At the end. */
  waiting: number;
  answered: number;
  errors: number;
  msPerAnswer?: number;
}

/** Runs the shop with its changes, and reports each of the given stretches of time (1 s if no length). */
export function simulate(
  start: Shop,
  changes: (Partial<Shop> & { at: number })[],
  stretches: { from: number; length?: number }[]
): Stretch[] {
  const shop: Shop = { ...start };

  /** Per millisecond: first the machines that finish, then the requests that move on. */
  const finishing = new Map<number, (() => void)[]>();
  const moving = new Map<number, (() => void)[]>();
  const plan = (when: typeof finishing, time: number, run: () => void) =>
    when.set(time, [...(when.get(time) ?? []), run]);

  type Event = 'in' | 'A' | 'B' | 'asked' | 'found' | 'query' | 'error';
  const log: { time: number; what: Event }[] = [];
  const answers: { time: number; ms: number }[] = [];
  const work: { core: number; from: number; to: number }[] = [];
  const waitingAt: number[] = [];

  let now = 0;
  let row: Request[] = [];
  let busy: boolean[] = Array.from({ length: shop.cores }, () => false);
  /** Counts the restarts of the database, because a restart ends the queries that run. */
  let life = 0;
  const freeFrom: Record<ServerId, number> = { A: 0, B: 0 };
  /** Product name to the time at which it expires. */
  const stored = new Map<string, number>();

  const note = (what: Event) => log.push({ time: now, what });
  const answer = (r: Request) => answers.push({ time: now, ms: now - r.arrived });

  const startQueries = () => {
    for (;;) {
      const core = busy.indexOf(false);
      if (shop.database !== 'running' || core < 0 || !row.length) return;
      const r = row[0];
      row = row.slice(1);
      busy[core] = true;
      note('query');
      const from = now;
      const startedIn = life;
      plan(finishing, now + QUERY_MS, () => {
        if (startedIn !== life) return;
        busy[core] = false;
        work.push({ core, from, to: now });
        if (shop.cache === 'running') {
          plan(finishing, now + CACHE_MS, () => {
            stored.set(r.product, now + KEEP_MS);
            answer(r);
          });
        } else answer(r);
        startQueries();
      });
    }
  };

  const askDatabase = (r: Request) => {
    if (shop.database !== 'running') {
      note('error');
      return;
    }
    row = [...row, r];
    startQueries();
    plan(finishing, now + GIVE_UP_MS, () => {
      if (!row.includes(r)) return;
      row = row.filter((other) => other !== r);
      note('error');
    });
  };

  const handled = (r: Request) => {
    if (shop.cache !== 'running') {
      askDatabase(r);
      return;
    }
    note('asked');
    const found = (stored.get(r.product) ?? 0) > now;
    if (found) note('found');
    plan(finishing, now + CACHE_MS, () => (found ? answer(r) : askDatabase(r)));
  };

  const change = (next: Partial<Shop>) => {
    if (next.cache && next.cache !== shop.cache) stored.clear();
    if (next.database === 'away') {
      [...row, ...busy.filter(Boolean)].forEach(() => note('error'));
      row = [];
      busy = busy.map(() => false);
      life += 1;
    }
    Object.assign(shop, next);
  };

  const end = Math.max(...stretches.map((s) => s.from + (s.length ?? 1_000)));
  let requests = 0;
  let nextArrival = 0;
  // A little longer, so that the last queries are counted too.
  for (now = 0; now <= end + QUERY_MS; now += 1) {
    finishing.get(now)?.forEach((run) => run());
    for (const c of changes.filter((other) => other.at === now)) {
      change(c);
      if (c.rate) nextArrival = now;
    }
    waitingAt[now] = row.length;
    if (now >= nextArrival) {
      const other = requests % 5 === 4;
      const product = other
        ? `other ${requests}`
        : `${shop.popular} ${(requests - Math.floor(requests / 5)) % POPULAR}`;
      const server = shop.servers[requests % shop.servers.length];
      const r: Request = { product, arrived: now };
      note('in');
      note(server);
      freeFrom[server] = Math.max(freeFrom[server], now) + APP_MS;
      plan(moving, freeFrom[server], () => handled(r));
      requests += 1;
      nextArrival += 1_000 / shop.rate;
    }
    moving.get(now)?.forEach((run) => run());
  }

  return stretches.map(({ from, length = 1_000 }) => {
    const to = from + length;
    const inside = ({ time }: { time: number }) => time >= from && time < to;
    const count = (what: Event) => log.filter((l) => l.what === what && inside(l)).length;
    const done = answers.filter(inside);
    return {
      in: count('in'),
      A: count('A'),
      B: count('B'),
      asked: count('asked'),
      found: count('found'),
      queries: count('query'),
      cores: busy.map((_, core) => {
        const ms = work
          .filter((w) => w.core === core)
          .reduce((sum, w) => sum + Math.max(0, Math.min(w.to, to) - Math.max(w.from, from)), 0);
        return Math.round((100 * ms) / length);
      }),
      waiting: waitingAt[to],
      answered: done.length,
      errors: count('error'),
      msPerAnswer: done.length
        ? Math.round(done.reduce((sum, a) => sum + a.ms, 0) / done.length)
        : undefined,
    };
  });
}
