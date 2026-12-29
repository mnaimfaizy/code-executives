/**
 * Where "The login that fails in the first tab" puts its boxes, and what each line in them says.
 * No box moves between beats, and a code or a stored verifier keeps its line. Pure: no React.
 */
import {
  VALUES,
  getCheck,
  short,
  type Param,
  type PlaceId,
  type ScenarioBeat,
  type ShotId,
  type TabId,
} from '../../../utils/theLoginThatFailsInTheFirstTabScenario';

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type Orientation = 'landscape' | 'portrait';

export type BoxId = TabId | 'storage' | 'app' | 'request' | 'auth' | 'api' | 'sam';

export const LINE_H = 16;
/** Inside a box, on every side. */
export const MARGIN = 6;
/** Advance of a 12-unit character in the code font, a little over Menlo's. */
export const CHAR_W = 7.23;

interface Layout {
  view: { width: number; height: number };
  boxes: Record<BoxId, Box>;
  /** Where the server's last check starts, counted in lines and units inside its box. */
  check: { line: number; dx: number };
}

const LAYOUTS: Record<Orientation, Layout> = {
  landscape: {
    view: { width: 590, height: 372 },
    boxes: {
      tab1: { x: 8, y: 8, w: 186, h: 108 },
      tab2: { x: 202, y: 8, w: 186, h: 108 },
      // One outline around both: see `outlines`.
      storage: { x: 396, y: 8, w: 186, h: 76 },
      app: { x: 396, y: 72, w: 186, h: 44 },
      request: { x: 8, y: 124, w: 574, h: 108 },
      auth: { x: 8, y: 240, w: 230, h: 124 },
      api: { x: 246, y: 240, w: 158, h: 124 },
      sam: { x: 412, y: 240, w: 170, h: 124 },
    },
    check: { line: 5, dx: 0 },
  },
  portrait: {
    view: { width: 410, height: 538 },
    boxes: {
      tab1: { x: 7, y: 7, w: 194, h: 108 },
      tab2: { x: 209, y: 7, w: 194, h: 108 },
      storage: { x: 7, y: 123, w: 194, h: 60 },
      app: { x: 209, y: 123, w: 194, h: 60 },
      request: { x: 7, y: 191, w: 396, h: 108 },
      auth: { x: 7, y: 307, w: 396, h: 92 },
      api: { x: 7, y: 407, w: 194, h: 124 },
      sam: { x: 209, y: 407, w: 194, h: 124 },
    },
    // Right of the codes.
    check: { line: 2, dx: 214 },
  },
};

export const viewOf = (o: Orientation) => LAYOUTS[o].view;
export const boxOf = (o: Orientation, id: BoxId): Box => LAYOUTS[o].boxes[id];

export interface Outline {
  id: string;
  box: Box;
  holds: BoxId[];
}

/** The boxes as drawn. On a desktop, localStorage and the app's JavaScript share one. */
export function outlines(o: Orientation): Outline[] {
  const { boxes } = LAYOUTS[o];
  const alone = (id: BoxId): Outline => ({ id, box: boxes[id], holds: [id] });
  const shared: Outline[] =
    o === 'portrait'
      ? [alone('storage'), alone('app')]
      : [{ id: 'storage', box: { ...boxes.storage, h: 108 }, holds: ['storage', 'app'] }];
  return [
    alone('tab1'),
    alone('tab2'),
    ...shared,
    alone('request'),
    alone('auth'),
    alone('api'),
    alone('sam'),
  ];
}

/** The boxes a shot keeps in frame. All always show, so a shot only sets the outline. */
const BROWSER: BoxId[] = ['tab1', 'tab2', 'storage', 'app'];
export const IN_SHOT: Record<ShotId, BoxId[]> = {
  overview: [],
  browser: BROWSER,
  login: [...BROWSER, 'request', 'auth'],
  api: ['request', 'api'],
  sam: [...BROWSER, 'request', 'auth', 'sam'],
};

// ---------------------------------------------------------------------------
// What the lines say

export type Tone = 'name' | 'quiet' | 'good' | 'bad';

export interface Line {
  text: string;
  /** Counted from 0 inside the box. */
  row: number;
  /** Units to the right of the box's margin. */
  dx?: number;
  tone?: Tone;
  /** The focus key that lights this line. */
  focus?: string;
}

const NAME: Record<PlaceId, string> = {
  tab1: 'Tab 1',
  tab2: 'Tab 2',
  auth: 'Authorization server',
  api: 'Orders API',
  sam: 'Sam',
};

const ADDRESS = {
  home: 'shop.example/',
  orders: 'shop.example/orders',
  callback: 'shop.example/callback',
  authorize: 'auth.example/authorize',
} as const;

const VIA = {
  'address-bar': 'through the address bar',
  page: 'sent by the page',
  terminal: "sent from Sam's terminal",
} as const;

/** A box's name, with its part in the current request. */
function heading({ request }: ScenarioBeat, place: PlaceId): Line {
  const part = request?.from === place ? ' sends' : request?.to === place ? ' receives' : '';
  return { text: NAME[place] + part, row: 0, tone: 'name' };
}

const kindAndValue = ({ value }: Param) => `${VALUES[value].kind} ${short(value)}`;

function tabLines(beat: ScenarioBeat, tab: TabId): Line[] {
  const { status, page, params, token } = beat.tabs[tab];
  const tone: Tone | undefined =
    status === 'signed in'
      ? 'good'
      : status === 'sign-in failed' || status === 'stopped by an error'
        ? 'bad'
        : undefined;
  return [
    heading(beat, tab),
    { text: status, row: 1, tone, focus: `${tab}.status` },
    { text: ADDRESS[page], row: 2, focus: `${tab}.address` },
    ...params.map((p, i) => ({ text: kindAndValue(p), row: 3 + i, focus: `${tab}.address` })),
    {
      text: `token: ${token ? short(token) : 'none'}`,
      row: 5,
      tone: token ? undefined : 'quiet',
      focus: `${tab}.token`,
    },
  ];
}

function storageLines({ storage }: ScenarioBeat): Line[] {
  const lines: Line[] = [{ text: 'localStorage, both tabs', row: 0, tone: 'name' }];
  if (!storage.length) lines.push({ text: 'empty', row: 1, tone: 'quiet', focus: 'storage' });
  storage.forEach(({ key, verifier, overwrote }, i) => {
    const text =
      key === 'verifier'
        ? `verifier: ${short(verifier)}`
        : `${short(key)}: verifier ${short(verifier)}`;
    lines.push({ text, row: 1 + i, focus: 'storage' });
    if (overwrote)
      lines.push({
        text: `was ${short(overwrote)}, overwritten`,
        row: 2 + i,
        tone: 'bad',
        focus: 'storage',
      });
  });
  return lines;
}

const appLines = ({ appVerifier }: ScenarioBeat): Line[] => [
  { text: "App's JavaScript", row: 0, tone: 'name' },
  {
    text: appVerifier ? `verifier: ${short(appVerifier)}` : 'no verifier',
    row: 1,
    tone: appVerifier ? undefined : 'quiet',
    focus: 'app.verifier',
  },
];

function requestLines({ request }: ScenarioBeat): Line[] {
  if (!request) return [{ text: 'No request', row: 0, tone: 'quiet' }];
  const { from, to, via, line, params, answer } = request;
  const values = params.map(({ name, value }) =>
    name === 'Authorization: Bearer' ? `${name} ${short(value)}` : `${name}=${short(value)}`
  );
  if (line === 'GET /authorize') values.splice(1, 0, 'code_challenge_method=S256');
  if (line === 'crash report') values.unshift('address: /callback');
  // The challenge and its method fill a line on a phone, so a state goes below them.
  const perLine = line === 'GET /authorize' ? 2 : 3;
  const rows = [values.slice(0, perLine), values.slice(perLine)].filter((r) => r.length);
  const said = typeof answer === 'object' ? `200 access_token=${short(answer.token)}` : answer;
  const lines: Line[] = [
    { text: `${NAME[from]} → ${NAME[to]}`, row: 0, tone: 'name' },
    { text: VIA[via], row: 1 },
    { text: line, row: 2 },
    ...rows.map((r, i): Line => ({ text: r.join('  '), row: 3 + i })),
  ];
  if (said)
    lines.push({
      text: `answer: ${said}`,
      row: 5,
      tone: answer === '400 invalid_grant' ? 'bad' : 'good',
    });
  else if (line === 'POST /token')
    lines.push({ text: 'answer: no answer yet', row: 5, tone: 'quiet' });
  return lines.map((l) => ({ ...l, focus: 'request' }));
}

function authLines(o: Orientation, beat: ScenarioBeat): Line[] {
  const lines = [heading(beat, 'auth')];
  if (beat.codes.length)
    lines.push({ text: 'code   challenge', row: 1, tone: 'quiet', focus: 'auth.codes' });
  else lines.push({ text: 'no codes', row: 1, tone: 'quiet', focus: 'auth.codes' });
  beat.codes.forEach(({ code, challenge, used }, i) =>
    lines.push({
      text: `${short(code)}  ${short(challenge)}  ${used ? 'used' : 'not used'}`,
      row: 2 + i,
      focus: 'auth.codes',
    })
  );
  const check = getCheck(beat);
  if (check) {
    const { line, dx } = LAYOUTS[o].check;
    lines.push(
      {
        text: `hash of ${short(check.verifier)} is ${short(check.calculated)}`,
        row: line,
        dx,
        focus: 'auth.check',
      },
      {
        text: `stored ${short(check.stored)}: ${check.match ? 'match' : 'no match'}`,
        row: line + 1,
        dx,
        tone: check.match ? 'good' : 'bad',
        focus: 'auth.check',
      }
    );
  }
  return lines;
}

function apiLines(beat: ScenarioBeat): Line[] {
  const { api } = beat;
  const said = api
    ? ['last answer:', '200, your orders', `to ${NAME[api.to]}`, `token ${short(api.token)}`]
    : ['last answer:', 'none yet'];
  return [
    heading(beat, 'api'),
    ...said.map((text, i): Line => ({
      text,
      row: 1 + i,
      tone: api ? undefined : 'quiet',
      focus: 'api.answer',
    })),
  ];
}

const SAM_ANSWER = {
  '400 invalid_grant': 'invalid_grant',
  '200, access token': 'access token',
  '200, your orders': 'your orders',
} as const;

function samLines(beat: ScenarioBeat): Line[] {
  const { log, answer, token } = beat.sam;
  const entry = log ? ['/callback', ...log.map(kindAndValue)] : ['no crash yet'];
  return [
    heading(beat, 'sam'),
    { text: 'error log:', row: 1, tone: 'quiet', focus: 'sam.log' },
    ...entry.map((text, i): Line => ({
      text,
      row: 2 + i,
      tone: log ? undefined : 'quiet',
      focus: 'sam.log',
    })),
    {
      text: `answer: ${answer ? SAM_ANSWER[answer] : 'none yet'}`,
      row: 5,
      tone: answer ? (answer === '400 invalid_grant' ? 'bad' : 'good') : 'quiet',
      focus: 'sam.answer',
    },
    {
      text: `token: ${token ? short(token) : 'none'}`,
      row: 6,
      tone: token ? undefined : 'quiet',
      focus: 'sam.token',
    },
  ];
}

export function linesOf(o: Orientation, beat: ScenarioBeat, id: BoxId): Line[] {
  switch (id) {
    case 'tab1':
    case 'tab2':
      return tabLines(beat, id);
    case 'storage':
      return storageLines(beat);
    case 'app':
      return appLines(beat);
    case 'request':
      return requestLines(beat);
    case 'auth':
      return authLines(o, beat);
    case 'api':
      return apiLines(beat);
    case 'sam':
      return samLines(beat);
  }
}

/** Where a line's text starts, and its baseline. */
export const lineAt = (box: Box, line: Line) => ({
  x: box.x + MARGIN + (line.dx ?? 0),
  y: box.y + MARGIN + line.row * LINE_H + 12,
});

export const textWidth = (text: string) => text.length * CHAR_W;
