/**
 * The newsletter at noon: a scenario with one choice point. Four times the usual traffic meets a
 * shop whose database is the bottleneck. 2D and 3D views.
 * Spec: docs/stories/systemdesign/the-newsletter-at-noon.md · ADR: docs/adr/0003-scenarios-with-choice-points.md
 *
 * Every beat is one full second, after the beat's last entry. All numbers are assumptions that a
 * learner can check in their head. The tests compare them with a simulation.
 */
import type { TranscriptEntry } from '../../../shared/components/viz/ScenarioPanels';

// ---------------------------------------------------------------------------
// Types

export type ShotId = 'overview' | 'entry' | 'stores';
export type CastId = 'you' | 'sam' | 'cache' | 'database';
export type PlaceId =
  'visitors' | 'balancer' | 'serverA' | 'serverB' | 'cache' | 'waiting' | 'database' | 'numbers';

/** `absent`: not there (yet). `away`: stopped or restarting. */
export type MachineState = 'absent' | 'starting' | 'running' | 'away';

export interface AppServer {
  state: MachineState;
  /** Requests it handled in this second, 5 ms each. */
  requests: number;
}

export interface TrafficSnapshot {
  balancer: { state: MachineState };
  servers: { A: AppServer; B: AppServer };
  /** Results it was asked for in this second, and those it had. */
  cache: { state: MachineState; asked: number; found: number };
  database: {
    state: MachineState;
    /** One entry per core: the share of this second in which it worked, 0 to 100. */
    cores: number[];
    /** Queries started in this second. */
    queries: number;
  };
  /** Requests in the row at the end of this second. */
  waiting: number;
  second: {
    in: number;
    answered: number;
    errors: number;
    /** Average for the answers of this second, in ms. Absent if there were none. */
    msPerAnswer?: number;
  };
}

/** One entry of the transcript. The output `'numbers'` prints this second's numbers. */
export interface TrafficEntry {
  actor: CastId;
  action: string;
  output?: string;
}

export interface Choice {
  question: string;
  options: { id: string; label: string; path: string }[];
}

export interface ScenarioBeat extends TrafficSnapshot {
  id: string;
  /** ≤ 8 words. */
  title: string;
  /** ≤ 60 words, present tense. */
  caption: string;
  shot: ShotId;
  focus: PlaceId[];
  actor: CastId;
  time: string;
  entries: TrafficEntry[];
  /** Only on the last beat of a path. */
  choice?: Choice;
  /** Required on every ending. */
  outcome?: string;
}

export interface ScenarioPath {
  id: string;
  from?: { beat: string; option: string };
  beats: ScenarioBeat[];
}

export interface CastMember {
  id: CastId;
  name: string;
  role: 'developer' | 'teammate' | 'server';
  /** What the member's region is. */
  copy: string;
}

export interface ScenarioMeta {
  id: string;
  title: string;
  summary: string;
  cast: CastMember[];
  /** Section labels from moduleNavigation.ts. */
  concepts: string[];
}

export const SCENARIO: ScenarioMeta = {
  id: 'the-newsletter-at-noon',
  title: 'The newsletter at noon',
  summary:
    'A newsletter brings four times the usual traffic, and half of all requests fail. A second server does not help. Find the machine that is full, choose a fix, and see where it is weak.',
  cast: [
    {
      id: 'you',
      name: 'You',
      role: 'developer',
      copy: "this second's numbers, from your monitoring page",
    },
    { id: 'sam', name: 'Sam', role: 'teammate', copy: 'the load balancer and the app servers' },
    { id: 'cache', name: 'Cache', role: 'server', copy: 'what it was asked and what it found' },
    {
      id: 'database',
      name: 'Database',
      role: 'server',
      copy: 'its cores and the row of waiting requests',
    },
  ],
  concepts: ['Scaling Strategies'],
};

/** The same cell in every view: row = steps from the visitors, col = place in the row. */
export const CELL: Record<Exclude<PlaceId, 'waiting' | 'numbers'>, { col: number; row: number }> = {
  visitors: { col: 0, row: 0 },
  balancer: { col: 0, row: 1 },
  serverA: { col: 0, row: 2 },
  serverB: { col: 1, row: 2 },
  cache: { col: 0, row: 3 },
  database: { col: 1, row: 3 },
};

// ---------------------------------------------------------------------------
// Snapshots

const READ_NUMBERS: TrafficEntry = { actor: 'you', action: 'Read the numbers', output: 'numbers' };

const ABSENT: AppServer = { state: 'absent', requests: 0 };
const running = (requests: number): AppServer => ({ state: 'running', requests });
const found = (hits: number, asked: number): TrafficSnapshot['cache'] => ({
  state: 'running',
  asked,
  found: hits,
});
const twoCores = (queries: number, cores: [number, number]): TrafficSnapshot['database'] => ({
  state: 'running',
  cores,
  queries,
});

/** One app server and a database with 2 cores, on an ordinary morning. */
const MONDAY: TrafficSnapshot = {
  balancer: { state: 'absent' },
  servers: { A: running(25), B: ABSENT },
  cache: { state: 'absent', asked: 0, found: 0 },
  database: twoCores(25, [100, 0]),
  waiting: 0,
  second: { in: 25, answered: 25, errors: 0, msPerAnswer: 45 },
};

const QUIET_SERVERS: Pick<TrafficSnapshot, 'balancer' | 'servers'> = {
  balancer: { state: 'running' },
  servers: { A: running(13), B: running(12) },
};
const TWO_SERVERS: typeof QUIET_SERVERS = {
  balancer: { state: 'running' },
  servers: { A: running(50), B: running(50) },
};

/** 100 requests per second meet a database that answers 50. */
const overloaded = (waiting: number, errors: number, msPerAnswer: number): TrafficSnapshot => ({
  ...MONDAY,
  servers: { A: running(100), B: ABSENT },
  database: twoCores(50, [100, 100]),
  waiting,
  second: { in: 100, answered: 50, errors, msPerAnswer },
});
const FAILING = overloaded(200, 50, 2_035);

const DATABASE_AWAY: TrafficSnapshot['database'] = {
  state: 'away',
  cores: [0, 0, 0, 0, 0, 0, 0, 0],
  queries: 0,
};
const LARGER: TrafficSnapshot = {
  ...MONDAY,
  servers: { A: running(100), B: ABSENT },
  database: { state: 'running', cores: [100, 100, 100, 100, 0, 0, 0, 0], queries: 100 },
  second: { in: 100, answered: 100, errors: 0, msPerAnswer: 45 },
};

const CACHED: TrafficSnapshot = {
  ...TWO_SERVERS,
  cache: found(80, 100),
  database: twoCores(20, [80, 0]),
  waiting: 0,
  second: { in: 100, answered: 100, errors: 0, msPerAnswer: 14 },
};

// ---------------------------------------------------------------------------
// Beats

const CHOICE: Choice = {
  question: "What should change before Thursday's newsletter?",
  options: [
    {
      id: 'scale-up',
      label: 'The database machine: 8 cores instead of 2',
      path: 'scale-up',
    },
    {
      id: 'scale-out',
      label: 'The app: two app servers that ask a shared cache first',
      path: 'scale-out',
    },
  ],
};

const MAIN: ScenarioBeat[] = [
  {
    id: 'ordinary-morning',
    title: 'An ordinary morning',
    caption:
      'You and Sam run an online shop with one app server and one PostgreSQL database with 2 cores. 25 requests arrive per second. Each one needs a database query, and a query keeps one core busy for 40 ms. An answer takes 45 ms. The database is half busy: one core works, the other is free.',
    shot: 'overview',
    focus: ['numbers', 'serverA', 'database'],
    actor: 'you',
    time: 'Mon 11:30',
    entries: [READ_NUMBERS],
    ...MONDAY,
  },
  {
    id: 'newsletter',
    title: 'The newsletter goes out',
    caption:
      'At 12:00, Sam sends the newsletter. Now 100 requests arrive per second, but the database answers only 50. You and Sam do not see that yet, because your monitoring page shows only requests, answers, errors and time. After two seconds, 100 requests are waiting.',
    shot: 'overview',
    focus: ['visitors', 'database', 'numbers'],
    actor: 'sam',
    time: 'Mon 12:00:02',
    entries: [{ actor: 'sam', action: 'Sent the newsletter to all customers' }, READ_NUMBERS],
    ...overloaded(100, 0, 765),
  },
  {
    id: 'row-grows',
    title: 'The rest have to wait',
    caption:
      'Each second, 50 more requests arrive than the database can answer. They wait in a row in front of it. After four seconds, 200 are waiting, and the first one has waited almost 2 seconds. There are still no errors, but an answer now takes 1.8 seconds, not 45 ms.',
    shot: 'stores',
    focus: ['waiting', 'database'],
    actor: 'database',
    time: 'Mon 12:00:04',
    entries: [{ actor: 'database', action: 'Both cores busy, 200 requests waiting' }, READ_NUMBERS],
    ...overloaded(200, 0, 1_765),
  },
  {
    id: 'alarm',
    title: 'Half of all requests fail',
    caption:
      'You get an alarm. The app gives up on a request that has waited 2 seconds and answers with an error. This limit is a setting of the app. It keeps the row at 200. So each second brings 50 answers and 50 errors, and an answer takes 2 seconds.',
    shot: 'overview',
    focus: ['numbers', 'waiting'],
    actor: 'you',
    time: 'Mon 12:02',
    entries: [{ actor: 'you', action: 'Got an alarm: half of all requests fail' }, READ_NUMBERS],
    ...FAILING,
  },
  {
    id: 'second-server',
    title: 'Sam starts a second app server',
    caption:
      'Sam expects that a second app server will help. They start app server B and put a load balancer in front of A and B. B is not ready yet, so the load balancer still sends every request to A. For the visitors, nothing has changed so far.',
    shot: 'entry',
    focus: ['balancer', 'serverB'],
    actor: 'sam',
    time: 'Mon 12:10',
    entries: [
      {
        actor: 'sam',
        action: 'Started app server B and a load balancer',
        output: 'app server B: starting',
      },
      READ_NUMBERS,
    ],
    ...FAILING,
    balancer: { state: 'running' },
    servers: { A: running(100), B: { state: 'starting', requests: 0 } },
  },
  {
    id: 'no-change',
    title: 'Two servers, the same numbers',
    caption:
      'Now the load balancer sends requests to A and B in turn. Each server is only 25% busy. Before, A was 50% busy. But there are still 50 answers and 50 errors per second, and 200 requests are still waiting. Both servers send their queries to the same database.',
    shot: 'overview',
    focus: ['serverA', 'serverB', 'numbers'],
    actor: 'sam',
    time: 'Mon 12:15',
    entries: [
      { actor: 'sam', action: 'Checked app server B', output: 'app server B: ready' },
      READ_NUMBERS,
    ],
    ...FAILING,
    ...TWO_SERVERS,
  },
  {
    id: 'measure-all',
    title: 'You measure every machine',
    caption:
      'You measure every machine, not only the app servers. A and B are 25% busy. The database is 100% busy: both cores work all the time, and 200 requests wait in front of it. The database is the bottleneck. In this example, four or eight app servers would change nothing either.',
    shot: 'stores',
    focus: ['database', 'waiting', 'serverA', 'serverB'],
    actor: 'you',
    time: 'Mon 12:20',
    entries: [
      {
        actor: 'you',
        action: 'Measured every machine',
        output: 'app server A: 25% busy, app server B: 25% busy, database: 100% busy, 200 waiting',
      },
      READ_NUMBERS,
    ],
    ...FAILING,
    ...TWO_SERVERS,
  },
  {
    id: 'spike-over',
    title: 'The spike is over',
    caption:
      '25 requests arrive per second again. Nobody is waiting, and an answer takes 45 ms. But the problem is not solved: only the visitors are gone. The next newsletter goes out on Thursday, and it will bring 100 requests per second again. The database needs more cores or fewer queries.',
    shot: 'overview',
    focus: ['numbers', 'database'],
    actor: 'you',
    time: 'Mon 12:45',
    entries: [READ_NUMBERS],
    ...MONDAY,
    ...QUIET_SERVERS,
    choice: CHOICE,
  },
];

const SCALE_UP: ScenarioBeat[] = [
  {
    id: 'night-change',
    title: 'The shop is down at night',
    caption:
      'Sam moves the database to a machine with 8 cores. For this, the database has to stop, so every request fails. At night, that is only 5 per second. Sam also removes app server B and the load balancer, because they did not help. The code stays as it is.',
    shot: 'stores',
    focus: ['database', 'serverB', 'balancer'],
    actor: 'sam',
    time: 'Tue 02:00',
    entries: [
      { actor: 'sam', action: 'Removed app server B and the load balancer' },
      { actor: 'sam', action: 'Stopped the database to give it 8 cores', output: 'database: away' },
      READ_NUMBERS,
    ],
    ...MONDAY,
    servers: { A: running(5), B: ABSENT },
    database: DATABASE_AWAY,
    second: { in: 5, answered: 0, errors: 5 },
  },
  {
    id: 'thursday-up',
    title: 'Thursday: no errors',
    caption:
      'The newsletter is out, and 100 requests arrive per second. All of them are answered. 100 queries of 40 ms keep 4 cores busy, and the machine has 8. No request has to wait. One app server is enough. It is 50% busy, as on Monday.',
    shot: 'overview',
    focus: ['database', 'waiting', 'numbers'],
    actor: 'you',
    time: 'Thu 12:05',
    entries: [{ actor: 'sam', action: 'Sent the newsletter to all customers' }, READ_NUMBERS],
    ...LARGER,
  },
  {
    id: 'same-query',
    title: 'One query is not faster',
    caption:
      'You measure one query. It still takes 40 ms, as on Monday. More cores do not make this query faster. They let more queries run at the same time. An answer takes 45 ms and not 2 seconds, because the waiting is gone.',
    shot: 'stores',
    focus: ['database', 'waiting'],
    actor: 'you',
    time: 'Thu 12:08',
    entries: [{ actor: 'you', action: 'Measured one query', output: '40 ms' }, READ_NUMBERS],
    ...LARGER,
  },
  {
    id: 'database-away',
    title: 'The database is away',
    caption:
      'The database machine restarts and is away for a minute. The app server still runs, but every request needs a query. So all 6,000 requests of this minute fail: 100 per second for 60 seconds. No other machine has the data.',
    shot: 'overview',
    focus: ['database', 'numbers'],
    actor: 'database',
    time: 'Thu 12:20',
    entries: [{ actor: 'database', action: 'Restarted, away for a minute' }, READ_NUMBERS],
    ...LARGER,
    database: DATABASE_AWAY,
    second: { in: 100, answered: 0, errors: 100 },
  },
  {
    id: 'one-machine',
    title: 'More room, but one machine',
    caption:
      'The database is back, and every request is answered again. In this example, the shop can now answer up to 200 requests per second. After that, both the app server and the database are full. Then you need the next larger machines, or another idea.',
    shot: 'overview',
    focus: ['database', 'numbers'],
    actor: 'you',
    time: 'Thu 12:25',
    entries: [{ actor: 'database', action: 'Running again' }, READ_NUMBERS],
    ...LARGER,
    outcome:
      'No errors on Thursday, and no new code. This is the right choice if a larger machine is enough and a short stop at night does no harm. The price: everything still depends on one database machine.',
  },
];

const SCALE_OUT: ScenarioBeat[] = [
  {
    id: 'ask-cache-first',
    title: 'The code asks a cache first',
    caption:
      'Sam starts a cache that both app servers share, and you release new code. A server now asks the cache first. If the result is not there, the server queries the database and stores the result in the cache for 60 seconds. Of 25 requests, 20 already find their result.',
    shot: 'stores',
    focus: ['cache', 'serverA', 'serverB'],
    actor: 'you',
    time: 'Wed 10:00',
    entries: [
      { actor: 'sam', action: 'Started a shared cache' },
      { actor: 'you', action: 'Released the code that asks the cache first' },
      READ_NUMBERS,
    ],
    ...CACHED,
    ...QUIET_SERVERS,
    cache: found(20, 25),
    database: twoCores(5, [20, 0]),
    second: { in: 25, answered: 25, errors: 0, msPerAnswer: 14 },
  },
  {
    id: 'first-second',
    title: 'The first second on Thursday',
    caption:
      'The newsletter shows 10 products that are not in the cache yet. Each needs one query, and two are requested again before they are stored. With 20 requests for other products, that makes 32 queries in this second. The database can answer 50, so there are no errors.',
    shot: 'stores',
    focus: ['cache', 'database'],
    actor: 'cache',
    time: 'Thu 12:00:01',
    entries: [
      { actor: 'sam', action: 'Sent the newsletter to all customers' },
      { actor: 'cache', action: 'Looked up 100 results', output: '68 found, 32 not found' },
      READ_NUMBERS,
    ],
    ...CACHED,
    cache: found(68, 100),
    database: twoCores(32, [85, 40]),
    second: { ...CACHED.second, msPerAnswer: 29 },
  },
  {
    id: 'cache-works',
    title: 'The cache does the work',
    caption:
      'Now the cache answers 80 of 100 requests, and the database gets only 20 queries per second. This is the work of the cache, not of the second app server. With one app server and the cache, there would be 100 answers and no errors too.',
    shot: 'stores',
    focus: ['cache', 'database', 'numbers'],
    actor: 'cache',
    time: 'Thu 12:05',
    entries: [
      { actor: 'cache', action: 'Looked up 100 results', output: '80 found, 20 not found' },
      READ_NUMBERS,
    ],
    ...CACHED,
  },
  {
    id: 'server-a-stops',
    title: 'Server A stops, B takes over',
    caption:
      'App server A stops. In this example, the load balancer notices it at once and sends every request to B. B is now 50% busy and answers all 100. It also finds the results that A has stored, because the cache is shared. This is what the second server is good for.',
    shot: 'overview',
    focus: ['serverA', 'serverB', 'balancer'],
    actor: 'sam',
    time: 'Thu 12:10',
    entries: [
      {
        actor: 'sam',
        action: 'Saw that app server A had stopped',
        output: 'app server A: stopped',
      },
      READ_NUMBERS,
    ],
    ...CACHED,
    servers: { A: { state: 'away', requests: 0 }, B: running(100) },
  },
  {
    id: 'cache-away',
    title: 'The cache is away',
    caption:
      'Server A runs again, but now the cache is away for a minute. Every request needs a query again, and the database still has only 2 cores. It is like Monday: 50 answers and 50 errors per second. In total, about 2,900 requests fail.',
    shot: 'overview',
    focus: ['cache', 'database', 'waiting', 'numbers'],
    actor: 'cache',
    time: 'Thu 12:20',
    entries: [
      { actor: 'sam', action: 'Started app server A again' },
      { actor: 'cache', action: 'Stopped, away for a minute' },
      READ_NUMBERS,
    ],
    ...FAILING,
    ...TWO_SERVERS,
    cache: { state: 'away', asked: 0, found: 0 },
    waiting: 199,
    second: { ...FAILING.second, msPerAnswer: 2_036 },
  },
  {
    id: 'more-parts',
    title: 'Fewer queries, more parts',
    caption:
      'The cache is back. A few seconds later, there were no more errors. The database gets 20 queries per second, not 100. But the shop now has more parts that can stop, and a visitor can see a result that is up to a minute old.',
    shot: 'overview',
    focus: ['cache', 'database', 'numbers'],
    actor: 'you',
    time: 'Thu 12:25',
    entries: [{ actor: 'cache', action: 'Running again' }, READ_NUMBERS],
    ...CACHED,
    outcome:
      'No errors on Thursday, and one app server can stop without harm. The price: new code, more machines, and answers that can be up to a minute old. It works only if many requests ask for the same results.',
  },
];

export const SCENARIO_PATHS: ScenarioPath[] = [
  { id: 'main', beats: MAIN },
  { id: 'scale-up', from: { beat: 'spike-over', option: 'scale-up' }, beats: SCALE_UP },
  { id: 'scale-out', from: { beat: 'spike-over', option: 'scale-out' }, beats: SCALE_OUT },
];

// ---------------------------------------------------------------------------
// Routes

const getPath = (id: string) => SCENARIO_PATHS.find((p) => p.id === id);

/** The beats a learner sees for their picks, in order. Stops at an unanswered choice. */
export function routeFor(picks: string[]): ScenarioBeat[] {
  const route: ScenarioBeat[] = [];
  let path = getPath('main');
  let i = 0;
  while (path) {
    route.push(...path.beats);
    const { choice }: ScenarioBeat = path.beats[path.beats.length - 1];
    const option = choice?.options.find((o) => o.id === picks[i]);
    path = option && getPath(option.path);
    i += 1;
  }
  return route;
}

// ---------------------------------------------------------------------------
// Pure helpers shared by both views and the tests

/** How busy a machine was in this second, in percent. An app server works 5 ms for a request. */
export function busyOf(beat: TrafficSnapshot, machine: 'serverA' | 'serverB' | 'database'): number {
  if (machine === 'serverA') return beat.servers.A.requests / 2;
  if (machine === 'serverB') return beat.servers.B.requests / 2;
  const { cores } = beat.database;
  return cores.reduce((sum, core) => sum + core, 0) / cores.length;
}

/** The machine that is full while requests wait. */
export const bottleneck = (
  beat: TrafficSnapshot
): 'serverA' | 'serverB' | 'database' | undefined =>
  beat.waiting > 0
    ? (['serverA', 'serverB', 'database'] as const).find((m) => busyOf(beat, m) >= 100)
    : undefined;

/** One block stands for 10 waiting requests. The last one can stand for fewer. */
export const blocks = (beat: TrafficSnapshot): number => Math.ceil(beat.waiting / 10);

/** `45 ms`, `1.8 s`. */
export const formatTime = (ms: number): string =>
  ms < 1_000 ? `${Math.round(ms)} ms` : `${(ms / 1_000).toFixed(1)} s`;

/** This second's numbers in one line, as in the transcript. */
export function numbersLine({ second }: TrafficSnapshot): string {
  const { answered, errors, msPerAnswer } = second;
  const line = `in ${second.in}, answered ${answered}, errors ${errors}`;
  return msPerAnswer === undefined ? line : `${line}, ${formatTime(msPerAnswer)} per answer`;
}

/** The cells of "this second": a label and a value. */
export const numberCells = ({
  second,
}: TrafficSnapshot): { label: string; value: string; tone?: 'good' | 'bad' }[] => [
  { label: 'in', value: `${second.in}` },
  { label: 'answered', value: `${second.answered}`, tone: second.answered ? 'good' : undefined },
  { label: 'errors', value: `${second.errors}`, tone: second.errors ? 'bad' : undefined },
  {
    label: 'per answer',
    value: second.msPerAnswer === undefined ? '–' : formatTime(second.msPerAnswer),
  },
];

export function stateOf(beat: TrafficSnapshot, place: PlaceId): MachineState {
  switch (place) {
    case 'balancer':
      return beat.balancer.state;
    case 'serverA':
      return beat.servers.A.state;
    case 'serverB':
      return beat.servers.B.state;
    case 'cache':
      return beat.cache.state;
    case 'waiting':
    case 'database':
      return beat.database.state;
    default:
      return 'running';
  }
}

const gets = (server: AppServer) => server.state === 'running' && server.requests > 0;

function balancerText({ balancer, servers }: TrafficSnapshot): string {
  if (balancer.state === 'absent') return 'none';
  if (gets(servers.A) && gets(servers.B)) return 'in turn';
  return gets(servers.A) ? 'all to A' : 'all to B';
}

const serverText = (state: MachineState, busy: number): string =>
  ({ absent: 'none', starting: 'starting', away: 'stopped', running: `${busy}% busy` })[state];

/** What a place says: its name, then what it does. */
export function placeText(
  beat: TrafficSnapshot,
  place: Exclude<PlaceId, 'numbers'>
): [string, string] {
  const { cache, database } = beat;
  switch (place) {
    case 'visitors':
      return ['visitors', `${beat.second.in} requests`];
    case 'balancer':
      return ['load balancer', balancerText(beat)];
    case 'serverA':
      return ['server A', serverText(beat.servers.A.state, busyOf(beat, 'serverA'))];
    case 'serverB':
      return ['server B', serverText(beat.servers.B.state, busyOf(beat, 'serverB'))];
    case 'cache':
      if (cache.state === 'running')
        return ['shared cache', `${cache.found} of ${cache.asked} found`];
      return ['shared cache', cache.state === 'away' ? 'away' : 'none'];
    case 'waiting':
      return ['waiting', `${beat.waiting}`];
    case 'database':
      return [
        `database, ${database.cores.length} cores`,
        database.state === 'away'
          ? 'away'
          : `${busyOf(beat, 'database')}% busy, ${database.queries} queries`,
      ];
  }
}

export interface TrafficLink {
  from: PlaceId;
  to: PlaceId;
  /** Only for the links in front of the app servers. The other machines say their number. */
  perSecond?: number;
}

/** The links that carried requests in this second. Those to the database end at the row. */
export function linksOf(beat: TrafficSnapshot): TrafficLink[] {
  const { balancer, servers, cache, database, second } = beat;
  const links: TrafficLink[] = [];
  const direct = balancer.state !== 'running';
  links.push({ from: 'visitors', to: direct ? 'serverA' : 'balancer', perSecond: second.in });
  for (const id of ['A', 'B'] as const) {
    if (!gets(servers[id])) continue;
    const server: PlaceId = `server${id}`;
    if (!direct) links.push({ from: 'balancer', to: server, perSecond: servers[id].requests });
    if (cache.asked > 0) links.push({ from: server, to: 'cache' });
    if (database.queries > 0) links.push({ from: server, to: 'waiting' });
  }
  return links;
}

/** The transcript up to and including `route[index]`: one entry for each of a beat's entries. */
export const getTranscript = (route: ScenarioBeat[], index: number): TranscriptEntry[] =>
  route.slice(0, index + 1).flatMap((b) =>
    b.entries.map((entry) => ({
      beat: b.id,
      time: b.time,
      ...entry,
      ...(entry.output === 'numbers' && { output: numbersLine(b) }),
    }))
  );

export const isFocused = (beat: ScenarioBeat, key: PlaceId): boolean => beat.focus.includes(key);
