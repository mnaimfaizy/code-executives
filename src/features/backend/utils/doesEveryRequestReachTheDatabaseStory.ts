/**
 * Does Every Request Reach the Database?: one beat model, rendered by a 2D (SVG) and a 3D view.
 * Spec: docs/stories/backend/does-every-request-reach-the-database.md
 *
 * Three requests for one product and one price change go through a load balancer to two servers
 * that share a cache and a database. Every beat is a full snapshot after its last hop. The test
 * runs STORY_CODE and compares.
 */

export type ShotId = 'overview' | 'entry' | 'stores';
export type ServerId = 'serverA' | 'serverB';
export type TierId = 'client' | 'balancer' | ServerId | 'cache' | 'database';

/** One message between two tiers. A request goes deeper, an answer comes back. */
export interface Hop {
  from: TierId;
  to: TierId;
  kind: 'request' | 'answer';
  op: 'http' | 'get' | 'read' | 'store' | 'set-price' | 'delete';
  /** What the drawing writes on the link. */
  text: string;
}
export interface Caller {
  name: 'visitor 1' | 'visitor 2' | 'the shop';
  /** Absent while the caller waits. */
  result?: { price: number } | 'confirmed';
}
export interface CacheEntry {
  key: string;
  price: number;
  storedAt: number;
  ttl: number;
}

export interface StoryBeat {
  id: string;
  title: string;
  /** Code in a caption stands in backticks. */
  caption: string;
  /** 1-based line of STORY_CODE, or 0 when no code runs. */
  line: number;
  /** Which lines ran on this beat. */
  lineNote: string;
  shot: ShotId;
  /** A tier, or `cache.entry`, `database.price` or `database.reads`. */
  focus: string[];
  /** Seconds since the first request. */
  time: number;
  caller?: Caller;
  running?: { server: ServerId; fn: 'getProduct' | 'changePrice' };
  cache: CacheEntry[];
  database: { id: number; price: number };
  /** Database reads since the start. */
  reads: number;
  /** The tiers that the open request has reached and that still owe an answer. */
  waiting: TierId[];
  /** The messages of this beat, in order. The snapshot is the state after the last one. */
  hops: Hop[];
}

/** Both servers run this. `cache` and `db` are two small interfaces, not a real library. */
export const STORY_CODE = `async function getProduct(id) {
  const cached = await cache.get(\`product:\${id}\`);
  if (cached) return cached;

  const product = await db.readProduct(id);
  await cache.set(\`product:\${id}\`, product, { ttl: 60 });
  return product;
}

async function changePrice(id, price) {
  await db.updatePrice(id, price);
  await cache.delete(\`product:\${id}\`);
}`;

const KEY = 'product:42';

export const STORY_BEATS: readonly StoryBeat[] = [
  {
    id: 'tiers',
    title: 'Two servers, one cache, one database',
    caption:
      'A visitor’s browser talks only to the load balancer. Servers A and B run the same code, and both use the same cache and the same database. The cache is still empty. The database holds the price of product 42: 1000. Does every request have to reach the database?',
    line: 0,
    lineNote: 'Both servers have this code. Nothing runs yet.',
    shot: 'overview',
    focus: ['cache', 'database'],
    time: 0,
    cache: [],
    database: { id: 42, price: 1000 },
    reads: 0,
    waiting: [],
    hops: [],
  },
  {
    id: 'pick-a',
    title: 'The load balancer picks server A',
    caption:
      'Visitor 1 opens the page of product 42. The browser sends `GET /products/42` to the load balancer. The load balancer picks server A and passes the request on, over its own connection to A. So there are two connections, and the browser never talks to A directly.',
    line: 1,
    lineNote: 'Server A starts getProduct.',
    shot: 'entry',
    focus: ['balancer', 'serverA'],
    time: 0,
    caller: { name: 'visitor 1' },
    running: { server: 'serverA', fn: 'getProduct' },
    cache: [],
    database: { id: 42, price: 1000 },
    reads: 0,
    waiting: ['client', 'balancer', 'serverA'],
    hops: [
      { from: 'client', to: 'balancer', kind: 'request', op: 'http', text: 'GET /products/42' },
      { from: 'balancer', to: 'serverA', kind: 'request', op: 'http', text: 'GET /products/42' },
    ],
  },
  {
    id: 'miss',
    title: 'Server A asks the cache first',
    caption:
      'Server A runs `getProduct`. It asks the shared cache for the entry `product:42`. The cache has no such entry, so the answer is nothing. This is called a miss.',
    line: 2,
    lineNote: 'Server A ran line 2.',
    shot: 'stores',
    focus: ['serverA', 'cache'],
    time: 0,
    caller: { name: 'visitor 1' },
    running: { server: 'serverA', fn: 'getProduct' },
    cache: [],
    database: { id: 42, price: 1000 },
    reads: 0,
    waiting: ['client', 'balancer', 'serverA'],
    hops: [
      { from: 'serverA', to: 'cache', kind: 'request', op: 'get', text: 'get product:42' },
      { from: 'cache', to: 'serverA', kind: 'answer', op: 'get', text: 'nothing' },
    ],
  },
  {
    id: 'database-read',
    title: 'Server A asks the database itself',
    caption:
      'Now server A asks the database and gets 1000. The question comes from the server, not from the cache. The cache is not a station on the way to the database. Both are one step behind the server. The counter shows the first database read.',
    line: 5,
    lineNote: 'Server A ran line 3, which found nothing to return, and then line 5.',
    shot: 'stores',
    focus: ['serverA', 'database', 'database.reads'],
    time: 0,
    caller: { name: 'visitor 1' },
    running: { server: 'serverA', fn: 'getProduct' },
    cache: [],
    database: { id: 42, price: 1000 },
    reads: 1,
    waiting: ['client', 'balancer', 'serverA'],
    hops: [
      { from: 'serverA', to: 'database', kind: 'request', op: 'read', text: 'read product' },
      { from: 'database', to: 'serverA', kind: 'answer', op: 'read', text: '1000' },
    ],
  },
  {
    id: 'store',
    title: 'Server A stores a copy',
    caption:
      'Server A stores the product in the shared cache, for 60 seconds. After that, the cache no longer returns it. The price now exists twice: the original in the database and a copy in the cache.',
    line: 6,
    lineNote: 'Server A ran line 6.',
    shot: 'stores',
    focus: ['serverA', 'cache.entry'],
    time: 0,
    caller: { name: 'visitor 1' },
    running: { server: 'serverA', fn: 'getProduct' },
    cache: [{ key: KEY, price: 1000, storedAt: 0, ttl: 60 }],
    database: { id: 42, price: 1000 },
    reads: 1,
    waiting: ['client', 'balancer', 'serverA'],
    hops: [
      { from: 'serverA', to: 'cache', kind: 'request', op: 'store', text: 'store 1000, 60 s' },
    ],
  },
  {
    id: 'answer',
    title: 'The answer goes back the same way',
    caption:
      'Server A answers the load balancer, and the load balancer answers the browser. Visitor 1 sees 1000. The database and the cache never talk to the browser. This request needed one database read.',
    line: 7,
    lineNote: 'Server A ran line 7.',
    shot: 'entry',
    focus: ['client', 'balancer'],
    time: 0,
    caller: { name: 'visitor 1', result: { price: 1000 } },
    cache: [{ key: KEY, price: 1000, storedAt: 0, ttl: 60 }],
    database: { id: 42, price: 1000 },
    reads: 1,
    waiting: [],
    hops: [
      { from: 'serverA', to: 'balancer', kind: 'answer', op: 'http', text: '200, price 1000' },
      { from: 'balancer', to: 'client', kind: 'answer', op: 'http', text: '200, price 1000' },
    ],
  },
  {
    id: 'pick-b',
    title: 'Ten seconds later, server B',
    caption:
      'Visitor 2 opens the same page. This load balancer takes turns, so it picks server B now. B has never handled a request for this product. The entry in the cache has 50 seconds left. Does B have to read the database?',
    line: 1,
    lineNote: 'Server B starts getProduct.',
    shot: 'entry',
    focus: ['balancer', 'serverB'],
    time: 10,
    caller: { name: 'visitor 2' },
    running: { server: 'serverB', fn: 'getProduct' },
    cache: [{ key: KEY, price: 1000, storedAt: 0, ttl: 60 }],
    database: { id: 42, price: 1000 },
    reads: 1,
    waiting: ['client', 'balancer', 'serverB'],
    hops: [
      { from: 'client', to: 'balancer', kind: 'request', op: 'http', text: 'GET /products/42' },
      { from: 'balancer', to: 'serverB', kind: 'request', op: 'http', text: 'GET /products/42' },
    ],
  },
  {
    id: 'hit',
    title: 'A hit through another server',
    caption:
      'B asks the shared cache and gets 1000. This is a hit, although A stored the entry, because both servers use the same cache. B answers without the database. The counter still shows 1. The hit saved the second trip, to the database. The cache is as many steps away as the database.',
    line: 3,
    lineNote: 'Server B ran lines 2 and 3. Line 3 returned, so lines 5 to 7 never ran.',
    shot: 'overview',
    focus: ['serverB', 'cache.entry', 'database.reads'],
    time: 10,
    caller: { name: 'visitor 2', result: { price: 1000 } },
    cache: [{ key: KEY, price: 1000, storedAt: 0, ttl: 60 }],
    database: { id: 42, price: 1000 },
    reads: 1,
    waiting: [],
    hops: [
      { from: 'serverB', to: 'cache', kind: 'request', op: 'get', text: 'get product:42' },
      { from: 'cache', to: 'serverB', kind: 'answer', op: 'get', text: '1000' },
      { from: 'serverB', to: 'balancer', kind: 'answer', op: 'http', text: '200, price 1000' },
      { from: 'balancer', to: 'client', kind: 'answer', op: 'http', text: '200, price 1000' },
    ],
  },
  {
    id: 'price-change',
    title: 'The cache does not notice the change',
    caption:
      'The shop changes the price to 900 with `PUT /products/42`. Server A writes 900 to the database. Nothing tells the cache about it, so the entry still says 1000, for 40 more seconds. A request at this moment would get the old price.',
    line: 11,
    lineNote: 'Server A started changePrice and ran line 11.',
    shot: 'overview',
    focus: ['database.price', 'cache.entry'],
    time: 20,
    caller: { name: 'the shop' },
    running: { server: 'serverA', fn: 'changePrice' },
    cache: [{ key: KEY, price: 1000, storedAt: 0, ttl: 60 }],
    database: { id: 42, price: 900 },
    reads: 1,
    waiting: ['client', 'balancer', 'serverA'],
    hops: [
      {
        from: 'client',
        to: 'balancer',
        kind: 'request',
        op: 'http',
        text: 'PUT /products/42: 900',
      },
      {
        from: 'balancer',
        to: 'serverA',
        kind: 'request',
        op: 'http',
        text: 'PUT /products/42: 900',
      },
      { from: 'serverA', to: 'database', kind: 'request', op: 'set-price', text: 'set price 900' },
    ],
  },
  {
    id: 'delete',
    title: 'Server A deletes the old copy',
    caption:
      'The next line of the code deletes the entry from the cache. Now no copy with the old price is left. Then A confirms the change to the shop. A does not store 900 in the cache. The next read will do that.',
    line: 12,
    lineNote: 'Server A ran line 12.',
    shot: 'overview',
    focus: ['serverA', 'cache'],
    time: 20,
    caller: { name: 'the shop', result: 'confirmed' },
    cache: [],
    database: { id: 42, price: 900 },
    reads: 1,
    waiting: [],
    hops: [
      { from: 'serverA', to: 'cache', kind: 'request', op: 'delete', text: 'delete product:42' },
      { from: 'serverA', to: 'balancer', kind: 'answer', op: 'http', text: '204, done' },
      { from: 'balancer', to: 'client', kind: 'answer', op: 'http', text: '204, done' },
    ],
  },
  {
    id: 'refill',
    title: 'The next read fills the cache again',
    caption:
      'Visitor 1 opens the page again, and this time B gets the request. B finds nothing in the cache, reads 900 from the database, stores it and answers. That is the second database read, for three page views. So not every request reaches the database.',
    line: 7,
    lineNote: 'Server B ran lines 2, 3, 5, 6 and 7.',
    shot: 'overview',
    focus: ['serverB', 'cache.entry', 'database.price', 'database.reads'],
    time: 25,
    caller: { name: 'visitor 1', result: { price: 900 } },
    cache: [{ key: KEY, price: 900, storedAt: 25, ttl: 60 }],
    database: { id: 42, price: 900 },
    reads: 2,
    waiting: [],
    hops: [
      { from: 'client', to: 'balancer', kind: 'request', op: 'http', text: 'GET /products/42' },
      { from: 'balancer', to: 'serverB', kind: 'request', op: 'http', text: 'GET /products/42' },
      { from: 'serverB', to: 'cache', kind: 'request', op: 'get', text: 'get product:42' },
      { from: 'cache', to: 'serverB', kind: 'answer', op: 'get', text: 'nothing' },
      { from: 'serverB', to: 'database', kind: 'request', op: 'read', text: 'read product' },
      { from: 'database', to: 'serverB', kind: 'answer', op: 'read', text: '900' },
      { from: 'serverB', to: 'cache', kind: 'request', op: 'store', text: 'store 900, 60 s' },
      { from: 'serverB', to: 'balancer', kind: 'answer', op: 'http', text: '200, price 900' },
      { from: 'balancer', to: 'client', kind: 'answer', op: 'http', text: '200, price 900' },
    ],
  },
];

export const TIERS: readonly TierId[] = [
  'client',
  'balancer',
  'serverA',
  'serverB',
  'cache',
  'database',
];

export const TIER_NAME: Record<TierId, string> = {
  client: 'client',
  balancer: 'load balancer',
  serverA: 'server A',
  serverB: 'server B',
  cache: 'shared cache',
  database: 'database',
};

const DEPTH: Record<TierId, number> = {
  client: 0,
  balancer: 1,
  serverA: 2,
  serverB: 2,
  cache: 3,
  database: 3,
};

/** How many steps a request has gone when it gets here. */
export const depthOf = (tier: TierId): number => DEPTH[tier];

/** Seconds until the cache no longer returns this entry. */
export const secondsLeft = ({ time }: StoryBeat, { storedAt, ttl }: CacheEntry): number =>
  storedAt + ttl - time;

/** The copy in the cache has another price than the original. */
export const isOld = ({ cache, database }: StoryBeat): boolean =>
  cache.some((entry) => entry.price !== database.price);

export type LinkId = `${TierId}-${TierId}`;

/** Every pair of tiers that talk to each other, the upper one first. */
export const LINKS: readonly { id: LinkId; upper: TierId; lower: TierId }[] = [
  { id: 'client-balancer', upper: 'client', lower: 'balancer' },
  { id: 'balancer-serverA', upper: 'balancer', lower: 'serverA' },
  { id: 'balancer-serverB', upper: 'balancer', lower: 'serverB' },
  { id: 'serverA-cache', upper: 'serverA', lower: 'cache' },
  { id: 'serverA-database', upper: 'serverA', lower: 'database' },
  { id: 'serverB-cache', upper: 'serverB', lower: 'cache' },
  { id: 'serverB-database', upper: 'serverB', lower: 'database' },
];

export interface NumberedHop extends Hop {
  /** Its place in the beat, from 1. */
  n: number;
}
export interface UsedLink {
  id: LinkId;
  upper: TierId;
  lower: TierId;
  hops: NumberedHop[];
}

const joins = ({ from, to }: Hop, a: TierId, b: TierId) =>
  (from === a && to === b) || (from === b && to === a);

/** The hops of a beat, grouped by the link that they use. */
export const linksOf = ({ hops }: StoryBeat): UsedLink[] =>
  LINKS.map((link) => ({
    ...link,
    hops: hops
      .map((hop, i) => ({ ...hop, n: i + 1 }))
      .filter((hop) => joins(hop, link.upper, link.lower)),
  })).filter((link) => link.hops.length > 0);

/** All hops between two tiers, in both directions. */
export const hopsBetween = (beats: readonly StoryBeat[], a: TierId, b: TierId): Hop[] =>
  beats.flatMap(({ hops }) => hops.filter((hop) => joins(hop, a, b)));

/** The server that stored what the cache holds at this beat. */
export const storedBy = (beats: readonly StoryBeat[], index: number): TierId | undefined =>
  beats[index].cache.length === 0
    ? undefined
    : beats
        .slice(0, index + 1)
        .flatMap(({ hops }) => hops)
        .filter(({ op }) => op === 'store')
        .at(-1)?.from;

export interface TierLine {
  text: string;
  /** The key that a focus on this line has, for example `cache.entry`. */
  field?: 'cache.entry' | 'database.price' | 'database.reads';
}

/** The lines in a tier's box. The first one is its name. */
export function tierText(beat: StoryBeat, tier: TierId): TierLine[] {
  const name = TIER_NAME[tier];
  switch (tier) {
    case 'client': {
      const { caller } = beat;
      if (!caller) return [{ text: name }, { text: 'no request yet' }];
      const { result } = caller;
      const state = !result
        ? 'waits'
        : result === 'confirmed'
          ? 'change confirmed'
          : `sees ${result.price}`;
      return [{ text: `${name}: ${caller.name}` }, { text: state }];
    }
    case 'balancer':
      return [{ text: name }];
    case 'serverA':
    case 'serverB':
      return [
        { text: name },
        { text: beat.running?.server === tier ? `runs ${beat.running.fn}` : 'idle' },
      ];
    case 'cache': {
      const [entry] = beat.cache;
      if (!entry) return [{ text: name }, { text: 'empty', field: 'cache.entry' }];
      return [
        { text: name },
        { text: `${entry.key}${isOld(beat) ? ' (old)' : ''}`, field: 'cache.entry' },
        { text: `${entry.price}, ${secondsLeft(beat, entry)} s left`, field: 'cache.entry' },
      ];
    }
    case 'database':
      return [
        { text: name },
        { text: `product ${beat.database.id}: ${beat.database.price}`, field: 'database.price' },
        { text: `reads so far: ${beat.reads}`, field: 'database.reads' },
      ];
  }
}

/** What a hop's line on a link says. The arrow is the view's: deeper is not the same way in both. */
export const hopText = ({ n, text }: NumberedHop, arrow: string): string => `${n} ${arrow} ${text}`;

export const isFocused = (beat: StoryBeat, key: string): boolean => beat.focus.includes(key);

/** One hop's effect on what the tiers hold. */
function afterHop(state: StoryBeat, hop: Hop, end: StoryBeat): StoryBeat {
  switch (hop.op) {
    case 'http': {
      if (hop.kind === 'request') {
        const waiting = [...state.waiting, hop.from, hop.to].filter(
          (tier, i, all) => all.indexOf(tier) === i
        );
        if (hop.to !== 'serverA' && hop.to !== 'serverB') return { ...state, waiting };
        const fn = hop.text.startsWith('PUT') ? 'changePrice' : 'getProduct';
        return { ...state, waiting, running: { server: hop.to, fn } };
      }
      const waiting = state.waiting.filter((tier) => tier !== hop.from);
      if (hop.to !== 'client') return { ...state, waiting, running: undefined };
      return { ...state, waiting: waiting.filter((tier) => tier !== 'client'), caller: end.caller };
    }
    case 'read':
      return hop.kind === 'request' ? { ...state, reads: state.reads + 1 } : state;
    case 'store':
      return { ...state, cache: end.cache };
    case 'delete':
      return { ...state, cache: [] };
    case 'set-price':
      return { ...state, database: end.database };
    case 'get':
      return state;
  }
}

/**
 * The beat after its first `shown` hops: what a view draws while the hops appear one after the
 * other. After all of them, it is the beat itself.
 */
export function beatAfter(index: number, shown: number): StoryBeat {
  const beat = STORY_BEATS[index];
  const before = STORY_BEATS[index - 1];
  if (!before) return beat;
  const open = before.caller !== undefined && before.caller.result === undefined;
  const start: StoryBeat = {
    ...beat,
    // A new request: its caller waits from the start
    caller: open ? before.caller : beat.caller && { name: beat.caller.name },
    running: before.running,
    cache: before.cache,
    database: before.database,
    reads: before.reads,
    waiting: before.waiting,
  };
  return beat.hops.slice(0, shown).reduce((state, hop) => afterHop(state, hop, beat), start);
}
