/**
 * Why Cancel comes too late: a scenario with one choice point, rendered in 2D only.
 * Spec: docs/stories/javascript/frozen-page.md · ADR: docs/adr/0003-scenarios-with-choice-points.md
 *
 * Every beat is a full snapshot of one browser tab, yours or Alex's, taken after the beat's event
 * has had its effect: the page as it is on the screen, the call stack, the two queues, the timers,
 * and what has run since the last click on Search. The two tabs never affect each other, so only
 * one is drawn at a time. All times come from one run on one fast computer.
 */
import type { QueueEntry, Snapshot, StackFrame } from '../../../shared/snapshot';
import type { RunningEntry } from '../../../shared/components/viz/eventloop/types';

export type ShotId =
  'overview' | 'page' | 'page-stack' | 'page-timers' | 'stack-tasks' | 'queues' | 'timers-tasks';

export type CastId = 'you' | 'alex';

export interface CastMember {
  id: CastId;
  name: string;
  role: 'developer' | 'reviewer';
  /** What the member's region is: their copy of the system. */
  copy: string;
}

export type CodeVersion = 'loop' | 'split' | 'await-null' | 'set-timeout';

/** The small picture of one browser tab. It shows what is on the screen, not what code has set. */
export interface PagePicture {
  /** Whose browser this is: the name tag. */
  owner: CastId;
  /** How many products are loaded. */
  products: 200 | 10000;
  /** The status text on the screen. */
  message: string;
  /** A status text the code has set and the browser has not drawn yet. */
  unpainted?: string;
  /** Rows on the screen. */
  results: 0 | 20;
}

/** What has run since the last click on Search, in order. */
export interface RanItem {
  id: 'search' | 'cancel' | 'stop';
  label: string;
}

export interface ChoiceOption {
  id: string;
  label: string;
  /** Id of the path this option leads to. */
  path: string;
}

export interface ScenarioBeat extends Snapshot {
  id: string;
  title: string;
  /** `code` in backticks is drawn as code. */
  caption: string;
  shot: ShotId;
  /** Ids of frames and entries, `cancelled`, `ran`, `code`, `code.pause` and `page.*`. */
  focus: string[];
  actor: CastId;
  /** Day and clock time in the story, `Mon 14:05:01`. */
  time: string;
  /** What the actor typed, one command per line. */
  command?: string;
  output?: string;
  /** What the actor did when there is no command. */
  action?: string;
  choice?: { question: string; options: ChoiceOption[] };
  outcome?: string;
  /** On the ending where Cancel does not work: the words above its outcome. */
  outcomeWrong?: string;
  /** Always empty: the heap is not part of this scenario. */
  objects: [];
  microtasks: QueueEntry[];
  tasks: QueueEntry[];
  timers: QueueEntry[];
  waiting?: undefined;
  page: PagePicture;
  /** The value of the variable on line 1. No frame holds it once the script has ended. */
  cancelled: boolean;
  ran: RanItem[];
  /** `line` is the one that runs, 1-based. Absent when no code runs. */
  code: { version: CodeVersion; line?: number };
}

export interface ScenarioPath {
  id: string;
  /** The choice beat and option that lead here; absent for `main`. */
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
  id: 'frozen-page',
  title: 'Why Cancel comes too late',
  summary:
    "Your product search works with 200 products. With 10,000, the reviewer's click on Cancel comes too late. Find out where the click waits, and choose how to let it through.",
  cast: [
    { id: 'you', name: 'You', role: 'developer', copy: 'your browser tab' },
    { id: 'alex', name: 'Alex', role: 'reviewer', copy: "Alex's browser tab" },
  ],
  concepts: ['Event Loop & Coordination', 'Task Queues & Priority', 'Web APIs & Platform'],
};

// ---------------------------------------------------------------------------
// The code

const LOOP_CODE = `let cancelled = false;
function search() {
  cancelled = false;
  message.textContent = 'Searching…';
  const query = field.value;
  const scored = [];
  for (const product of products) {
    if (cancelled) return;
    scored.push(scoreProduct(product, query));
  }
  showBest(scored);
}
function cancel() {
  cancelled = true;
  message.textContent = 'Cancelled';
}
searchButton.addEventListener('click', search);
cancelButton.addEventListener('click', cancel);`;

/** The line that stands between two pieces, in the three versions that have pieces. */
export const PAUSE_LINE = 10;

/** The versions that have pieces come from one template, so only the pause can differ. */
const inPieces = (pause: string) => `let cancelled = false;
async function search() {
  cancelled = false;
  message.textContent = 'Searching…';
  const query = field.value;
  const scored = [];
  for (let i = 0; i < products.length; i += 100) {
    for (const product of products.slice(i, i + 100))
      scored.push(scoreProduct(product, query));
    ${pause}
    if (cancelled) return;
  }
  showBest(scored);
}
function cancel() {
  cancelled = true;
  message.textContent = 'Cancelled';
}
searchButton.addEventListener('click', search);
cancelButton.addEventListener('click', cancel);`;

const CODE: Record<CodeVersion, string> = {
  loop: LOOP_CODE,
  split: inPieces('// a pause goes here'),
  'await-null': inPieces('await null;'),
  'set-timeout': inPieces('await new Promise((resolve) => setTimeout(resolve, 0));'),
};

export const codeFor = (version: CodeVersion): string => CODE[version];

/** What the two functions do that the listing calls and does not show. */
export const CODE_NOTE =
  '`scoreProduct` compares every word of the search with every word of the product. `showBest` sorts the products and shows the best 20.';

// ---------------------------------------------------------------------------
// What the beats are made of

/** `search()` and the call it is in, with the products it has scored so far. */
const searching = (scored: string): StackFrame[] => [
  {
    id: 'search',
    name: 'search()',
    slots: [
      { name: 'query', value: "'wirless…'" },
      { name: 'scored', value: `${scored} products` },
    ],
  },
  { id: 'scoreProduct', name: 'scoreProduct()', slots: [] },
];
const cancelFrame: StackFrame = { id: 'cancel', name: 'cancel()', slots: [] };

/** The browser's task that delivers the click. It is not the callback, so it has an id of its own. */
const cancelClick: QueueEntry = {
  id: 'cancel-click',
  label: 'deliver the click',
  source: 'user interaction',
};
/** The rest of `search`, after an `await`: the same id as its frame. */
const searchRest: QueueEntry = { id: 'search', label: 'search', source: 'await' };
const resolveTimer: QueueEntry = { id: 'resolve', label: 'resolve', source: 'timeout', delay: 0 };

const ranSearch = (label = 'search()'): RanItem => ({ id: 'search', label });
const ranCancel: RanItem = { id: 'cancel', label: 'cancel()' };
const ranStop: RanItem = { id: 'stop', label: 'search() stops' };

const smallList: PagePicture = {
  owner: 'you',
  products: 200,
  message: 'Best 20 of 200',
  results: 20,
};
const ready = (owner: CastId): PagePicture => ({
  owner,
  products: 10000,
  message: 'Ready',
  results: 0,
});
/** The code has set the text, and the task it did that in still holds the page. */
const readyBehind: PagePicture = { ...ready('alex'), unpainted: 'Searching…' };
const searchingShown: PagePicture = { ...ready('alex'), message: 'Searching…' };
const tooLatePage = (owner: CastId): PagePicture => ({
  ...ready(owner),
  message: 'Cancelled',
  results: 20,
});

/** An event loop with nothing in any region. */
const quiet = () => ({
  frames: [] as StackFrame[],
  objects: [] as [],
  microtasks: [] as QueueEntry[],
  tasks: [] as QueueEntry[],
  timers: [] as QueueEntry[],
});

// ---------------------------------------------------------------------------
// The paths

const mainBeats: ScenarioBeat[] = [
  {
    ...quiet(),
    id: 'small-list',
    title: 'A search of 200 products',
    caption:
      'You built a product search that forgives typing mistakes. It compares your words with every word of every product and shows the best 20. Your test list has 200 products, and the results are there at once. There is a Cancel button too, but the search ends before you could click it.',
    shot: 'page',
    focus: ['page.results'],
    actor: 'you',
    time: 'Mon 10:02:00',
    action: 'Clicked Search with 200 products loaded',
    page: smallList,
    cancelled: false,
    ran: [ranSearch()],
    code: { version: 'loop' },
  },
  {
    ...quiet(),
    id: 'open-pr',
    title: 'You open a pull request',
    caption:
      'You open a pull request and ask Alex to review it. The loop checks `cancelled` before every product, so Cancel looks finished. But you have only seen this code with 200 products, and it has never had to stop. Nothing on your screen hints at a problem.',
    shot: 'page',
    focus: ['code'],
    actor: 'you',
    time: 'Mon 10:20:00',
    command: 'gh pr create --fill',
    output: 'https://github.com/acme/shop/pull/12',
    page: smallList,
    cancelled: false,
    ran: [ranSearch()],
    code: { version: 'loop' },
  },
  {
    ...quiet(),
    id: 'one-long-task',
    title: 'One long task starts',
    caption:
      "This is Alex's browser, with 10,000 products. The click on Search runs `search()`, which will score every product in one task. The code has already set the text to Searching…, but the page still says Ready. The browser cannot draw the change while this task runs.",
    shot: 'page-stack',
    focus: ['search', 'scoreProduct', 'page.unpainted'],
    actor: 'alex',
    time: 'Mon 14:05:00',
    action: 'Loaded 10,000 products and clicked Search',
    page: readyBehind,
    frames: searching('0'),
    cancelled: false,
    ran: [],
    code: { version: 'loop', line: 9 },
  },
  {
    ...quiet(),
    id: 'cancel-waits',
    title: 'Cancel waits in the task queue',
    caption:
      'Alex clicks Cancel. The browser queues a task that will deliver the click, but a task cannot interrupt another one. The loop keeps checking `cancelled`, and it stays false: the only code that can change it is waiting for this loop to end. The page still says Ready.',
    shot: 'stack-tasks',
    focus: ['cancel-click', 'search', 'cancelled'],
    actor: 'alex',
    time: 'Mon 14:05:01',
    action: 'Clicked Cancel while the search was running',
    page: readyBehind,
    frames: searching('4,100'),
    tasks: [cancelClick],
    cancelled: false,
    ran: [],
    code: { version: 'loop', line: 9 },
  },
  {
    ...quiet(),
    id: 'too-late',
    title: 'Cancel runs after the search has ended',
    caption:
      'The search ends after 1.4 seconds in this run. Only now can the event loop take the waiting task, so `cancel()` runs. It sets `cancelled` to true, but no loop is left to check it. The page updates at last and shows 20 results and Cancelled together.',
    shot: 'overview',
    focus: ['page.message', 'page.results', 'ran', 'cancelled'],
    actor: 'alex',
    time: 'Mon 14:05:02',
    action: 'Watched the page update',
    page: tooLatePage('alex'),
    cancelled: true,
    ran: [ranSearch(), ranCancel],
    code: { version: 'loop' },
  },
  {
    ...quiet(),
    id: 'same-on-your-side',
    title: 'You see it too, with the full list',
    caption:
      'Alex reports that Cancel does nothing and that Searching… never appears. You load 10,000 products and see the same. The click was not lost and the button is not broken. The code was the same in the morning too: 200 products were simply done before anyone could notice.',
    shot: 'overview',
    focus: ['page.message', 'page.results', 'ran'],
    actor: 'you',
    time: 'Mon 14:30:00',
    action: "Read Alex's review, then repeated the test with 10,000 products",
    output: 'Alex: Cancel does nothing, and I never saw "Searching…".',
    page: tooLatePage('you'),
    cancelled: true,
    ran: [ranSearch(), ranCancel],
    code: { version: 'loop' },
  },
  {
    ...quiet(),
    id: 'split-the-work',
    title: 'You split the work into pieces',
    caption:
      'You cut the loop into 100 pieces of 100 products. One piece takes about 14 milliseconds here. After each piece the code should pause, so that a click can run, and then check `cancelled`. Two kinds of pause look equally short. What goes between the pieces?',
    shot: 'overview',
    focus: ['code.pause'],
    actor: 'you',
    time: 'Mon 14:45:00',
    action: 'Split the loop into pieces of 100 products',
    page: ready('you'),
    cancelled: false,
    ran: [],
    code: { version: 'split' },
    choice: {
      question: 'What goes between the pieces?',
      options: [
        {
          id: 'await-null',
          label: '`await null`: pause without waiting for anything',
          path: 'await-null',
        },
        {
          id: 'set-timeout',
          label: '`setTimeout`: wait for a 0 ms timer',
          path: 'set-timeout',
        },
      ],
    },
  },
];

const awaitNullBeats: ScenarioBeat[] = [
  {
    ...quiet(),
    id: 'null-pushed',
    title: 'You add await null',
    caption:
      'After each piece you write `await null`. There is nothing to wait for, so the pause should cost almost no time, and `search` lets go of the stack 100 times. You try it with your 200 products. It works as before, so you push it and ask Alex to look again.',
    shot: 'page',
    focus: ['code.pause'],
    actor: 'you',
    time: 'Mon 15:00:00',
    command: 'git commit -am "Pause with await null"\ngit push',
    page: smallList,
    cancelled: false,
    ran: [ranSearch()],
    code: { version: 'await-null' },
  },
  {
    ...quiet(),
    id: 'null-search',
    title: 'Alex searches again',
    caption:
      'Alex loads the new version with 10,000 products and clicks Search. The first piece of 100 products runs. The code has set the text to Searching…, and the page still says Ready. That is no surprise yet, because the first piece has not ended.',
    shot: 'page-stack',
    focus: ['search', 'scoreProduct', 'page.unpainted'],
    actor: 'alex',
    time: 'Mon 15:20:00',
    action: 'Loaded 10,000 products and clicked Search',
    page: readyBehind,
    frames: searching('0'),
    cancelled: false,
    ran: [],
    code: { version: 'await-null', line: 9 },
  },
  {
    ...quiet(),
    id: 'null-cancel-waits',
    title: 'Cancel waits for this piece',
    caption:
      'Piece 41 is running when Alex clicks Cancel. The click waits in the task queue, which is normal: no pause can interrupt a piece. But 40 pauses are already over, and the page still says Ready. In all that time the browser never got to draw.',
    shot: 'stack-tasks',
    focus: ['cancel-click', 'search', 'page.message'],
    actor: 'alex',
    time: 'Mon 15:20:01',
    action: 'Clicked Cancel while piece 41 was running',
    page: readyBehind,
    frames: searching('4,060'),
    tasks: [cancelClick],
    cancelled: false,
    ran: [ranSearch('pieces 1 to 40')],
    code: { version: 'await-null', line: 9 },
  },
  {
    ...quiet(),
    id: 'null-next-piece-first',
    title: 'The next piece is always first',
    caption:
      'Piece 41 ends and the stack is empty, but the click does not run. `await null` has put the rest of `search` in the microtask queue. The event loop empties that queue before it takes a task. So piece 42 goes first, and so does every piece after it.',
    shot: 'queues',
    focus: ['search', 'cancel-click'],
    actor: 'alex',
    time: 'Mon 15:20:01',
    action: 'Waited for Cancel to work',
    page: readyBehind,
    microtasks: [searchRest],
    tasks: [cancelClick],
    cancelled: false,
    ran: [ranSearch('pieces 1 to 41')],
    code: { version: 'await-null' },
  },
  {
    ...quiet(),
    id: 'null-too-late',
    title: 'Cancel is too late again',
    caption:
      'All 100 pieces have run, still in 1.4 seconds, and only then `cancel()`. Alex sees the 20 results and the word Cancelled, just as before. For the event loop nothing has changed: one task and the microtasks after it held the page the whole time.',
    shot: 'overview',
    focus: ['page.message', 'page.results', 'ran', 'cancelled'],
    actor: 'alex',
    time: 'Mon 15:20:02',
    action: 'Watched the page update',
    page: tooLatePage('alex'),
    cancelled: true,
    ran: [ranSearch('pieces 1 to 100'), ranCancel],
    code: { version: 'await-null' },
    outcome:
      '`await null` split the code, but it gave nothing else a turn: every piece ran as a microtask, before the click and before the page could update. It cost nothing in speed, and Cancel still came too late.',
    outcomeWrong: 'Cancel is still too late',
  },
];

const setTimeoutBeats: ScenarioBeat[] = [
  {
    ...quiet(),
    id: 'timer-pushed',
    title: 'You add a timer between the pieces',
    caption:
      'After each piece you wait for a promise that a 0 ms timer resolves. It looks clumsy, and 100 timers may cost some time. You try it with your 200 products. It works as before, so you push it and ask Alex to look again.',
    shot: 'page',
    focus: ['code.pause'],
    actor: 'you',
    time: 'Mon 15:00:00',
    command: 'git commit -am "Pause with setTimeout"\ngit push',
    page: smallList,
    cancelled: false,
    ran: [ranSearch()],
    code: { version: 'set-timeout' },
  },
  {
    ...quiet(),
    id: 'timer-search',
    title: 'A timer leaves a gap',
    caption:
      'Alex clicks Search and the first piece ends. The rest of `search` is in no queue. It waits for a promise, and the timer holds `resolve`, the function that settles it. No code is running, so the browser may draw the page. In this run it does: Searching… appears.',
    shot: 'page-timers',
    focus: ['resolve', 'page.message'],
    actor: 'alex',
    time: 'Mon 15:20:00',
    action: 'Loaded 10,000 products and clicked Search',
    page: searchingShown,
    timers: [resolveTimer],
    cancelled: false,
    ran: [ranSearch('piece 1')],
    code: { version: 'set-timeout' },
  },
  {
    ...quiet(),
    id: 'timer-cancel-queued',
    title: 'Cancel waits, but only for one piece',
    caption:
      'Alex clicks Cancel while piece 32 is running. The click waits in the task queue, as it did before. Splitting the work does not let a click interrupt a piece. It only makes the wait short: a piece takes about 14 milliseconds here.',
    shot: 'stack-tasks',
    focus: ['cancel-click', 'search'],
    actor: 'alex',
    time: 'Mon 15:20:01',
    action: 'Clicked Cancel while piece 32 was running',
    page: searchingShown,
    frames: searching('3,170'),
    tasks: [cancelClick],
    cancelled: false,
    ran: [ranSearch('pieces 1 to 31')],
    code: { version: 'set-timeout', line: 9 },
  },
  {
    ...quiet(),
    id: 'timer-click-runs',
    title: 'The click can run between two pieces',
    caption:
      'Piece 32 ends. The microtask queue is empty, because `search` waits for a timer. So the event loop can take a task, and in this run it takes the click: `cancel()` sets `cancelled` to true. If the timer were ready too, the browser could choose either one first.',
    shot: 'timers-tasks',
    focus: ['cancel', 'resolve', 'cancelled'],
    actor: 'alex',
    time: 'Mon 15:20:01',
    action: 'Waited for Cancel to work',
    page: { ...searchingShown, unpainted: 'Cancelled' },
    frames: [cancelFrame],
    timers: [resolveTimer],
    cancelled: true,
    ran: [ranSearch('pieces 1 to 32')],
    code: { version: 'set-timeout', line: 17 },
  },
  {
    ...quiet(),
    id: 'timer-stops',
    title: 'The next piece sees it and stops',
    caption:
      'The timer ends and `resolve` lets `search` continue. The next line checks `cancelled`, finds true and returns. In this run 3,200 of the 10,000 products were scored. No results appear, and the page says Cancelled. Alex approves the pull request.',
    shot: 'overview',
    focus: ['page.message', 'page.results', 'ran', 'cancelled'],
    actor: 'alex',
    time: 'Mon 15:20:01',
    action: 'Watched the search stop',
    page: { ...ready('alex'), message: 'Cancelled' },
    cancelled: true,
    ran: [ranSearch('pieces 1 to 32'), ranCancel, ranStop],
    code: { version: 'set-timeout' },
    outcome:
      "Cancel works, but with the timers a full search takes about 1.9 seconds instead of 1.4 in this browser; with `scheduler.yield()` it stayed at about 1.4, but Safari does not have it. A Web Worker is another way out, because it would score the products away from the page's own thread.",
  },
];

export const SCENARIO_PATHS: ScenarioPath[] = [
  { id: 'main', beats: mainBeats },
  {
    id: 'await-null',
    from: { beat: 'split-the-work', option: 'await-null' },
    beats: awaitNullBeats,
  },
  {
    id: 'set-timeout',
    from: { beat: 'split-the-work', option: 'set-timeout' },
    beats: setTimeoutBeats,
  },
];

// ---------------------------------------------------------------------------
// Helpers

export const getPath = (id: string) => SCENARIO_PATHS.find((p) => p.id === id);

/** The beats for the options picked so far, up to the next open choice or an ending. */
export function routeFor(picks: string[]): ScenarioBeat[] {
  const route = [...SCENARIO_PATHS[0].beats];
  for (const pick of picks) {
    const option = route[route.length - 1].choice?.options.find((o) => o.id === pick);
    const path = option && getPath(option.path);
    if (!path) break;
    route.push(...path.beats);
  }
  return route;
}

/** `Mon 14:05:01` → seconds since midnight, for ordering. The whole scenario is one day. */
export function timeToSeconds(time: string): number {
  const [h, m, s] = time.split(' ')[1].split(':').map(Number);
  return h * 3600 + m * 60 + s;
}

export interface TranscriptEntry {
  beat: string;
  actor: CastId;
  time: string;
  command?: string;
  action?: string;
  output?: string;
}

/** The transcript up to and including `route[index]`, one entry per command. */
export const getTranscript = (
  route: ScenarioBeat[],
  index: number = route.length - 1
): TranscriptEntry[] =>
  route
    .slice(0, index + 1)
    .flatMap<TranscriptEntry>(({ id, actor, time, command, action, output }) => {
      const entry = { beat: id, actor, time };
      if (!command) return [{ ...entry, action, output }];
      const commands = command.split('\n');
      return commands.map((line, i) => ({
        ...entry,
        command: line,
        output: i === commands.length - 1 ? output : undefined,
      }));
    });

/** Id of the frame that runs. */
export const running = (beat: ScenarioBeat): string | undefined =>
  beat.frames[beat.frames.length - 1]?.id;

/** Ids in both queues, in the order the loop empties them. */
export const queued = (beat: ScenarioBeat): string[] =>
  [...beat.microtasks, ...beat.tasks].map((e) => e.id);

/**
 * What the standard fixes as next: the top frame, else the first microtask, else the only task.
 * With several tasks the browser chooses, so there is no answer.
 */
export const nextToRun = (beat: ScenarioBeat): string | undefined =>
  running(beat) ??
  beat.microtasks[0]?.id ??
  (beat.tasks.length === 1 ? beat.tasks[0].id : undefined);

const searchClick: QueueEntry = { ...cancelClick, id: 'search-click' };

/** The entry whose work is on the stack, which the view names on the frame's tag. */
export function runningEntry(beat: ScenarioBeat): RunningEntry | undefined {
  const bottom = beat.frames[0]?.id;
  if (bottom === 'cancel') return { entry: cancelClick, from: 'tasks', frameId: 'cancel' };
  if (bottom !== 'search') return undefined;
  // The click runs the first piece; every later one resumes through the microtask queue.
  return beat.ran.length === 0
    ? { entry: searchClick, from: 'tasks', frameId: 'search' }
    : { entry: searchRest, from: 'microtasks', frameId: 'search' };
}

/** Whether `a` ran before `b`; false when either has not run. */
export function ranBefore(beat: ScenarioBeat, a: RanItem['id'], b: RanItem['id']): boolean {
  const [i, j] = [a, b].map((id) => beat.ran.findIndex((r) => r.id === id));
  return i >= 0 && j >= 0 && i < j;
}

/** True when the code has set a text that the browser has not drawn. */
export const screenIsBehind = (beat: ScenarioBeat): boolean => beat.page.unpainted !== undefined;

export const isFocused = (beat: ScenarioBeat, key: string): boolean => beat.focus.includes(key);

/** Every key a beat may put in `focus`. */
export const focusKeys = (beat: ScenarioBeat): string[] => [
  ...[...beat.frames, ...beat.microtasks, ...beat.tasks, ...beat.timers].map((e) => e.id),
  'cancelled',
  'code',
  'page.message',
  'page.results',
  ...(beat.ran.length > 0 ? ['ran'] : []),
  ...(screenIsBehind(beat) ? ['page.unpainted'] : []),
  ...(beat.code.version === 'loop' ? [] : ['code.pause']),
];
