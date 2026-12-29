/**
 * Which Row Is Which?: one beat model, rendered by a 2D (SVG) and a 3D view.
 * Spec: docs/stories/react/which-row-is-which.md
 *
 * The last of three rows moves to the front of a list, twice: in part 1 the key is the index, in
 * part 2 an id. Every beat is a full snapshot of the new elements, React's fibers and the page.
 * The test runs STORY_CODE with React, for both keys, and compares.
 */

export type ShotId = 'overview' | 'match' | 'page';
export type Part = 'index' | 'id';
/** How far this render is. An order of presentation, not React's phases. */
export type Stage = 'start' | 'elements' | 'matched' | 'marked' | 'rendered' | 'committed';
export type Mark = 'move' | 'stays';

/** Ids are `<part>.element.C`, `<part>.fiber.c` (or `.0`) and `<part>.li.1`. */
export interface RowElement {
  id: string;
  name: string;
  key: string;
  row: number;
}
export interface RowFiber {
  id: string;
  key: string;
  likes: number;
  /** The `<li>` on the page that belongs to this fiber. */
  li: string;
  row: number;
  mark?: Mark;
}
/** `place` is 0 to 4. The order of the places is the order on the page. */
export interface PageRow {
  id: string;
  name: string;
  likes: number;
  place: number;
}
export type DomOperation =
  { kind: 'text'; li: string; from: string; to: string } | { kind: 'move'; li: string; to: 'end' };

export interface StoryBeat {
  id: string;
  title: string;
  /** Code in a caption or title stands in backticks. */
  caption: string;
  /** 1-based line in the code of the beat's part. */
  line: number;
  shot: ShotId;
  /** An id, or an id and a field such as `index.fiber.2.likes`. */
  focus: string[];
  part: Part;
  phase: Stage;
  elements: RowElement[];
  fibers: RowFiber[];
  page: PageRow[];
  /** What this render changes on the page, in order. */
  operations: DomOperation[];
}

/** The program of part 1. `codeFor` gives the program of a beat. */
export const STORY_CODE = `const START = [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }];
function Row({ name }) {
  const [likes, setLikes] = useState(0);
  const like = () => setLikes(likes + 1);
  return <li>{name} <button onClick={like}>{likes}</button></li>;
}
function App() {
  const [rows, setRows] = useState(START);
  const moveLast = () => setRows([rows[2], rows[0], rows[1]]);
  return (
    <>
      <button onClick={moveLast}>Move last to front</button>
      <ul>
        {rows.map((row, index) => (
          <Row key={index} name={row.name} />
        ))}
      </ul>
    </>
  );
}`;

/** The two keys in line 15: the only difference between the parts. */
export const KEY_CODE: Record<Part, string> = { index: 'key={index}', id: 'key={row.id}' };

/** `Row` elements in the new order. */
const elementsWith = (part: Part, keys: string[]): RowElement[] =>
  ['C', 'A', 'B'].map((name, row) => ({
    id: `${part}.element.${name}`,
    name,
    key: keys[row],
    row,
  }));

/** One fiber for each row of the first render. C has one like. */
const fibersWith = (part: Part, keys: string[]): RowFiber[] =>
  keys.map((key, row) => ({
    id: `${part}.fiber.${key}`,
    key,
    likes: row === 2 ? 1 : 0,
    li: `${part}.li.${row + 1}`,
    row,
  }));

const pageBefore = (part: Part): PageRow[] =>
  ['A', 'B', 'C'].map((name, place) => ({
    id: `${part}.li.${place + 1}`,
    name,
    likes: name === 'C' ? 1 : 0,
    place,
  }));

const INDEX_ELEMENTS = elementsWith('index', ['0', '1', '2']);
const INDEX_FIBERS = fibersWith('index', ['0', '1', '2']);
const INDEX_BEFORE = pageBefore('index');
const ID_ELEMENTS = elementsWith('id', ['c', 'a', 'b']);
const ID_FIBERS = fibersWith('id', ['a', 'b', 'c']);
const ID_BEFORE = pageBefore('id');
/** C is still in its place. Places 0 and 1 are empty. */
const ID_AFTER: PageRow[] = [
  { id: 'id.li.1', name: 'A', likes: 0, place: 3 },
  { id: 'id.li.2', name: 'B', likes: 0, place: 4 },
  { id: 'id.li.3', name: 'C', likes: 1, place: 2 },
];
const ID_OPERATIONS: DomOperation[] = [
  { kind: 'move', li: 'id.li.1', to: 'end' },
  { kind: 'move', li: 'id.li.2', to: 'end' },
];

export const STORY_BEATS: readonly StoryBeat[] = [
  {
    id: 'one-like',
    title: 'C has one like',
    caption:
      'The page shows three rows, and C has one like. React keeps a fiber for each row. The fiber holds the key, the likes and a link to the `<li>` on the page. The code uses `key={index}`, so the keys are 0, 1 and 2.',
    line: 3,
    shot: 'page',
    focus: ['index.fiber.2.likes', 'index.li.3'],
    part: 'index',
    phase: 'start',
    elements: [],
    page: INDEX_BEFORE,
    operations: [],
    fibers: INDEX_FIBERS,
  },
  {
    id: 'new-order',
    title: 'The click gives a new order',
    caption:
      'A click on "Move last to front" makes React call `App` again. It returns three new elements: C, A, B. The key is the index, so C now has key 0. An element here has a name and a key, but no likes. The page has not changed yet.',
    line: 9,
    shot: 'overview',
    focus: ['index.element.C', 'index.element.A', 'index.element.B'],
    part: 'index',
    phase: 'elements',
    elements: INDEX_ELEMENTS,
    page: INDEX_BEFORE,
    operations: [],
    fibers: INDEX_FIBERS,
  },
  {
    id: 'same-places',
    title: 'React matches by key',
    caption:
      'React looks for a fiber for each new element. It compares keys, not names. Key 0 was on row A. Now it is on the element for C, so C gets the fiber that A had. Each key finds a fiber in the same place, so the links run straight across.',
    line: 15,
    shot: 'match',
    focus: ['index.element.C.key', 'index.fiber.0.key'],
    part: 'index',
    phase: 'matched',
    elements: INDEX_ELEMENTS,
    page: INDEX_BEFORE,
    operations: [],
    fibers: INDEX_FIBERS,
  },
  {
    id: 'like-on-b',
    title: 'The like now belongs to B',
    caption:
      'React calls `Row` for each element, and `useState` returns the likes from its fiber. So C gets 0 likes, and B gets 1. The like did not follow C. It stayed with key 2, and key 2 now belongs to B. The page has not changed yet.',
    line: 3,
    shot: 'overview',
    focus: ['index.fiber.0.likes', 'index.fiber.2.likes'],
    part: 'index',
    phase: 'rendered',
    elements: INDEX_ELEMENTS,
    page: INDEX_BEFORE,
    operations: [],
    fibers: INDEX_FIBERS,
  },
  {
    id: 'three-texts',
    title: 'Three new texts, no row moves',
    caption:
      'Now React changes the page. It writes a new name into each `<li>`: C, A, B. The numbers stay as they are, and no `<li>` moves. The names are in the right order, but the like is on the wrong row.',
    line: 5,
    shot: 'page',
    focus: ['index.li.1.name', 'index.li.2.name', 'index.li.3.name'],
    part: 'index',
    phase: 'committed',
    elements: INDEX_ELEMENTS,
    page: [
      { id: 'index.li.1', name: 'C', likes: 0, place: 0 },
      { id: 'index.li.2', name: 'A', likes: 0, place: 1 },
      { id: 'index.li.3', name: 'B', likes: 1, place: 2 },
    ],
    operations: [
      { kind: 'text', li: 'index.li.1', from: 'A', to: 'C' },
      { kind: 'text', li: 'index.li.2', from: 'B', to: 'A' },
      { kind: 'text', li: 'index.li.3', from: 'C', to: 'B' },
    ],
    fibers: INDEX_FIBERS,
  },
  {
    id: 'start-again',
    title: 'Start again, with an id',
    caption:
      'The list starts again, and C has one like. One thing in the code is different: `key={row.id}`. The id belongs to the item, not to its place in the list. So the keys are now a, b and c.',
    line: 15,
    shot: 'page',
    focus: ['id.fiber.a.key', 'id.fiber.b.key', 'id.fiber.c.key'],
    part: 'id',
    phase: 'start',
    elements: [],
    page: ID_BEFORE,
    operations: [],
    fibers: ID_FIBERS,
  },
  {
    id: 'keys-follow',
    title: 'The same click, but keys follow',
    caption:
      'The same click gives the same new order: C, A, B. But this time each key came along with its item. C still has key c, A has key a, and B has key b. The page has not changed yet.',
    line: 9,
    shot: 'overview',
    focus: ['id.element.C.key', 'id.element.A.key', 'id.element.B.key'],
    part: 'id',
    phase: 'elements',
    elements: ID_ELEMENTS,
    page: ID_BEFORE,
    operations: [],
    fibers: ID_FIBERS,
  },
  {
    id: 'own-fiber',
    title: 'C finds its own fiber',
    caption:
      'React matches by key again. C is now first, but key c belongs to the third fiber, the one with 1 like. So the links cross. Each element finds the fiber of its own row, wherever that fiber is. A, B and C will all keep their own likes.',
    line: 15,
    shot: 'match',
    focus: ['id.element.C.key', 'id.fiber.c.key', 'id.fiber.c.likes'],
    part: 'id',
    phase: 'matched',
    elements: ID_ELEMENTS,
    page: ID_BEFORE,
    operations: [],
    fibers: ID_FIBERS,
  },
  {
    id: 'mark-moves',
    title: 'Which rows must move?',
    caption:
      'While React matches, it also marks the rows that must move. It goes through the new order, starting with C. C can stay. A and B were before C in the old list, and now they belong after it. So React marks A and B.',
    line: 15,
    shot: 'match',
    focus: ['id.fiber.a.mark', 'id.fiber.b.mark', 'id.fiber.c.mark'],
    part: 'id',
    phase: 'marked',
    elements: ID_ELEMENTS,
    page: ID_BEFORE,
    operations: [],
    fibers: ID_FIBERS.map((fiber) => ({ ...fiber, mark: fiber.key === 'c' ? 'stays' : 'move' })),
  },
  {
    id: 'two-moves',
    title: 'A and B move to the end',
    caption:
      'React has called `Row` for each element, and C got 1 like. Now React changes the page. It moves A to the end, and then B. No text changes. The page shows C with 1 like, then A and B with 0.',
    line: 13,
    shot: 'page',
    focus: ['id.li.1', 'id.li.2'],
    part: 'id',
    phase: 'committed',
    elements: ID_ELEMENTS,
    page: ID_AFTER,
    operations: ID_OPERATIONS,
    fibers: ID_FIBERS,
  },
  {
    id: 'c-never-moved',
    title: 'C itself never moved',
    caption:
      'The click put C first, but React did not touch the `<li>` of C. It moved the other two. Moving only C would also work: one move, not two. React does not look for the fewest moves. But the like is still on C.',
    line: 13,
    shot: 'overview',
    focus: ['id.element.C', 'id.fiber.c', 'id.li.3'],
    part: 'id',
    phase: 'committed',
    elements: ID_ELEMENTS,
    page: ID_AFTER,
    operations: ID_OPERATIONS,
    fibers: ID_FIBERS,
  },
];

/** The code of the beat's part. Both have the same lines, so `line` means the same in both. */
export const codeFor = ({ part }: StoryBeat): string =>
  STORY_CODE.replace(KEY_CODE.index, KEY_CODE[part]);

/** What stands above the code. */
export const partLabel = ({ part }: StoryBeat): string =>
  `Part ${part === 'index' ? 1 : 2}: ${KEY_CODE[part]}`;

/** The fiber with the key of the new element for this row. */
export function matchOf(beat: StoryBeat, name: string): RowFiber | undefined {
  const key = beat.elements.find((element) => element.name === name)?.key;
  return beat.fibers.find((fiber) => fiber.key === key);
}

/** Which element gets which fiber: nothing before the beat on which React matches them. */
export const matches = (beat: StoryBeat): { element: RowElement; fiber: RowFiber }[] =>
  beat.phase === 'start' || beat.phase === 'elements'
    ? []
    : beat.elements.flatMap((element) => {
        const fiber = matchOf(beat, element.name);
        return fiber ? [{ element, fiber }] : [];
      });

/** The likes that `useState` returns when React renders this row. */
export const likesFor = (beat: StoryBeat, name: string): number | undefined =>
  matchOf(beat, name)?.likes;

/** The last line of a fiber: its mark, or the row it renders. Neither is state. */
export function fiberNote(beat: StoryBeat, fiber: RowFiber): string | undefined {
  if (fiber.mark) return fiber.mark;
  if (beat.phase !== 'rendered' && beat.phase !== 'committed') return undefined;
  const element = beat.elements.find(({ key }) => key === fiber.key);
  return element && `renders ${element.name}`;
}

/**
 * React's rule: a matched row moves if its old index is lower than the highest old index of the
 * rows that stayed before it. In the order of `newKeys`.
 */
export function marksFor(oldKeys: string[], newKeys: string[]): { key: string; mark: Mark }[] {
  let highest = 0;
  return newKeys
    .filter((key) => oldKeys.includes(key))
    .map((key) => {
      const old = oldKeys.indexOf(key);
      if (old < highest) return { key, mark: 'move' };
      highest = old;
      return { key, mark: 'stays' };
    });
}

/** The page after these changes. A row that moves to the end takes the next place there. */
export const applyOperations = (page: PageRow[], operations: DomOperation[]): PageRow[] =>
  operations.reduce(
    (rows, operation) =>
      rows.map((row) => {
        if (row.id !== operation.li) return row;
        return operation.kind === 'text'
          ? { ...row, name: operation.to }
          : { ...row, place: Math.max(...rows.map(({ place }) => place)) + 1 };
      }),
    page
  );

/** The page before this beat's render changed it. */
export const pageBeforeOf = (beat: StoryBeat): PageRow[] =>
  STORY_BEATS.find(({ part }) => part === beat.part)!.page;

/** The names on the page, first row first. */
export const pageOrder = (beat: StoryBeat): string[] =>
  [...beat.page].sort((a, b) => a.place - b.place).map(({ name }) => name);

/** The rows that this beat's render moves on the page. */
export const movedRows = (beat: StoryBeat): string[] =>
  beat.operations.flatMap((operation) =>
    operation.kind === 'move'
      ? beat.page.filter((row) => row.id === operation.li).map(({ name }) => name)
      : []
  );

/** An operation in words, as both views show it. */
export function operationText(beat: StoryBeat, operation: DomOperation): string {
  if (operation.kind === 'text') return `text ${operation.from} becomes ${operation.to}`;
  return `move <li> ${beat.page.find((row) => row.id === operation.li)!.name} to the end`;
}

/** Rows minus the longest run of rows that are already in the right order. */
export function fewestMoves(from: string[], to: string[]): number {
  const old = to.map((name) => from.indexOf(name));
  // The longest increasing run that ends at each row
  const runs: number[] = [];
  old.forEach((at, i) => {
    runs.push(1 + Math.max(0, ...runs.filter((_, j) => old[j] < at && j < i)));
  });
  return to.length - Math.max(0, ...runs);
}

/** The beat is about this thing, or this field. */
export const isFocused = (beat: StoryBeat, key: string): boolean => beat.focus.includes(key);

/** The beat is about this thing or one of its fields. */
export const isTouched = (beat: StoryBeat, id: string): boolean =>
  beat.focus.some((key) => key === id || key.startsWith(`${id}.`));

/**
 * How many moments a view has to play when the story steps forward to this beat: one for each
 * change to the page on the beat that makes them, and one for the change of the list between the
 * two parts.
 */
export function momentsAt(index: number): number {
  const [before, beat] = [STORY_BEATS[index - 1], STORY_BEATS[index]];
  if (!before) return 0;
  if (before.part !== beat.part) return 1;
  return before.phase === 'committed' ? 0 : beat.operations.length;
}
