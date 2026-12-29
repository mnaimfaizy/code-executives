/**
 * From Tokens to a Tree story: one beat model, rendered by a 2D (SVG) view only.
 * Spec: docs/stories/javascript/tokens-to-tree.md
 *
 * Two lines with the same names and operators, one of them with brackets. The parser takes the
 * tokens of each calculation and finishes its nodes one by one; every beat is a full snapshot.
 * The node names are ESTree's. `tokensToTreeStory.test.ts` holds both trees, the token rows and
 * the order of finishing to a real parser.
 */

export type ShotId = 'overview' | 'line-1' | 'line-2';

/** 1-based line in STORY_CODE. Each line has its own panel: a token row above a tree. */
export type StoryLine = 1 | 2;

export interface Cell {
  col: number;
  row: number;
}

/**
 * - `unread`: the parser has not reached it.
 * - `next`: the parser looks at it and has not taken it. At most one token per beat.
 * - `waiting`: taken but unfinished, i.e. an operator without its node or `(` without its `)`.
 * - `read`: taken and finished.
 */
export type TokenState = 'unread' | 'next' | 'waiting' | 'read';

export interface Token {
  id: string;
  line: StoryLine;
  text: string;
  cell: Cell;
  state: TokenState;
}

interface NodeBase {
  id: string;
  line: StoryLine;
  /** ESTree's `name`, `value` or `operator`. */
  text: string;
  cell: Cell;
}

/** A name or a value: a node with nothing below it. */
export interface LeafNode extends NodeBase {
  type: 'Identifier' | 'Literal';
}

/** An operator with its two sides, which are node ids. */
export interface BinaryNode extends NodeBase {
  type: 'BinaryExpression';
  left: string;
  right: string;
}

/** Whether a node is loose is derived from the links (`looseNodes`), never stored. */
export type TreeNode = LeafNode | BinaryNode;

export type Side = 'left' | 'right';

export interface TreeLink {
  /** `<parent id>.left` or `<parent id>.right`, also its focus key. */
  id: string;
  parent: string;
  side: Side;
  child: string;
}

export interface StoryBeat {
  id: string;
  /** Names and symbols from the code stand between backticks, here and in `caption`. */
  title: string;
  caption: string;
  line: StoryLine;
  shot: ShotId;
  tokens: Token[];
  /** In the order the parser finishes them. */
  nodes: TreeNode[];
  /** Token ids, node ids, link ids and the panels `line-1` and `line-2`. */
  focus: string[];
}

export const STORY_CODE = `const total = price + tax * 2;
const both = (price + tax) * 2;`;

/** The tokens of each line's calculation, left to right, as [name in the id, text]. */
const TOKENS: Record<StoryLine, readonly (readonly [name: string, text: string])[]> = {
  1: [
    ['price', 'price'],
    ['plus', '+'],
    ['tax', 'tax'],
    ['times', '*'],
    ['two', '2'],
  ],
  2: [
    ['open', '('],
    ['price', 'price'],
    ['plus', '+'],
    ['tax', 'tax'],
    ['close', ')'],
    ['times', '*'],
    ['two', '2'],
  ],
};

/** One line's token row: one state per token, left to right, or one for the whole row. */
const row = (line: StoryLine, states: TokenState | readonly TokenState[]): Token[] =>
  TOKENS[line].map(([name, text], col) => ({
    id: `t${line}-${name}`,
    line,
    text,
    cell: { col, row: 0 },
    state: typeof states === 'string' ? states : states[col],
  }));

const identifier = (line: StoryLine, text: string, col: number, r: number): LeafNode => ({
  id: `n${line}-${text}`,
  line,
  type: 'Identifier',
  text,
  cell: { col, row: r },
});

const literal = (line: StoryLine, col: number, r: number): LeafNode => ({
  id: `n${line}-two`,
  line,
  type: 'Literal',
  text: '2',
  cell: { col, row: r },
});

const binary = (
  id: string,
  line: StoryLine,
  text: string,
  col: number,
  r: number,
  left: string,
  right: string
): BinaryNode => ({
  id,
  line,
  type: 'BinaryExpression',
  text,
  cell: { col, row: r },
  left,
  right,
});

// Every node in its fixed cell, row 0 at the top of the tree.
const n1Price = identifier(1, 'price', 0, 1);
const n1Tax = identifier(1, 'tax', 1, 2);
const n1Two = literal(1, 3, 2);
const n1Times = binary('n1-times', 1, '*', 2, 1, 'n1-tax', 'n1-two');
const n1Plus = binary('n1-plus', 1, '+', 1, 0, 'n1-price', 'n1-times');

const n2Price = identifier(2, 'price', 0, 2);
const n2Tax = identifier(2, 'tax', 2, 2);
const n2Plus = binary('n2-plus', 2, '+', 1, 1, 'n2-price', 'n2-tax');
const n2Two = literal(2, 3, 1);
const n2Times = binary('n2-times', 2, '*', 2, 0, 'n2-plus', 'n2-two');

const line1Read = row(1, 'read');
const line1Tree = [n1Price, n1Tax, n1Two, n1Times, n1Plus];
const line2Read = row(2, 'read');
const line2Tree = [n2Price, n2Tax, n2Plus, n2Two, n2Times];

export const STORY_BEATS: StoryBeat[] = [
  {
    id: 'two-lines',
    title: 'Two lines, the same names and operators',
    caption:
      'Both lines use the same names, the same `2`, and the same operators in the same order. Only the brackets differ. Before an engine can run them, its parser turns the text into a tree. Will the two trees have the same shape?',
    line: 1,
    shot: 'overview',
    tokens: [],
    nodes: [],
    focus: ['line-1', 'line-2'],
  },
  {
    id: 'flat-row',
    title: "Line 1's calculation is a flat row",
    caption:
      'The text is split into tokens. These five are the calculation; the tokens of `const total =` come before them and are not drawn. Nothing in the row says which operator goes first. We show the whole row at once, but engines such as V8 read each token when the parser asks for it.',
    line: 1,
    shot: 'line-1',
    tokens: row(1, 'unread'),
    nodes: [],
    focus: ['t1-price', 't1-plus', 't1-tax', 't1-times', 't1-two'],
  },
  {
    id: 'first-name',
    title: '`price` becomes a node',
    caption:
      'The parser takes `price` and makes an Identifier node. That name comes from ESTree, a tree format many JavaScript tools share. The next token is `+`, so `price` will be the left side of an addition. The node is loose for now: it waits for the `+` node, which needs a right side first.',
    line: 1,
    shot: 'line-1',
    tokens: row(1, ['read', 'next', 'unread', 'unread', 'unread']),
    nodes: [n1Price],
    focus: ['t1-price', 'n1-price', 't1-plus'],
  },
  {
    id: 'plus-waits',
    title: '`+` has to wait',
    caption:
      '`tax` becomes a node. Is it the right side of `+`? The parser looks one token ahead and sees `*`, which has higher precedence than `+`. So `tax` belongs to `*`, and `+` waits. Two nodes are loose: `price` waits for `+`, and `tax` waits for `*`.',
    line: 1,
    shot: 'line-1',
    tokens: row(1, ['read', 'waiting', 'read', 'next', 'unread']),
    nodes: [n1Price, n1Tax],
    focus: ['n1-tax', 't1-plus', 't1-times'],
  },
  {
    id: 'last-token',
    title: '`2` becomes a node',
    caption:
      'The parser takes `*`, then `2`, which becomes a Literal node: a value written directly in the code. Three nodes are loose now. `tax` and `2` wait for the `*` node, and `price` still waits for `+`. The calculation has no more tokens, so nothing else can claim the `2`.',
    line: 1,
    shot: 'line-1',
    tokens: row(1, ['read', 'waiting', 'read', 'waiting', 'read']),
    nodes: [n1Price, n1Tax, n1Two],
    focus: ['t1-two', 'n1-two', 't1-times'],
  },
  {
    id: 'times-joins',
    title: '`*` joins `tax` and `2`',
    caption:
      '`*` has both sides, so the parser makes its node, a BinaryExpression, with `tax` and `2` below it. In the text `*` comes after `+`, but its node is made first. `price` and the `*` node are loose: both wait for `+`, which now has its right side.',
    line: 1,
    shot: 'line-1',
    tokens: row(1, ['read', 'waiting', 'read', 'read', 'read']),
    nodes: [n1Price, n1Tax, n1Two, n1Times],
    focus: ['n1-times', 'n1-times.left', 'n1-times.right'],
  },
  {
    id: 'plus-on-top',
    title: '`+` goes on top',
    caption:
      "`+` joins `price` and the whole `*` node, and the calculation's tree is done. `+` is on top because it needs the result of the `*` below it. So the shape holds the order of the maths. Nodes for the `const` declaration sit above this tree; we do not draw them.",
    line: 1,
    shot: 'line-1',
    tokens: line1Read,
    nodes: line1Tree,
    focus: ['n1-plus', 'n1-plus.left', 'n1-plus.right'],
  },
  {
    id: 'second-row',
    title: 'Line 2 has two more tokens',
    caption:
      "Line 2's calculation is a flat row too, again without its `const both =`. It has the same five tokens as line 1, plus `(` and `)`. The first tree stays, faded, so you can compare. Which operator will get its node first this time?",
    line: 2,
    shot: 'line-2',
    tokens: [...line1Read, ...row(2, 'unread')],
    nodes: line1Tree,
    focus: ['t2-open', 't2-close'],
  },
  {
    id: 'inside-brackets',
    title: 'Inside the brackets, no `*` follows `tax`',
    caption:
      'The parser takes `(` and starts on what is inside. `price` and `tax` become nodes, both loose, both waiting for `+`. In line 1 the token after `tax` was `*`, and `+` had to wait. Here the next token is `)`, so no other operator can claim `tax`.',
    line: 2,
    shot: 'line-2',
    tokens: [
      ...line1Read,
      ...row(2, ['waiting', 'read', 'waiting', 'read', 'next', 'unread', 'unread']),
    ],
    nodes: [...line1Tree, n2Price, n2Tax],
    focus: ['n2-price', 'n2-tax', 't2-close'],
  },
  {
    id: 'plus-first',
    title: '`)` comes next, so `+` is finished',
    caption:
      'Because `)` comes next, the parser makes the `+` node with `price` and `tax` below it, and then takes `)`. This time `+` is first. The brackets decided that, but they get no node themselves. The `+` node is loose: it waits for `*`, the next token.',
    line: 2,
    shot: 'line-2',
    tokens: [...line1Read, ...row(2, ['read', 'read', 'read', 'read', 'read', 'next', 'unread'])],
    nodes: [...line1Tree, n2Price, n2Tax, n2Plus],
    focus: ['n2-plus', 'n2-plus.left', 'n2-plus.right', 't2-close'],
  },
  {
    id: 'times-on-top',
    title: 'This time `*` goes on top',
    caption:
      'The parser takes `*`, and `2` becomes a Literal node. No tokens are left, so `*` joins the whole `+` node and the `2`. Now `*` is on top, and it needs the result of the `+` below it. The brackets moved the addition down the tree.',
    line: 2,
    shot: 'line-2',
    tokens: [...line1Read, ...line2Read],
    nodes: [...line1Tree, ...line2Tree],
    focus: ['n2-two', 'n2-times', 'n2-times.left', 'n2-times.right'],
  },
  {
    id: 'two-trees',
    title: 'Same parts, two different trees',
    caption:
      'Both trees have the same five parts, but a different operator on top. With a `price` of 10 and a `tax` of 3, line 1 gives 16 and line 2 gives 26. The brackets are in the token row, but in neither tree. They are not needed there: the shape already holds the order.',
    line: 2,
    shot: 'overview',
    tokens: [...line1Read, ...line2Read],
    nodes: [...line1Tree, ...line2Tree],
    focus: ['n1-plus', 'n2-times'],
  },
];

export const isFocused = (beat: StoryBeat, key: string) => beat.focus.includes(key);

/** A line's panel steps back while the shot is on the other line. `overview` fades nothing. */
export const isFaded = (beat: StoryBeat, line: StoryLine) =>
  beat.shot !== 'overview' && beat.shot !== `line-${line}`;

/** A title or caption without the backticks around code, for places that take plain text. */
export const plainText = (text: string) => text.replaceAll('`', '');

/** The token the parser looks at and has not taken. */
export const nextToken = (beat: StoryBeat): Token | undefined =>
  beat.tokens.find((token) => token.state === 'next');

/** How strongly an operator binds; undefined for anything that is not an operator. */
export const precedence = (text: string): number | undefined =>
  text === '*' ? 2 : text === '+' ? 1 : undefined;

const isBinary = (node: TreeNode): node is BinaryNode => node.type === 'BinaryExpression';

/** The lines from operators down to their two sides. */
export const getLinks = (beat: StoryBeat): TreeLink[] =>
  beat.nodes.filter(isBinary).flatMap((node) =>
    (['left', 'right'] as const).map((side) => ({
      id: `${node.id}.${side}`,
      parent: node.id,
      side,
      child: node[side],
    }))
  );

/** The id of the node above this one on a beat. */
export const parentOf = (beat: StoryBeat, nodeId: string): string | undefined =>
  getLinks(beat).find((link) => link.child === nodeId)?.parent;

/** A line is parsed when its row is drawn and every token in it is finished. */
const isParsed = (beat: StoryBeat, line: StoryLine) => {
  const tokens = beat.tokens.filter((token) => token.line === line);
  return tokens.length > 0 && tokens.every((token) => token.state === 'read');
};

/** The ids of the nodes that still wait for a parent: the top of a finished tree does not. */
export const looseNodes = (beat: StoryBeat): string[] => {
  const children = new Set(getLinks(beat).map((link) => link.child));
  return beat.nodes
    .filter((node) => !children.has(node.id) && !isParsed(beat, node.line))
    .map((node) => node.id);
};

/** A line's node texts in the order the parser finishes them. */
export const finishOrder = (line: StoryLine): string[] => {
  const seen = new Map<string, string>();
  for (const beat of STORY_BEATS)
    for (const node of beat.nodes)
      if (node.line === line && !seen.has(node.id)) seen.set(node.id, node.text);
  return [...seen.values()];
};

/** A line's finished nodes: the last beat holds both trees. */
const finishedNodes = (line: StoryLine): TreeNode[] =>
  STORY_BEATS[STORY_BEATS.length - 1].nodes.filter((node) => node.line === line);

/** Works a finished tree out from the bottom up. */
const foldTree = <T>(
  line: StoryLine,
  leaf: (node: LeafNode) => T,
  join: (operator: string, left: T, right: T) => T
): T => {
  const nodes = finishedNodes(line);
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const below = new Set(nodes.filter(isBinary).flatMap((node) => [node.left, node.right]));
  const visit = (id: string): T => {
    const node = byId.get(id)!;
    return isBinary(node) ? join(node.text, visit(node.left), visit(node.right)) : leaf(node);
  };
  return visit(nodes.find((node) => !below.has(node.id))!.id);
};

/** The texts of a finished tree's nodes, sorted: what the tree is made of. */
export const partsOf = (line: StoryLine): string[] =>
  finishedNodes(line)
    .map((node) => node.text)
    .sort();

/** A finished tree with its grouping written out, e.g. `(price + (tax * 2))`. */
export const shapeOf = (line: StoryLine): string =>
  foldTree(
    line,
    (node) => node.text,
    (operator, left, right) => `(${left} ${operator} ${right})`
  );

/** The value a finished tree gives for these two names. */
export const evaluate = (line: StoryLine, names: { price: number; tax: number }): number =>
  foldTree<number>(
    line,
    (node) => (node.type === 'Literal' ? Number(node.text) : names[node.text as 'price' | 'tax']),
    (operator, left, right) => (operator === '*' ? left * right : left + right)
  );
