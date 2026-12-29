import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  SCENARIO,
  SCENARIO_PATHS,
  VALUES,
  canFinish,
  challengeOf,
  getCheck,
  getTranscript,
  isFocused,
  routeFor,
  short,
  verifierFor,
  type CurrentRequest,
  type LoginEntry,
  type LoginSnapshot,
  type Param,
  type ScenarioBeat,
  type TabId,
  type ValueId,
  type ValueKind,
} from './theLoginThatFailsInTheFirstTabScenario';

const ALL = SCENARIO_PATHS.flatMap((p) => p.beats);
const beat = (id: string) => ALL.find((b) => b.id === id)!;
const words = (text: string) => text.trim().split(/\s+/).length;
const IDS = Object.keys(VALUES) as ValueId[];
const kind = (id: ValueId): ValueKind => VALUES[id].kind;
const byShort = new Map(IDS.map((id) => [short(id), id]));
const valueOf = (text: string): ValueId => {
  const id = byShort.get(text);
  if (!id) throw new Error(`No value starts with ${text}`);
  return id;
};

const minutes = (time: string) => {
  const [, h, m] = time.match(/^Mon (\d\d):(\d\d)$/)!;
  return Number(h) * 60 + Number(m);
};

// ---------------------------------------------------------------------------
// The simulation: it reads the transcript's entries as a browser and two servers would, and builds
// the snapshot from nothing else. It shares no state with the written snapshots.

type Sim = Omit<LoginSnapshot, 'request'>;

const empty = (): Sim => ({
  tabs: {
    tab1: { status: 'signed out', page: 'home', params: [] },
    tab2: { status: 'signed out', page: 'home', params: [] },
  },
  storage: [],
  codes: [],
  sam: {},
});

const hash = (verifier: ValueId) =>
  createHash('sha256').update(VALUES[verifier].full).digest('base64url');

/** `code=c6LX… state=B2Cx…` → the parameters. The constant method is not one. */
const paramsIn = (text: string): Param[] =>
  [...text.matchAll(/(code|code_challenge|code_verifier|state)=(\S{4}…)/g)].map(
    ([, name, value]) => ({ name: name as Param['name'], value: valueOf(value) })
  );
const get = (params: Param[], name: string) => params.find((p) => p.name === name)?.value;

function run(sim: Sim, { actor, action, command, output }: LoginEntry): CurrentRequest | undefined {
  const text = command ?? action!;
  const tab: TabId | undefined = /tab 1/i.test(text)
    ? 'tab1'
    : /tab 2/i.test(text)
      ? 'tab2'
      : undefined;
  const params = paramsIn(command ?? '');

  if (action?.startsWith('Clicked "Sign in"')) {
    sim.tabs[tab!] = { status: 'signing in', page: 'home', params: [] };
    const stored = output?.match(/^Stored in localStorage: (\S+) = (\S{4}…)$/);
    if (stored) {
      const key = stored[1] === 'verifier' ? 'verifier' : valueOf(stored[1]);
      const verifier = valueOf(stored[2]);
      const before = sim.storage.find((s) => s.key === key);
      sim.storage = [
        ...sim.storage.filter((s) => s !== before),
        before ? { key, verifier, overwrote: before.verifier } : { key, verifier },
      ];
    }
    return undefined;
  }
  if (action?.startsWith('Changed the app')) {
    Object.assign(sim, empty());
    return undefined;
  }
  if (action?.startsWith('Reloaded')) {
    sim.tabs[tab!] = { status: 'signed out', page: 'home', params: [] };
    return undefined;
  }
  if (!command) return undefined;

  if (command.includes('GET /authorize')) {
    expect(command).toContain('code_challenge_method=S256');
    sim.tabs[tab!] = { status: 'at the sign-in page', page: 'authorize', params };
    return {
      from: tab!,
      to: 'auth',
      via: 'address-bar',
      line: 'GET /authorize',
      params,
      answer: 'the sign-in page',
    };
  }
  if (command.startsWith('Redirect')) {
    const login = sim.tabs[tab!].params;
    // The server sends the state back unchanged.
    expect(get(params, 'state')).toBe(get(login, 'state'));
    const challenge = get(login, 'code_challenge')!;
    sim.codes = [...sim.codes, { code: get(params, 'code')!, challenge, used: false }];
    sim.tabs[tab!] = { status: 'back in the app', page: 'callback', params };
    return { from: 'auth', to: tab!, via: 'address-bar', line: 'redirect to /callback', params };
  }
  if (command.includes('POST /token')) {
    const verifier = get(params, 'code_verifier')!;
    const row = sim.codes.find((c) => c.code === get(params, 'code') && !c.used)!;
    const ok = hash(verifier) === VALUES[row.challenge].full;
    if (tab && !sim.appVerifier) {
      const key = get(sim.tabs[tab].params, 'state') ?? 'verifier';
      // The app sends what it finds in its storage.
      expect(sim.storage.find((s) => s.key === key)?.verifier).toBe(verifier);
      if (ok) sim.storage = sim.storage.filter((s) => s.key !== key);
    }
    if (output) expect(output).toMatch(ok ? /^200 access_token=/ : /^400 invalid_grant$/);
    const token = ok && output ? valueOf(output.split('=')[1]) : undefined;
    if (token) {
      sim.codes = sim.codes.map((c) => (c === row ? { ...c, used: true } : c));
      if (tab) sim.tabs[tab] = { status: 'signed in', page: 'home', params: [], token };
      else sim.sam = { ...sim.sam, answer: '200, access token', token };
    } else if (output && !tab) sim.sam = { ...sim.sam, answer: '400 invalid_grant' };
    return {
      from: tab ?? 'sam',
      to: 'auth',
      via: tab ? 'page' : 'terminal',
      line: 'POST /token',
      params,
      answer: token ? { token } : output ? '400 invalid_grant' : undefined,
    };
  }
  if (command.includes('GET /orders')) {
    const token = valueOf(command.split('Bearer ')[1]);
    const to = tab ?? 'sam';
    // Whoever has the token gets the orders.
    sim.api = { to, token };
    if (tab) sim.tabs[tab] = { ...sim.tabs[tab], page: 'orders' };
    else sim.sam = { ...sim.sam, answer: '200, your orders' };
    return {
      from: to,
      to: 'api',
      via: tab ? 'page' : 'terminal',
      line: 'GET /orders',
      params: [{ name: 'Authorization: Bearer', value: token }],
      answer: '200, your orders',
    };
  }
  if (command.includes('POST /crash-reports')) {
    expect(params).toEqual(sim.tabs[tab!].params);
    sim.tabs[tab!] = { ...sim.tabs[tab!], status: 'stopped by an error' };
    sim.sam = { ...sim.sam, log: params };
    return { from: tab!, to: 'sam', via: 'page', line: 'crash report', params };
  }
  throw new Error(`Unknown entry by ${actor}: ${text}`);
}

/** The snapshots of a route, and for each beat every request that its entries made. */
function replay(route: ScenarioBeat[]) {
  let sim = empty();
  let pending: CurrentRequest | undefined;
  return route.map((b) => {
    // "was dBjf…, overwritten" shows on one beat only.
    sim = {
      ...sim,
      tabs: { ...sim.tabs },
      storage: sim.storage.map(({ key, verifier }) => ({ key, verifier })),
    };
    const requests: CurrentRequest[] = [];
    for (const entry of b.entries) {
      if (entry.action === 'Answered tab 1') {
        const answered = { ...pending!, answer: entry.output as CurrentRequest['answer'] };
        sim.tabs.tab1 = { ...sim.tabs.tab1, status: 'sign-in failed' };
        requests.push(answered);
        continue;
      }
      const request = run(sim, entry);
      if (entry.action?.startsWith('Changed the app') && b.appVerifier)
        sim.appVerifier = b.appVerifier;
      if (request) requests.push(request);
      pending = request ?? pending;
    }
    return { snapshot: { ...sim }, requests };
  });
}

const snapshotOf = ({ tabs, storage, appVerifier, codes, api, sam }: Sim) => ({
  tabs,
  storage,
  appVerifier,
  codes,
  api,
  sam,
});

// ---------------------------------------------------------------------------

describe('values', () => {
  it('has a challenge that is the hash of its verifier', () => {
    const verifiers = IDS.filter((id) => kind(id) === 'verifier');
    expect(verifiers).toHaveLength(7);
    for (const id of verifiers) {
      expect(VALUES[id].full).toMatch(/^[A-Za-z0-9\-._~]{43}$/);
      expect(VALUES[challengeOf(id)!].full, id).toBe(hash(id));
    }
    // RFC 7636, Appendix B.
    expect(VALUES.mainChallenge1.full).toBe('E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM');
    expect(challengeOf('mainCode1')).toBeUndefined();
  });

  it('has a different short form for each, also without regard to case', () => {
    expect(new Set(IDS.map((id) => short(id).toLowerCase())).size).toBe(IDS.length);
  });
});

describe('shape', () => {
  it('has the approved paths, beats and texts', () => {
    expect(SCENARIO_PATHS.map((p) => [p.id, p.beats.length])).toEqual([
      ['main', 9],
      ['per-login', 6],
      ['fixed', 5],
    ]);
    expect(new Set(ALL.map((b) => b.id)).size).toBe(20);
    for (const b of ALL) {
      expect(words(b.title), b.id).toBeLessThanOrEqual(8);
      expect(words(b.caption), b.id).toBeLessThanOrEqual(60);
      expect(b.caption.split('`').length % 2, b.id).toBe(1);
    }
  });

  it('has one choice, on the last beat of main, and both options lead to an ending', () => {
    expect(ALL.filter((b) => b.choice).map((b) => b.id)).toEqual(['server-was-right']);
    const [main, ...endings] = SCENARIO_PATHS;
    const { options } = main.beats[main.beats.length - 1].choice!;
    expect(options.map((o) => o.path)).toEqual(endings.map((p) => p.id));
    endings.forEach((p, i) =>
      expect(p.from).toEqual({ beat: 'server-was-right', option: options[i].id })
    );
    expect(ALL.filter((b) => b.outcome)).toEqual(endings.map((p) => p.beats[p.beats.length - 1]));
  });

  it('routes a pick to its path, and gives each entry its own line in the transcript', () => {
    expect(routeFor([])).toHaveLength(9);
    expect(routeFor(['nope'])).toHaveLength(9);
    expect(routeFor(['per-login'])).toHaveLength(15);
    expect(routeFor(['fixed'])).toHaveLength(14);
    expect(ALL.flatMap((b) => b.entries)).toHaveLength(49);
    const transcript = getTranscript(routeFor([]), 5);
    expect(transcript.slice(-2)).toEqual([
      { beat: 'first-code', time: 'Mon 09:14', actor: 'you', action: 'Signed in in tab 1' },
      {
        beat: 'first-code',
        time: 'Mon 09:14',
        actor: 'auth',
        command: 'Redirect tab 1 to /callback code=c6LX…',
      },
    ]);
  });
});

const FOCUS_KEYS = [
  ...['tab1', 'tab2'].flatMap((t) => [`${t}.status`, `${t}.address`, `${t}.token`]),
  'storage',
  'app.verifier',
  'request',
  'auth.codes',
  'auth.check',
  'api.answer',
  'sam.log',
  'sam.answer',
  'sam.token',
];

describe.each(['per-login', 'fixed'])('route %s', (pick) => {
  const route = routeFor([pick]);
  const replayed = replay(route);

  it('never goes back in time, and focuses only what is there', () => {
    const cast = SCENARIO.cast.map((m) => m.id);
    route.forEach((b, i) => {
      if (i > 0) expect(minutes(b.time)).toBeGreaterThanOrEqual(minutes(route[i - 1].time));
      expect(cast).toContain(b.actor);
      for (const e of b.entries) expect(cast).toContain(e.actor);
      expect(b.focus.length).toBeGreaterThan(0);
      for (const key of b.focus) {
        expect(FOCUS_KEYS, b.id).toContain(key);
        expect(isFocused(b, key)).toBe(true);
      }
      if (isFocused(b, 'request')) expect(b.request, b.id).toBeDefined();
      if (isFocused(b, 'auth.check')) expect(getCheck(b), b.id).toBeDefined();
    });
  });

  it('has the snapshots that the entries lead to', () => {
    route.forEach((b, i) => {
      expect(snapshotOf(b), b.id).toEqual(snapshotOf(replayed[i].snapshot));
      const { requests } = replayed[i];
      if (b.request) expect(requests, b.id).toContainEqual(b.request);
      else expect(requests, b.id).toEqual([]);
    });
  });

  it('keeps codes in order, with their challenge, and never makes a used code unused', () => {
    const start = pick === 'fixed' ? 'same-challenge' : 'own-verifiers';
    route.forEach((b, i) => {
      if (i === 0 || b.id === start) return;
      route[i - 1].codes.forEach((before, n) => {
        const now = b.codes[n];
        expect([now.code, now.challenge]).toEqual([before.code, before.challenge]);
        if (before.used) expect(now.used, b.id).toBe(true);
      });
    });
  });

  it('gives each token request the answer that the comparison demands', () => {
    replayed.forEach(({ snapshot, requests }) => {
      for (const request of requests) {
        if (request.line !== 'POST /token' || !request.answer) continue;
        const { match } = getCheck({ ...snapshot, request })!;
        expect(typeof request.answer === 'object').toBe(match);
      }
    });
  });

  it('keeps the verifier out of addresses, the address bar, the log and the API', () => {
    route.forEach((b, i) => {
      const places = [
        ...b.tabs.tab1.params,
        ...b.tabs.tab2.params,
        ...(b.sam.log ?? []),
        ...replayed[i].requests.filter((r) => r.via === 'address-bar').flatMap((r) => r.params),
      ];
      for (const { value } of places) expect(kind(value), b.id).not.toBe('verifier');
      if (b.api) expect(kind(b.api.token), b.id).toBe('access token');
    });
  });

  it('writes commands that fit the narrowest transcript', () => {
    for (const b of route)
      for (const word of b.entries.flatMap((e) => (e.command ?? '').split(' ')))
        expect(word.length, word).toBeLessThanOrEqual(30);
  });
});

describe('verifiers and state', () => {
  const [main, perLogin, fixed] = SCENARIO_PATHS.map((p) => p.beats);
  const textOf = (beats: ScenarioBeat[]) =>
    beats.flatMap((b) => b.entries.flatMap((e) => [e.command ?? '', e.output ?? ''])).join(' ');
  const shown = (beats: ScenarioBeat[], k: ValueKind) =>
    IDS.filter((id) => kind(id) === k && textOf(beats).includes(short(id)));

  it('sends no state in main and with the fixed verifier', () => {
    expect(textOf([...main, ...fixed])).not.toContain('state');
    expect(shown(perLogin, 'state')).toHaveLength(3);
  });

  it('uses no verifier of main again, a new one for each login, or one for all', () => {
    const own = shown(perLogin, 'verifier');
    expect(new Set(own.map((id) => VALUES[id].full)).size).toBe(4);
    for (const id of shown(main, 'verifier')) {
      expect(own).not.toContain(id);
      expect(shown(fixed, 'verifier')).not.toContain(id);
    }
    expect(shown(fixed, 'verifier')).toEqual(['fixedVerifier']);
    expect(shown(fixed, 'challenge')).toEqual(['fixedChallenge']);
  });
});

describe('aha beats', () => {
  it('second-verifier: tab 1 has not changed, but it cannot finish its login any more', () => {
    const before = beat('first-challenge');
    const after = beat('second-verifier');
    expect(after.tabs.tab1).toEqual(before.tabs.tab1);
    expect(canFinish(before, 'tab1')).toBe(true);
    expect(canFinish(after, 'tab1')).toBe(false);
    // Tab 2 could finish until the end, as the last caption of main says.
    expect(canFinish(beat('server-was-right'), 'tab2')).toBe(true);
    expect(verifierFor(beat('bug-report'), 'tab1')).toBeUndefined();
    expect(canFinish(beat('bug-report'), 'tab1')).toBe(false);
  });

  it('no-match: the code is good, and the verifier belongs to another login', () => {
    const b = beat('no-match');
    expect(getCheck(beat('wrong-verifier'))).toBeUndefined();
    expect(getCheck(b)).toEqual({
      verifier: 'mainVerifier2',
      calculated: 'mainChallenge2',
      stored: 'mainChallenge1',
      match: false,
    });
    expect(b.codes).toEqual([{ code: 'mainCode1', challenge: 'mainChallenge1', used: false }]);
  });

  it('sam-is-refused: Sam has the unused code, but not its verifier', () => {
    const b = beat('sam-is-refused');
    const code = b.codes.find((c) => !c.used)!;
    expect(b.request!.params[0].value).toBe(code.code);
    expect(getCheck(b)!.match).toBe(false);
    expect(challengeOf('crashVerifier')).toBe(code.challenge);
    expect(JSON.stringify([b.sam, b.request])).not.toContain('crashVerifier');
    expect(b.storage.map((s) => s.verifier)).toEqual(['crashVerifier']);
  });

  it('sam-gets-a-token: the server cannot tell Sam from the app', () => {
    expect(getCheck(beat('both-logins-work'))!.match).toBe(true);
    const b = beat('sam-gets-a-token');
    expect(b.request!.from).toBe('sam');
    expect(getCheck(b)!.match).toBe(true);
    expect(b.sam.token).toBe('samToken');
  });
});
