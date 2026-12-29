/**
 * The login that fails in the first tab: a scenario with one choice point. Two logins overlap in
 * two browser tabs, and the app keeps the PKCE verifier of both in one place. 2D only.
 * Spec: docs/stories/auth/the-login-that-fails-in-the-first-tab.md · ADR: docs/adr/0003-scenarios-with-choice-points.md
 *
 * Every beat is the snapshot after its last entry. Snapshots hold ids of VALUES, never strings.
 * What the server's check says is calculated from the request and the list of codes.
 */
import type { TranscriptEntry } from '../../../shared/components/viz/ScenarioPanels';

// ---------------------------------------------------------------------------
// Values

export type ValueKind = 'verifier' | 'challenge' | 'state' | 'code' | 'access token';

/** Every value once. A script made them: each challenge is the hash of its verifier (RFC 7636, 4.2). */
export const VALUES = {
  mainVerifier1: {
    kind: 'verifier',
    full: 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk',
    challenge: 'mainChallenge1',
  },
  mainChallenge1: { kind: 'challenge', full: 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM' },
  mainVerifier2: {
    kind: 'verifier',
    full: '4FSHRk9Qh-Z5tW0n2z12OlhU7QYyoEqD1nm5ZIfu4Vw',
    challenge: 'mainChallenge2',
  },
  mainChallenge2: { kind: 'challenge', full: 'mreF92S8uIrXCsB0UAE_eIGYHGEf4SxNjk3p1GZU9zM' },
  mainCode1: { kind: 'code', full: 'c6LXyG6h31nfFQQ6FRo-Xw' },
  ownState1: { kind: 'state', full: 'B2Cxk14p2735xqd3kyoa-A' },
  ownVerifier1: {
    kind: 'verifier',
    full: '42yZIqbYUyJVoK-iPO1cq6sdhfXb3h270qjQfrBxIIA',
    challenge: 'ownChallenge1',
  },
  ownChallenge1: { kind: 'challenge', full: 'ZUb8JV84C9M2gqrB-EpFAeHmZIMWMfULOcFvL9Ul5Aw' },
  ownState2: { kind: 'state', full: 'Lpt8FwiZSN218IEtZY3b9g' },
  ownVerifier2: {
    kind: 'verifier',
    full: 'Zjp3n0hE_nYkwTq2Z3usdkVyjSWAtoFzO1REDXmMr8s',
    challenge: 'ownChallenge2',
  },
  ownChallenge2: { kind: 'challenge', full: 'NW2zwy4Osnr51b_BbEKPnqeHBoGEs0xCe-YnyWTEx2E' },
  ownCode1: { kind: 'code', full: 'S76kIMIFneTN2oM71REi7g' },
  ownCode2: { kind: 'code', full: 'AjX4DltD1T4k0_HW4FN6IQ' },
  ownToken1: { kind: 'access token', full: 'pK8UwCojzjU5XL0otuPNyzqo_qwtmvwMv8ef28Fuppg' },
  ownToken2: { kind: 'access token', full: 'Fz8RFy9BTLSM_zclcWptJFy2_4uRi-7EehirLXDBCAc' },
  crashState: { kind: 'state', full: 'Htn67VGdvfJt649FQqGctA' },
  crashVerifier: {
    kind: 'verifier',
    full: 'xj2K6LJVU8FdkjxHmqT8Qk_MulXDdH09g_hTHEPUgAo',
    challenge: 'crashChallenge',
  },
  crashChallenge: { kind: 'challenge', full: '6cPK2DLsgVJcT8dhheJ35v5dw16CMPsO_VrHuUEfqyg' },
  crashCode: { kind: 'code', full: '4MxVx8WFIEDXSIc_NaTHKw' },
  samVerifier: {
    kind: 'verifier',
    full: 'xdR33yk14DCsO0TiSvx9ck4kpht3YFFNQqtY1dzrmi8',
    challenge: 'samChallenge',
  },
  samChallenge: { kind: 'challenge', full: 'N5jmxGEYRpqaQr8iZgxRs-OOyEDguHYQ-7yMfYnm1MA' },
  fixedVerifier: {
    kind: 'verifier',
    full: '7YjGx2Vp_JTh-T_qa4n8k8pMCTKBG2Y-FpEp2ldeQ-U',
    challenge: 'fixedChallenge',
  },
  fixedChallenge: { kind: 'challenge', full: 'n6SvPFQ1ch1hHYVIMCXuCFr55rhLKYoSaKv3SL0ID38' },
  fixedCode1: { kind: 'code', full: 'th3EXI2CMVscgef1W0gczw' },
  fixedCode2: { kind: 'code', full: 'rf9Y5vvukNNwW7f2eOwi2A' },
  fixedToken1: { kind: 'access token', full: '7mkHb0hrubCsqdMNYCKmYnTgdujEEj6utqQ-I_9ahgk' },
  fixedToken2: { kind: 'access token', full: 'bYm7sPuj8WjlzAkp_2OTQIXgtBEH4lrDM48ohpWgk84' },
  fixedCrashCode: { kind: 'code', full: 'T4nsVmB63dsKRQStsSSGTg' },
  samToken: { kind: 'access token', full: 'Jf8KRD4FkYL4Zgl1ZWApahmIYxFVeKxQAzSy-80pCOE' },
} as const satisfies Record<string, { kind: ValueKind; full: string; challenge?: string }>;

export type ValueId = keyof typeof VALUES;

// ---------------------------------------------------------------------------
// Types

export type ShotId = 'overview' | 'browser' | 'login' | 'api' | 'sam';
export type CastId = 'you' | 'auth' | 'api' | 'sam';
export type TabId = 'tab1' | 'tab2';
export type PlaceId = TabId | 'auth' | 'api' | 'sam';

export interface CastMember {
  id: CastId;
  name: string;
  role: 'developer' | 'teammate' | 'server';
  /** What the member's region is. */
  copy: string;
}

export interface Param {
  name: 'code' | 'code_challenge' | 'code_verifier' | 'state' | 'Authorization: Bearer';
  value: ValueId;
}

export interface TabState {
  status:
    | 'signed out'
    | 'signing in'
    | 'at the sign-in page'
    | 'back in the app'
    | 'signed in'
    | 'sign-in failed'
    | 'stopped by an error';
  page: 'home' | 'orders' | 'callback' | 'authorize';
  /** The values in its address. */
  params: Param[];
  token?: ValueId;
}

export interface StoredVerifier {
  /** The fixed name `verifier`, or the login's `state`. */
  key: 'verifier' | ValueId;
  verifier: ValueId;
  /** Only on the beat that overwrites it. */
  overwrote?: ValueId;
}

export interface IssuedCode {
  code: ValueId;
  /** Stored with the code when it was created. */
  challenge: ValueId;
  used: boolean;
}

export interface CurrentRequest {
  from: PlaceId;
  to: PlaceId;
  via: 'address-bar' | 'page' | 'terminal';
  line: 'GET /authorize' | 'redirect to /callback' | 'POST /token' | 'GET /orders' | 'crash report';
  params: Param[];
  answer?: 'the sign-in page' | '400 invalid_grant' | '200, your orders' | { token: ValueId };
}

export interface LoginSnapshot {
  tabs: Record<TabId, TabState>;
  /** localStorage, which both tabs share. */
  storage: StoredVerifier[];
  /** The verifier in the app's JavaScript. Only on the path `fixed`. */
  appVerifier?: ValueId;
  codes: IssuedCode[];
  /** The orders API's last answer: who got the orders, and with which token. */
  api?: { to: PlaceId; token: ValueId };
  sam: {
    /** The values in the address that the crash report recorded. */
    log?: Param[];
    answer?: '400 invalid_grant' | '200, access token' | '200, your orders';
    token?: ValueId;
  };
  /** The request that the caption is about. */
  request?: CurrentRequest;
}

/** One entry of the transcript. */
export interface LoginEntry {
  actor: CastId;
  command?: string;
  action?: string;
  output?: string;
}

export interface Choice {
  question: string;
  options: { id: string; label: string; path: string }[];
}

export interface ScenarioBeat extends LoginSnapshot {
  id: string;
  /** ≤ 8 words. */
  title: string;
  /** ≤ 60 words, present tense. */
  caption: string;
  shot: ShotId;
  /**
   * What to spotlight: `tab1.status`, `tab1.address`, `tab1.token`, the same for `tab2`, `storage`,
   * `app.verifier`, `request`, `auth.codes`, `auth.check`, `api.answer`, `sam.log`, `sam.answer` or
   * `sam.token`.
   */
  focus: string[];
  actor: CastId;
  time: string;
  entries: LoginEntry[];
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

export interface ScenarioMeta {
  id: string;
  title: string;
  summary: string;
  cast: CastMember[];
  /** Section labels from moduleNavigation.ts. */
  concepts: string[];
}

export const SCENARIO: ScenarioMeta = {
  id: 'the-login-that-fails-in-the-first-tab',
  title: 'The login that fails in the first tab',
  summary:
    'Sign-in fails, but only when two tabs are open. Follow the codes and verifiers, find the reason, choose a fix, and see what a teammate can do with a code from the error log.',
  cast: [
    { id: 'you', name: 'You', role: 'developer', copy: 'your browser, with two tabs of the app' },
    {
      id: 'auth',
      name: 'Authorization server',
      role: 'server',
      copy: 'its codes, each with a challenge, and its last check',
    },
    { id: 'api', name: 'Orders API', role: 'server', copy: 'its last answer' },
    { id: 'sam', name: 'Sam', role: 'teammate', copy: "the error log, and Sam's last answer" },
  ],
  concepts: ['PKCE Authorization Flow', 'OAuth 2.0 & OpenID Connect'],
};

// ---------------------------------------------------------------------------
// Snapshots. The request is written on each beat, so none is carried over.

type State = Omit<LoginSnapshot, 'request'>;

const withState = (state?: ValueId): Param[] => (state ? [{ name: 'state', value: state }] : []);

const SIGNED_OUT: TabState = { status: 'signed out', page: 'home', params: [] };
const SIGNING_IN: TabState = { ...SIGNED_OUT, status: 'signing in' };
const awayWith = (challenge: ValueId, state?: ValueId): TabState => ({
  status: 'at the sign-in page',
  page: 'authorize',
  params: [{ name: 'code_challenge', value: challenge }, ...withState(state)],
});
const backWith = (code: ValueId, state?: ValueId): TabState => ({
  status: 'back in the app',
  page: 'callback',
  params: [{ name: 'code', value: code }, ...withState(state)],
});
const signedIn = (value: ValueId, page: 'home' | 'orders' = 'home'): TabState => ({
  status: 'signed in',
  page,
  params: [],
  token: value,
});
const issued = (code: ValueId, challenge: ValueId, used = false): IssuedCode => ({
  code,
  challenge,
  used,
});

const authorize = (from: TabId, challenge: ValueId, state?: ValueId): CurrentRequest => ({
  from,
  to: 'auth',
  via: 'address-bar',
  line: 'GET /authorize',
  params: [{ name: 'code_challenge', value: challenge }, ...withState(state)],
  answer: 'the sign-in page',
});
const redirect = (to: TabId, code: ValueId, state?: ValueId): CurrentRequest => ({
  from: 'auth',
  to,
  via: 'address-bar',
  line: 'redirect to /callback',
  params: [{ name: 'code', value: code }, ...withState(state)],
});
const viaOf = (from: TabId | 'sam') => (from === 'sam' ? 'terminal' : 'page');
const token = (
  from: TabId | 'sam',
  code: ValueId,
  verifier: ValueId,
  answer?: CurrentRequest['answer']
): CurrentRequest => ({
  from,
  to: 'auth',
  via: viaOf(from),
  line: 'POST /token',
  params: [
    { name: 'code', value: code },
    { name: 'code_verifier', value: verifier },
  ],
  answer,
});
const orders = (from: TabId | 'sam', value: ValueId): CurrentRequest => ({
  from,
  to: 'api',
  via: viaOf(from),
  line: 'GET /orders',
  params: [{ name: 'Authorization: Bearer', value }],
  answer: '200, your orders',
});
const crashReport = (code: ValueId, state?: ValueId): CurrentRequest => ({
  from: 'tab1',
  to: 'sam',
  via: 'page',
  line: 'crash report',
  params: [{ name: 'code', value: code }, ...withState(state)],
});

const START: State = {
  tabs: { tab1: SIGNED_OUT, tab2: SIGNED_OUT },
  storage: [],
  codes: [],
  sam: {},
};

const FIRST_AWAY: State = {
  ...START,
  tabs: { tab1: awayWith('mainChallenge1'), tab2: SIGNED_OUT },
  storage: [{ key: 'verifier', verifier: 'mainVerifier1' }],
};
const BOTH_AWAY: State = {
  ...START,
  tabs: { tab1: awayWith('mainChallenge1'), tab2: awayWith('mainChallenge2') },
  storage: [{ key: 'verifier', verifier: 'mainVerifier2' }],
};
const FIRST_BACK: State = {
  ...BOTH_AWAY,
  tabs: { ...BOTH_AWAY.tabs, tab1: backWith('mainCode1') },
  codes: [issued('mainCode1', 'mainChallenge1')],
};
const FIRST_FAILED: State = {
  ...FIRST_BACK,
  tabs: { ...FIRST_BACK.tabs, tab1: { ...backWith('mainCode1'), status: 'sign-in failed' } },
};

const OWN_AWAY: State = {
  ...START,
  tabs: {
    tab1: awayWith('ownChallenge1', 'ownState1'),
    tab2: awayWith('ownChallenge2', 'ownState2'),
  },
  storage: [
    { key: 'ownState1', verifier: 'ownVerifier1' },
    { key: 'ownState2', verifier: 'ownVerifier2' },
  ],
};
const OWN_DONE: State = {
  ...START,
  tabs: { tab1: signedIn('ownToken1'), tab2: signedIn('ownToken2') },
  codes: [issued('ownCode1', 'ownChallenge1', true), issued('ownCode2', 'ownChallenge2', true)],
};
/** The login was never finished, so its verifier stays in the browser. */
const OWN_CRASHED: State = {
  ...OWN_DONE,
  tabs: {
    ...OWN_DONE.tabs,
    tab1: { ...backWith('crashCode', 'crashState'), status: 'stopped by an error' },
  },
  storage: [{ key: 'crashState', verifier: 'crashVerifier' }],
  codes: [...OWN_DONE.codes, issued('crashCode', 'crashChallenge')],
  api: { to: 'tab1', token: 'ownToken1' },
  sam: { log: backWith('crashCode', 'crashState').params },
};

const FIXED_START: State = { ...START, appVerifier: 'fixedVerifier' };
const FIXED_DONE: State = {
  ...FIXED_START,
  tabs: { tab1: signedIn('fixedToken1'), tab2: signedIn('fixedToken2') },
  codes: [
    issued('fixedCode1', 'fixedChallenge', true),
    issued('fixedCode2', 'fixedChallenge', true),
  ],
};
const FIXED_CRASHED: State = {
  ...FIXED_DONE,
  tabs: {
    ...FIXED_DONE.tabs,
    tab1: { ...backWith('fixedCrashCode'), status: 'stopped by an error' },
  },
  codes: [...FIXED_DONE.codes, issued('fixedCrashCode', 'fixedChallenge')],
  sam: { log: backWith('fixedCrashCode').params },
};
const SAM_HAS_TOKEN: State = {
  ...FIXED_CRASHED,
  codes: [...FIXED_DONE.codes, issued('fixedCrashCode', 'fixedChallenge', true)],
  sam: { ...FIXED_CRASHED.sam, answer: '200, access token', token: 'samToken' },
};

// ---------------------------------------------------------------------------
// Beats

const CHOICE: Choice = {
  question: 'How should the app keep the verifier?',
  options: [
    {
      id: 'per-login',
      label: "One verifier for each login, stored under that login's own id",
      path: 'per-login',
    },
    {
      id: 'fixed',
      label: 'One fixed verifier for all logins, built into the app',
      path: 'fixed',
    },
  ],
};

const MAIN: ScenarioBeat[] = [
  {
    id: 'bug-report',
    title: 'Sign-in sometimes fails',
    caption:
      'A bug report says that signing in to your shop app sometimes fails with the error `invalid_grant`. The app runs in the browser and has no secret of its own. It uses PKCE: a new secret, the verifier, for every login. You open the app in two tabs and try it with your own test account.',
    shot: 'overview',
    focus: ['tab1.status', 'tab2.status', 'storage'],
    actor: 'you',
    time: 'Mon 09:10',
    entries: [{ actor: 'you', action: 'Read the bug report and opened the app in two tabs' }],
    ...START,
  },
  {
    id: 'first-verifier',
    title: 'Tab 1 stores a verifier',
    caption:
      'In tab 1 you click "Sign in". The app creates a random verifier, `dBjf…`, and stores it in `localStorage` under the name `verifier`. It has to store it, because the tab is about to leave the app. From the verifier it calculates the challenge: the SHA-256 hash, written as base64url.',
    shot: 'browser',
    focus: ['tab1.status', 'storage'],
    actor: 'you',
    time: 'Mon 09:12',
    entries: [
      {
        actor: 'you',
        action: 'Clicked "Sign in" in tab 1',
        output: 'Stored in localStorage: verifier = dBjf…',
      },
    ],
    ...START,
    tabs: { tab1: SIGNING_IN, tab2: SIGNED_OUT },
    storage: [{ key: 'verifier', verifier: 'mainVerifier1' }],
  },
  {
    id: 'first-challenge',
    title: 'Tab 1 sends the challenge',
    caption:
      'Tab 1 goes to the authorization server. The address contains the challenge, `E9Me…`, but not the verifier. It does not matter if somebody sees the challenge, because it cannot be used without the verifier. The verifier stays in the browser.',
    shot: 'login',
    focus: ['request', 'tab1.address'],
    actor: 'you',
    time: 'Mon 09:12',
    entries: [
      {
        actor: 'you',
        command: 'Tab 1: GET /authorize code_challenge=E9Me… code_challenge_method=S256',
        output: 'The sign-in page',
      },
    ],
    ...FIRST_AWAY,
    request: authorize('tab1', 'mainChallenge1'),
  },
  {
    id: 'second-verifier',
    title: 'Tab 2 overwrites the verifier',
    caption:
      'Before you sign in, you click "Sign in" in tab 2 too. The app creates a new verifier, `4FSH…`, and stores it under the same name. Both tabs share `localStorage`, and there is only one place for a verifier. So `dBjf…` is gone. Nothing reports an error.',
    shot: 'browser',
    focus: ['tab2.status', 'storage'],
    actor: 'you',
    time: 'Mon 09:13',
    entries: [
      {
        actor: 'you',
        action: 'Clicked "Sign in" in tab 2',
        output: 'Stored in localStorage: verifier = 4FSH…',
      },
    ],
    ...FIRST_AWAY,
    tabs: { ...FIRST_AWAY.tabs, tab2: SIGNING_IN },
    storage: [{ key: 'verifier', verifier: 'mainVerifier2', overwrote: 'mainVerifier1' }],
  },
  {
    id: 'second-challenge',
    title: 'Tab 2 sends its own challenge',
    caption:
      'Tab 2 goes to the authorization server with its own challenge, `mreF…`. Now two logins are open at the same time, one in each tab. The browser has only one verifier, and it belongs to tab 2.',
    shot: 'login',
    focus: ['request', 'tab2.address', 'storage'],
    actor: 'you',
    time: 'Mon 09:13',
    entries: [
      {
        actor: 'you',
        command: 'Tab 2: GET /authorize code_challenge=mreF… code_challenge_method=S256',
        output: 'The sign-in page',
      },
    ],
    ...BOTH_AWAY,
    request: authorize('tab2', 'mainChallenge2'),
  },
  {
    id: 'first-code',
    title: 'Tab 1 gets a code',
    caption:
      'You go back to tab 1 and sign in. The server creates a code, `c6LX…`, and keeps the challenge of this login with it: `E9Me…`. Then it sends tab 1 back to the app, with the code in the address. The code is not a token yet. The app has to exchange it.',
    shot: 'login',
    focus: ['auth.codes', 'request', 'tab1.address'],
    actor: 'auth',
    time: 'Mon 09:14',
    entries: [
      { actor: 'you', action: 'Signed in in tab 1' },
      { actor: 'auth', command: 'Redirect tab 1 to /callback code=c6LX…' },
    ],
    ...FIRST_BACK,
    request: redirect('tab1', 'mainCode1'),
  },
  {
    id: 'wrong-verifier',
    title: 'Tab 1 sends the wrong verifier',
    caption:
      'The page in tab 1 wants to exchange its code for an access token. It reads the verifier from `localStorage` and finds `4FSH…`, the one from tab 2. So it sends the code of its own login together with the verifier of the other login.',
    shot: 'login',
    focus: ['request', 'storage'],
    actor: 'you',
    time: 'Mon 09:14',
    entries: [{ actor: 'you', command: 'Tab 1: POST /token code=c6LX… code_verifier=4FSH…' }],
    ...FIRST_BACK,
    request: token('tab1', 'mainCode1', 'mainVerifier2'),
  },
  {
    id: 'no-match',
    title: 'The server refuses the code',
    caption:
      'The server hashes `4FSH…` and gets `mreF…`. With this code it has stored `E9Me…`. The two are different, so it answers `400` with `invalid_grant`, and tab 1 gets no token. This error can have other causes too, such as an expired code. The error alone does not explain the bug.',
    shot: 'login',
    focus: ['auth.check', 'auth.codes', 'tab1.status'],
    actor: 'auth',
    time: 'Mon 09:14',
    entries: [{ actor: 'auth', action: 'Answered tab 1', output: '400 invalid_grant' }],
    ...FIRST_FAILED,
    request: token('tab1', 'mainCode1', 'mainVerifier2', '400 invalid_grant'),
  },
  {
    id: 'server-was-right',
    title: 'The server was right',
    caption:
      'PKCE did its job: the verifier did not belong to this code. The mistake is in the app, which has one place for the verifiers of all logins. If you finish the login in tab 2 now, it works, because its verifier is still there. So the bug appears only when two logins overlap.',
    shot: 'overview',
    focus: ['storage', 'auth.codes', 'tab1.status'],
    actor: 'you',
    time: 'Mon 09:20',
    entries: [{ actor: 'you', action: 'Found the reason: one place for all verifiers' }],
    ...FIRST_FAILED,
    choice: CHOICE,
  },
];

const PER_LOGIN: ScenarioBeat[] = [
  {
    id: 'own-verifiers',
    title: 'Each login has its own verifier',
    caption:
      'You change the app and try two tabs again. Each login now gets a random id, its `state`, and the app stores the verifier under this id. Tab 2 no longer overwrites anything: there are two entries. The id goes to the server in the address, and the server will send it back unchanged.',
    shot: 'browser',
    focus: ['storage', 'request'],
    actor: 'you',
    time: 'Mon 14:00',
    entries: [
      { actor: 'you', action: 'Changed the app, emptied localStorage and reloaded both tabs' },
      {
        actor: 'you',
        action: 'Clicked "Sign in" in tab 1',
        output: 'Stored in localStorage: B2Cx… = 42yZ…',
      },
      {
        actor: 'you',
        command:
          'Tab 1: GET /authorize code_challenge=ZUb8… code_challenge_method=S256 state=B2Cx…',
        output: 'The sign-in page',
      },
      {
        actor: 'you',
        action: 'Clicked "Sign in" in tab 2',
        output: 'Stored in localStorage: Lpt8… = Zjp3…',
      },
      {
        actor: 'you',
        command:
          'Tab 2: GET /authorize code_challenge=NW2z… code_challenge_method=S256 state=Lpt8…',
        output: 'The sign-in page',
      },
    ],
    ...OWN_AWAY,
    request: authorize('tab2', 'ownChallenge2', 'ownState2'),
  },
  {
    id: 'finds-its-verifier',
    title: 'Tab 1 finds its own verifier',
    caption:
      'You sign in in tab 1. The server sends the tab back to the app with a code and with the id `B2Cx…`. The app looks under this id in `localStorage` and finds `42yZ…`, the verifier that tab 1 created. The entry of tab 2 is not touched.',
    shot: 'browser',
    focus: ['tab1.address', 'storage', 'request'],
    actor: 'you',
    time: 'Mon 14:01',
    entries: [
      { actor: 'you', action: 'Signed in in tab 1' },
      { actor: 'auth', command: 'Redirect tab 1 to /callback code=S76k… state=B2Cx…' },
      {
        actor: 'you',
        action: 'The app in tab 1 looked up B2Cx… in localStorage',
        output: 'verifier 42yZ…',
      },
    ],
    ...OWN_AWAY,
    tabs: { ...OWN_AWAY.tabs, tab1: backWith('ownCode1', 'ownState1') },
    codes: [issued('ownCode1', 'ownChallenge1')],
    request: redirect('tab1', 'ownCode1', 'ownState1'),
  },
  {
    id: 'hashes-match',
    title: 'The hashes match',
    caption:
      'Tab 1 sends its code with `42yZ…`. The server hashes it and gets `ZUb8…`, the challenge that it stored with this code. So it answers with an access token. Then you sign in in tab 2, and it works in the same way. The app deletes each verifier when it uses it.',
    shot: 'login',
    focus: ['auth.check', 'tab1.token', 'tab2.token'],
    actor: 'auth',
    time: 'Mon 14:02',
    entries: [
      {
        actor: 'you',
        command: 'Tab 1: POST /token code=S76k… code_verifier=42yZ…',
        output: '200 access_token=pK8U…',
      },
      { actor: 'you', action: 'Signed in in tab 2' },
      { actor: 'auth', command: 'Redirect tab 2 to /callback code=AjX4… state=Lpt8…' },
      {
        actor: 'you',
        command: 'Tab 2: POST /token code=AjX4… code_verifier=Zjp3…',
        output: '200 access_token=Fz8R…',
      },
    ],
    ...OWN_DONE,
    request: token('tab1', 'ownCode1', 'ownVerifier1', { token: 'ownToken1' }),
  },
  {
    id: 'orders-arrive',
    title: 'The API sends your orders',
    caption:
      'Tab 1 asks the orders API for your orders and sends the access token with the request. The API checks the token and answers with the orders. It never sees the code, the verifier or the challenge. The bug is fixed: both logins have worked.',
    shot: 'api',
    focus: ['api.answer', 'request', 'tab1.address'],
    actor: 'api',
    time: 'Mon 14:03',
    entries: [
      {
        actor: 'you',
        command: 'Tab 1: GET /orders Authorization: Bearer pK8U…',
        output: '200, your orders',
      },
    ],
    ...OWN_DONE,
    tabs: { ...OWN_DONE.tabs, tab1: signedIn('ownToken1', 'orders') },
    api: { to: 'tab1', token: 'ownToken1' },
    request: orders('tab1', 'ownToken1'),
  },
  {
    id: 'code-in-the-log',
    title: 'A code ends up in the log',
    caption:
      "You reload tab 1 and sign in again, with a new verifier. This time a script error stops the page before it uses its code. The app reports the error to the team's error log, together with the address of the page. The code, `4MxV…`, is part of that address, and it is still unused.",
    shot: 'sam',
    focus: ['tab1.status', 'sam.log', 'auth.codes'],
    actor: 'you',
    time: 'Mon 14:06',
    entries: [
      { actor: 'you', action: 'Reloaded tab 1' },
      {
        actor: 'you',
        action: 'Clicked "Sign in" in tab 1',
        output: 'Stored in localStorage: Htn6… = xj2K…',
      },
      {
        actor: 'you',
        command:
          'Tab 1: GET /authorize code_challenge=6cPK… code_challenge_method=S256 state=Htn6…',
        output: 'The sign-in page',
      },
      { actor: 'you', action: 'Signed in in tab 1' },
      { actor: 'auth', command: 'Redirect tab 1 to /callback code=4MxV… state=Htn6…' },
      {
        actor: 'you',
        command: 'Tab 1: POST /crash-reports address: /callback code=4MxV… state=Htn6…',
      },
    ],
    ...OWN_CRASHED,
    request: crashReport('crashCode', 'crashState'),
  },
  {
    id: 'sam-is-refused',
    title: 'Sam cannot use the code',
    caption:
      'Your teammate Sam reads the error log. With your OK, Sam tries the code on your test account. Sam does not have its verifier, so Sam sends a made-up one, `xdR3…`. The hashes do not match, and the server answers `invalid_grant`. The right verifier is only in your browser.',
    shot: 'sam',
    focus: ['sam.answer', 'auth.check', 'storage'],
    actor: 'sam',
    time: 'Mon 14:08',
    entries: [
      {
        actor: 'sam',
        command: 'POST /token code=4MxV… code_verifier=xdR3…',
        output: '400 invalid_grant',
      },
    ],
    ...OWN_CRASHED,
    sam: { ...OWN_CRASHED.sam, answer: '400 invalid_grant' },
    request: token('sam', 'crashCode', 'samVerifier', '400 invalid_grant'),
    outcome:
      'Both tabs work, and the code from the error log was useless without its verifier. The cost is a little more work: the app also has to remove the verifiers of logins that nobody finishes.',
  },
];

const FIXED: ScenarioBeat[] = [
  {
    id: 'same-challenge',
    title: 'Both tabs send the same challenge',
    caption:
      "You change the app and try two tabs again. The verifier, `7YjG…`, is now part of the app's JavaScript and is the same for every login. The app stores nothing, so nothing can be overwritten. Both tabs send the same challenge, `n6Sv…`. This server does not notice that.",
    shot: 'browser',
    focus: ['app.verifier', 'tab1.address', 'tab2.address'],
    actor: 'you',
    time: 'Mon 14:00',
    entries: [
      { actor: 'you', action: 'Changed the app, emptied localStorage and reloaded both tabs' },
      { actor: 'you', action: 'Clicked "Sign in" in tab 1' },
      {
        actor: 'you',
        command: 'Tab 1: GET /authorize code_challenge=n6Sv… code_challenge_method=S256',
        output: 'The sign-in page',
      },
      { actor: 'you', action: 'Clicked "Sign in" in tab 2' },
      {
        actor: 'you',
        command: 'Tab 2: GET /authorize code_challenge=n6Sv… code_challenge_method=S256',
        output: 'The sign-in page',
      },
    ],
    ...FIXED_START,
    tabs: { tab1: awayWith('fixedChallenge'), tab2: awayWith('fixedChallenge') },
    request: authorize('tab2', 'fixedChallenge'),
  },
  {
    id: 'both-logins-work',
    title: 'Both logins work',
    caption:
      'You sign in in both tabs. Each tab sends its own code with the same verifier, `7YjG…`. The server hashes it and gets `n6Sv…` both times. That is the challenge stored with both codes, so each tab gets an access token. The bug seems to be fixed.',
    shot: 'login',
    focus: ['auth.codes', 'tab1.token', 'tab2.token'],
    actor: 'auth',
    time: 'Mon 14:02',
    entries: [
      { actor: 'you', action: 'Signed in in tab 1' },
      { actor: 'auth', command: 'Redirect tab 1 to /callback code=th3E…' },
      {
        actor: 'you',
        command: 'Tab 1: POST /token code=th3E… code_verifier=7YjG…',
        output: '200 access_token=7mkH…',
      },
      { actor: 'you', action: 'Signed in in tab 2' },
      { actor: 'auth', command: 'Redirect tab 2 to /callback code=rf9Y…' },
      {
        actor: 'you',
        command: 'Tab 2: POST /token code=rf9Y… code_verifier=7YjG…',
        output: '200 access_token=bYm7…',
      },
    ],
    ...FIXED_DONE,
    request: token('tab2', 'fixedCode2', 'fixedVerifier', { token: 'fixedToken2' }),
  },
  {
    id: 'same-crash',
    title: 'A code ends up in the log',
    caption:
      "You reload tab 1 and sign in again. This time a script error stops the page before it uses its code. The app reports the error to the team's error log, together with the address of the page. The code, `T4ns…`, is part of that address, and it is still unused.",
    shot: 'sam',
    focus: ['tab1.status', 'sam.log', 'auth.codes'],
    actor: 'you',
    time: 'Mon 14:06',
    entries: [
      { actor: 'you', action: 'Reloaded tab 1' },
      { actor: 'you', action: 'Clicked "Sign in" in tab 1' },
      {
        actor: 'you',
        command: 'Tab 1: GET /authorize code_challenge=n6Sv… code_challenge_method=S256',
        output: 'The sign-in page',
      },
      { actor: 'you', action: 'Signed in in tab 1' },
      { actor: 'auth', command: 'Redirect tab 1 to /callback code=T4ns…' },
      { actor: 'you', command: 'Tab 1: POST /crash-reports address: /callback code=T4ns…' },
    ],
    ...FIXED_CRASHED,
    request: crashReport('fixedCrashCode'),
  },
  {
    id: 'sam-gets-a-token',
    title: 'Sam gets an access token',
    caption:
      "Your teammate Sam reads the error log and, with your OK, tries the code on your test account. Every visitor gets the app's JavaScript, so Sam can read the verifier there. Sam sends `7YjG…` with the code. The hashes match, and the server answers with an access token.",
    shot: 'sam',
    focus: ['app.verifier', 'request', 'sam.token'],
    actor: 'sam',
    time: 'Mon 14:08',
    entries: [
      {
        actor: 'sam',
        command: 'POST /token code=T4ns… code_verifier=7YjG…',
        output: '200 access_token=Jf8K…',
      },
    ],
    ...SAM_HAS_TOKEN,
    request: token('sam', 'fixedCrashCode', 'fixedVerifier', { token: 'samToken' }),
  },
  {
    id: 'sam-sees-your-orders',
    title: 'Sam sees your orders',
    caption:
      'Sam sends this token to the orders API, and the API answers with your orders. It cannot tell that the token was given to Sam and not to your browser. For the server and the API everything was right: the code, the verifier and the token.',
    shot: 'api',
    focus: ['api.answer', 'sam.answer', 'request'],
    actor: 'api',
    time: 'Mon 14:09',
    entries: [
      {
        actor: 'sam',
        command: 'GET /orders Authorization: Bearer Jf8K…',
        output: '200, your orders',
      },
    ],
    ...SAM_HAS_TOKEN,
    api: { to: 'sam', token: 'samToken' },
    sam: { ...SAM_HAS_TOKEN.sam, answer: '200, your orders' },
    request: orders('sam', 'samToken'),
    outcome:
      'The bug is gone, but PKCE no longer protects a leaked code: everyone can read the fixed verifier in the app and use it to exchange that code. A verifier has to be new for every login.',
  },
];

export const SCENARIO_PATHS: ScenarioPath[] = [
  { id: 'main', beats: MAIN },
  { id: 'per-login', from: { beat: 'server-was-right', option: 'per-login' }, beats: PER_LOGIN },
  { id: 'fixed', from: { beat: 'server-was-right', option: 'fixed' }, beats: FIXED },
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

/** The transcript up to and including `route[index]`: one entry for each of a beat's entries. */
export const getTranscript = (route: ScenarioBeat[], index: number): TranscriptEntry[] =>
  route
    .slice(0, index + 1)
    .flatMap((b) => b.entries.map((entry) => ({ beat: b.id, time: b.time, ...entry })));

// ---------------------------------------------------------------------------
// Pure helpers shared by the view and the tests

/** The first four characters, as on the page. */
export const short = (id: ValueId): string => `${VALUES[id].full.slice(0, 4)}…`;

/** The challenge of a verifier. Looked up, not calculated: the test calculates it. */
export function challengeOf(verifier: ValueId): ValueId | undefined {
  const value: { kind: ValueKind; challenge?: string } = VALUES[verifier];
  return value.challenge as ValueId | undefined;
}

const paramOf = (params: Param[], name: Param['name']): ValueId | undefined =>
  params.find((p) => p.name === name)?.value;

/** The verifier that the app would send for this tab now. */
export function verifierFor(beat: LoginSnapshot, tab: TabId): ValueId | undefined {
  if (beat.appVerifier) return beat.appVerifier;
  const key = paramOf(beat.tabs[tab].params, 'state') ?? 'verifier';
  return beat.storage.find((s) => s.key === key)?.verifier;
}

/** The verifier that the app would send belongs to this tab's login. */
export function canFinish(beat: LoginSnapshot, tab: TabId): boolean {
  const { params } = beat.tabs[tab];
  const code = paramOf(params, 'code');
  const own =
    paramOf(params, 'code_challenge') ?? beat.codes.find((c) => c.code === code)?.challenge;
  const verifier = verifierFor(beat, tab);
  return !!own && !!verifier && challengeOf(verifier) === own;
}

export interface Check {
  verifier: ValueId;
  /** The hash of the verifier that was sent. */
  calculated: ValueId;
  /** The challenge stored with the code. */
  stored: ValueId;
  match: boolean;
}

/** The server's check. Nothing unless the drawn request is a token request with an answer. */
export function getCheck({ request, codes }: LoginSnapshot): Check | undefined {
  if (request?.line !== 'POST /token' || !request.answer) return undefined;
  const verifier = paramOf(request.params, 'code_verifier');
  const calculated = verifier && challengeOf(verifier);
  const stored = codes.find((c) => c.code === paramOf(request.params, 'code'))?.challenge;
  if (!verifier || !calculated || !stored) return undefined;
  return { verifier, calculated, stored, match: calculated === stored };
}

export const isFocused = (beat: ScenarioBeat, key: string): boolean => beat.focus.includes(key);
