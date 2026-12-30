/**
 * Which Parts Render Again?: one beat model, rendered by a 2D (SVG) view.
 * Spec: docs/stories/react/which-parts-render-again.md
 *
 * One click on a counter, twice: in part 1 without the React Compiler, in part 2 with it. Every
 * beat is a full snapshot of the calls, the things that `Counter` made, and the page.
 * The test compares the beats with a recorded run. It does not run the compiler.
 */

export type ShotId = 'overview' | 'made' | 'calls' | 'page';
export type Part = 'plain' | 'compiled';
/** An order of presentation, not React's phases. */
export type Stage = 'first' | 'made' | 'checked' | 'called' | 'page';

/** Ids are `<part>.<kind>.<call>`, such as `plain.tips.2`. */
export interface MadeThing {
  id: string;
  kind: 'function' | 'button' | 'tips' | 'div';
  /** The call of `Counter` that made it. */
  call: 1 | 2;
  /** `col` is the call, `row` the kind: function, button, div, tips. */
  cell: { col: 0 | 1; row: 0 | 1 | 2 | 3 };
  /** Ids of the things that this one contains. */
  uses: string[];
  /** Part 2 only: what `Counter` itself keeps for its next call. React's own memory is not drawn. */
  memory?: 'remembered' | 'replaced';
}

export interface StoryBeat {
  id: string;
  /** Code in a caption or title stands in backticks. */
  title: string;
  caption: string;
  /** 1-based line in STORY_CODE: the line that runs, or the source that the beat is about. */
  line: number;
  shot: ShotId;
  /** The id of a thing, or `counter`, `tips`, `tips.calls`, `check` or `page.count`. */
  focus: string[];
  part: Part;
  phase: Stage;
  /** Calls count from the start of the part. */
  counter: { count: number; calls: number };
  tips: { calls: number };
  things: MadeThing[];
  /** The two `<Tips />` elements that React compares, by id. */
  check?: { last: string; now: string };
  page: { count: number };
}

/** The same source in both parts. */
export const STORY_CODE = `function Tips() {
  return <p>Tips</p>;
}
function Counter() {
  const [count, setCount] = useState(0);
  return (
    <div>
      <button onClick={() => setCount(count + 1)}>
        Clicks: {count}
      </button>
      <Tips />
    </div>
  );
}`;

const ROWS = { function: 0, button: 1, div: 2, tips: 3 } as const;

const thing = (
  part: Part,
  kind: MadeThing['kind'],
  call: MadeThing['call'],
  uses: string[] = []
): MadeThing => ({
  id: `${part}.${kind}.${call}`,
  kind,
  call,
  cell: { col: call === 1 ? 0 : 1, row: ROWS[kind] },
  uses,
});

/** A call that makes all four things. Its links stay inside its column. */
const fourThings = (part: Part, call: MadeThing['call']): MadeThing[] => [
  thing(part, 'function', call),
  thing(part, 'button', call, [`${part}.function.${call}`]),
  thing(part, 'div', call, [`${part}.button.${call}`, `${part}.tips.${call}`]),
  thing(part, 'tips', call),
];

const remember = (things: MadeThing[]): MadeThing[] =>
  things.map((made) => ({ ...made, memory: 'remembered' }));

const replace = (things: MadeThing[], kinds: MadeThing['kind'][]): MadeThing[] =>
  things.map((made) => (kinds.includes(made.kind) ? { ...made, memory: 'replaced' } : made));

const PLAIN_FIRST = fourThings('plain', 1);
const PLAIN_BOTH = [...PLAIN_FIRST, ...fourThings('plain', 2)];
const PLAIN_CHECK = { last: 'plain.tips.1', now: 'plain.tips.2' };

const COMPILED_FIRST = remember(fourThings('compiled', 1));
const COMPILED_TWO_NEW = [
  ...replace(COMPILED_FIRST, ['function', 'button']),
  ...remember([
    thing('compiled', 'function', 2),
    thing('compiled', 'button', 2, ['compiled.function.2']),
  ]),
];
/** The new div contains the `<Tips />` element of call 1, in the other column. */
const COMPILED_BOTH = [
  ...replace(COMPILED_TWO_NEW.slice(0, 4), ['div']),
  ...COMPILED_TWO_NEW.slice(4),
  ...remember([thing('compiled', 'div', 2, ['compiled.button.2', 'compiled.tips.1'])]),
];
const COMPILED_CHECK = { last: 'compiled.tips.1', now: 'compiled.tips.1' };

export const STORY_BEATS: readonly StoryBeat[] = [
  {
    id: 'first-render',
    title: 'The first render',
    caption:
      'React calls `Counter`, and then `Tips`. The call to `Counter` makes four things: the click function, the button element, the `<Tips />` element and the div element. An element is an object that describes a part of the page. The page now shows a button with 0 clicks, and the text Tips.',
    line: 4,
    shot: 'overview',
    focus: ['counter', 'tips'],
    part: 'plain',
    phase: 'first',
    counter: { count: 0, calls: 1 },
    tips: { calls: 1 },
    things: PLAIN_FIRST,
    page: { count: 0 },
  },
  {
    id: 'four-new-things',
    title: 'A click makes four new things',
    caption:
      'A click sets `count` to 1, so React calls `Counter` again. The code in it runs again, and it makes a new click function and three new elements. The drawing keeps the four things from the first call, so that you can compare. The page has not changed yet.',
    line: 8,
    shot: 'made',
    focus: ['plain.function.2', 'plain.button.2', 'plain.tips.2', 'plain.div.2'],
    part: 'plain',
    phase: 'made',
    counter: { count: 1, calls: 2 },
    tips: { calls: 1 },
    things: PLAIN_BOTH,
    page: { count: 0 },
  },
  {
    id: 'two-tips-elements',
    title: 'The second `<Tips />` element is another object',
    caption:
      'The code `<Tips />` ran again and made a new element. It describes the same thing as the first one, but it is another object. React checks: is this the same element as last time? It is not.',
    line: 11,
    shot: 'made',
    focus: ['plain.tips.1', 'plain.tips.2', 'check'],
    part: 'plain',
    phase: 'checked',
    counter: { count: 1, calls: 2 },
    tips: { calls: 1 },
    things: PLAIN_BOTH,
    check: PLAIN_CHECK,
    page: { count: 0 },
  },
  {
    id: 'tips-called-again',
    title: 'React calls `Tips` again',
    caption:
      'So React calls `Tips` again. But nothing about `Tips` changed. It has no props, it does not use `count`, and it returns the same text as before. This is what React does by default: when a component renders again, its children render again too.',
    line: 1,
    shot: 'calls',
    focus: ['tips.calls'],
    part: 'plain',
    phase: 'called',
    counter: { count: 1, calls: 2 },
    tips: { calls: 2 },
    things: PLAIN_BOTH,
    check: PLAIN_CHECK,
    page: { count: 0 },
  },
  {
    id: 'one-number',
    title: 'Only one number changes on the page',
    caption:
      'Now React changes the page. In the button, 0 becomes 1. The text Tips is still the same paragraph, and React did not change it. So rendering does not mean that the page changes. It means that React calls your component.',
    line: 9,
    shot: 'page',
    focus: ['page.count'],
    part: 'plain',
    phase: 'page',
    counter: { count: 1, calls: 2 },
    tips: { calls: 2 },
    things: PLAIN_BOTH,
    check: PLAIN_CHECK,
    page: { count: 1 },
  },
  {
    id: 'start-again',
    title: 'Start again, with the compiler',
    caption:
      'We start again with the same source code. But this time, the React Compiler changed `Counter` when the app was built. React calls `Counter` and `Tips`, and `Counter` makes the same four things. Now it also remembers them for the next call.',
    line: 4,
    shot: 'overview',
    focus: ['compiled.function.1', 'compiled.button.1', 'compiled.tips.1', 'compiled.div.1'],
    part: 'compiled',
    phase: 'first',
    counter: { count: 0, calls: 1 },
    tips: { calls: 1 },
    things: COMPILED_FIRST,
    page: { count: 0 },
  },
  {
    id: 'two-replaced',
    title: 'The function and the button are replaced',
    caption:
      'The same click sets `count` to 1, and React calls `Counter` again. The click function uses `count`, so `Counter` makes a new one. The button element uses `count` and the click function, so it is new too. `Counter` now remembers the new ones.',
    line: 8,
    shot: 'made',
    focus: ['compiled.function.2', 'compiled.button.2'],
    part: 'compiled',
    phase: 'made',
    counter: { count: 1, calls: 2 },
    tips: { calls: 1 },
    things: COMPILED_TWO_NEW,
    page: { count: 0 },
  },
  {
    id: 'tips-kept',
    title: '`Counter` keeps the `<Tips />` element',
    caption:
      'Nothing in `<Tips />` depends on `count`, so `Counter` uses the element that it remembers. The div element contains the button element, and that one is new. So `Counter` makes a new div element and puts the same `<Tips />` element into it.',
    line: 11,
    shot: 'made',
    focus: ['compiled.tips.1', 'compiled.div.2'],
    part: 'compiled',
    phase: 'made',
    counter: { count: 1, calls: 2 },
    tips: { calls: 1 },
    things: COMPILED_BOTH,
    page: { count: 0 },
  },
  {
    id: 'tips-not-called',
    title: 'React does not call `Tips`',
    caption:
      '`Counter` returns the new div element. React looks at the `<Tips />` element in it and checks again: is this the same element as last time? This time, it is. `Tips` also has no state that changed. So React does not call `Tips`.',
    line: 11,
    shot: 'calls',
    focus: ['compiled.tips.1', 'tips.calls', 'check'],
    part: 'compiled',
    phase: 'checked',
    counter: { count: 1, calls: 2 },
    tips: { calls: 1 },
    things: COMPILED_BOTH,
    check: COMPILED_CHECK,
    page: { count: 0 },
  },
  {
    id: 'same-page-change',
    title: 'The page changes in the same way',
    caption:
      'React changes the page: in the button, 0 becomes 1. This is the same change as without the compiler, and the text Tips is still the same paragraph. The difference is in the calls. Without the compiler, the click called two components. Now it called one.',
    line: 9,
    shot: 'page',
    focus: ['page.count'],
    part: 'compiled',
    phase: 'page',
    counter: { count: 1, calls: 2 },
    tips: { calls: 1 },
    things: COMPILED_BOTH,
    check: COMPILED_CHECK,
    page: { count: 1 },
  },
  {
    id: 'parent-counts',
    title: 'The skip comes from `Counter`',
    caption:
      '`Tips` has no props, but it had none in part 1 either. The compiler changed `Tips` too, but that code did not run on this click. React skipped `Tips` because its parent, the compiled `Counter`, returned the same element again.',
    line: 4,
    shot: 'overview',
    focus: ['counter', 'compiled.tips.1'],
    part: 'compiled',
    phase: 'page',
    counter: { count: 1, calls: 2 },
    tips: { calls: 1 },
    things: COMPILED_BOTH,
    check: COMPILED_CHECK,
    page: { count: 1 },
  },
];

/** What stands above the code. */
export const partLabel = ({ part }: StoryBeat): string =>
  part === 'plain' ? 'Part 1: without the compiler' : 'Part 2: with the compiler';

/** The div element of the latest call of `Counter`: nothing on the beat before it is made. */
export const returnedDiv = (beat: StoryBeat): MadeThing | undefined =>
  beat.things.find(({ kind, call }) => kind === 'div' && call === beat.counter.calls);

/** React's answer: is it the same `<Tips />` element as last time? Nothing before it checks. */
export const sameTipsElement = ({ check }: StoryBeat): boolean | undefined =>
  check && check.last === check.now;

/** The components that React has called since the click. */
export function callsOfClick(beat: StoryBeat): ('Counter' | 'Tips')[] {
  const first = STORY_BEATS.find(({ part }) => part === beat.part)!;
  const called: ('Counter' | 'Tips')[] = [];
  if (beat.counter.calls > first.counter.calls) called.push('Counter');
  if (beat.tips.calls > first.tips.calls) called.push('Tips');
  return called;
}

/** What `Counter` itself keeps for its next call. */
export const remembered = (beat: StoryBeat): MadeThing[] =>
  beat.things.filter(({ memory }) => memory === 'remembered');

/** What is different on the page. The number in the button is all that can change. */
export const pageChanges = (
  before: StoryBeat,
  after: StoryBeat
): { where: 'button'; from: number; to: number }[] =>
  before.page.count === after.page.count
    ? []
    : [{ where: 'button', from: before.page.count, to: after.page.count }];

/** The beat is about this thing, or this field. */
export const isFocused = (beat: StoryBeat, key: string): boolean => beat.focus.includes(key);
