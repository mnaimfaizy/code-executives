import { describe, expect, it } from 'vitest';
import * as acorn from 'acorn';
import {
  STORY_BEATS,
  STORY_CODE,
  evaluate,
  finishOrder,
  getLinks,
  isFaded,
  isFocused,
  looseNodes,
  nextToken,
  parentOf,
  partsOf,
  plainText,
  precedence,
  shapeOf,
  type StoryBeat,
  type StoryLine,
  type TokenState,
  type TreeNode,
} from './tokensToTreeStory';

const LINES: StoryLine[] = [1, 2];
const CODE_LINES = STORY_CODE.split('\n');
const beat = (id: string): StoryBeat => STORY_BEATS.find((b) => b.id === id)!;
const last = STORY_BEATS[STORY_BEATS.length - 1];
const withState = (b: StoryBeat, state: TokenState) =>
  b.tokens.filter((t) => t.state === state).map((t) => t.id);

const T1 = ['t1-price', 't1-plus', 't1-tax', 't1-times', 't1-two'];
const T2 = ['t2-open', 't2-price', 't2-plus', 't2-tax', 't2-close', 't2-times', 't2-two'];
const N1 = ['n1-price', 'n1-tax', 'n1-two', 'n1-times', 'n1-plus'];
const N2 = ['n2-price', 'n2-tax', 'n2-plus', 'n2-two', 'n2-times'];

/** The spec's "Full snapshots" table. */
const SNAPSHOTS: Record<
  string,
  Record<TokenState, string[]> & { nodes: string[]; loose: string[] }
> = {
  'two-lines': { read: [], waiting: [], next: [], unread: [], nodes: [], loose: [] },
  'flat-row': { read: [], waiting: [], next: [], unread: T1, nodes: [], loose: [] },
  'first-name': {
    read: ['t1-price'],
    waiting: [],
    next: ['t1-plus'],
    unread: ['t1-tax', 't1-times', 't1-two'],
    nodes: ['n1-price'],
    loose: ['n1-price'],
  },
  'plus-waits': {
    read: ['t1-price', 't1-tax'],
    waiting: ['t1-plus'],
    next: ['t1-times'],
    unread: ['t1-two'],
    nodes: ['n1-price', 'n1-tax'],
    loose: ['n1-price', 'n1-tax'],
  },
  'last-token': {
    read: ['t1-price', 't1-tax', 't1-two'],
    waiting: ['t1-plus', 't1-times'],
    next: [],
    unread: [],
    nodes: ['n1-price', 'n1-tax', 'n1-two'],
    loose: ['n1-price', 'n1-tax', 'n1-two'],
  },
  'times-joins': {
    read: ['t1-price', 't1-tax', 't1-times', 't1-two'],
    waiting: ['t1-plus'],
    next: [],
    unread: [],
    nodes: ['n1-price', 'n1-tax', 'n1-two', 'n1-times'],
    loose: ['n1-price', 'n1-times'],
  },
  'plus-on-top': { read: T1, waiting: [], next: [], unread: [], nodes: N1, loose: [] },
  'second-row': { read: T1, waiting: [], next: [], unread: T2, nodes: N1, loose: [] },
  'inside-brackets': {
    read: [...T1, 't2-price', 't2-tax'],
    waiting: ['t2-open', 't2-plus'],
    next: ['t2-close'],
    unread: ['t2-times', 't2-two'],
    nodes: [...N1, 'n2-price', 'n2-tax'],
    loose: ['n2-price', 'n2-tax'],
  },
  'plus-first': {
    read: [...T1, 't2-open', 't2-price', 't2-plus', 't2-tax', 't2-close'],
    waiting: [],
    next: ['t2-times'],
    unread: ['t2-two'],
    nodes: [...N1, 'n2-price', 'n2-tax', 'n2-plus'],
    loose: ['n2-plus'],
  },
  'times-on-top': {
    read: [...T1, ...T2],
    waiting: [],
    next: [],
    unread: [],
    nodes: [...N1, ...N2],
    loose: [],
  },
  'two-trees': {
    read: [...T1, ...T2],
    waiting: [],
    next: [],
    unread: [],
    nodes: [...N1, ...N2],
    loose: [],
  },
};

describe('tokens-to-tree model', () => {
  it('tells the approved 12 beats, in order', () => {
    expect(STORY_BEATS.map((b) => b.id)).toEqual(Object.keys(SNAPSHOTS));
    expect(STORY_BEATS).toHaveLength(12);
  });

  it.each(STORY_BEATS)('$id is internally consistent', (b) => {
    expect(CODE_LINES[b.line - 1]).toBeTruthy();
    expect(plainText(b.title).split(/\s+/).length).toBeLessThanOrEqual(8);
    expect(plainText(b.caption).split(/\s+/).length).toBeLessThanOrEqual(60);
    for (const text of [b.title, b.caption]) expect(text.split('`').length % 2).toBe(1);

    const nodeIds = b.nodes.map((n) => n.id);
    const ids = [...b.tokens.map((t) => t.id), ...nodeIds];
    expect(new Set(ids).size).toBe(ids.length);
    for (const link of getLinks(b)) expect(nodeIds).toContain(link.child);

    const keys = [...ids, ...getLinks(b).map((l) => l.id), 'line-1', 'line-2'];
    for (const key of b.focus) expect(keys).toContain(key);

    for (const entities of [b.tokens, b.nodes]) {
      const cells = entities.map((e) => `${e.line}:${e.cell.col},${e.cell.row}`);
      expect(new Set(cells).size).toBe(cells.length);
    }
    for (const { cell } of b.nodes) {
      expect(cell.col).toBeLessThan(4);
      expect(cell.row).toBeLessThan(3);
    }
    expect(withState(b, 'next').length).toBeLessThanOrEqual(1);
  });

  it.each(STORY_BEATS)('$id holds the snapshot the spec lists', (b) => {
    const wanted = SNAPSHOTS[b.id];
    for (const state of ['read', 'waiting', 'next', 'unread'] as const)
      expect(withState(b, state), state).toEqual(wanted[state]);
    expect(b.nodes.map((n) => n.id)).toEqual(wanted.nodes);
    expect(looseNodes(b)).toEqual(wanted.loose);
  });

  it('keeps every entity in its cell, unchanged but for a token’s state, once it is drawn', () => {
    const seen = new Map<string, string>();
    for (const b of STORY_BEATS) {
      const now = new Map(
        [...b.tokens.map((t) => ({ ...t, state: undefined })), ...b.nodes].map((e) => [
          e.id,
          JSON.stringify(e),
        ])
      );
      for (const [id, was] of seen) expect(now.get(id), `${b.id}: ${id}`).toBe(was);
      for (const [id, entity] of now) seen.set(id, entity);
    }
    expect(seen.size).toBe(5 + 7 + 5 + 5);
  });

  it.each(STORY_BEATS)('$id lists children before their parent', (b) => {
    const at = (id: string) => b.nodes.findIndex((n) => n.id === id);
    for (const { parent, child } of getLinks(b)) expect(at(child)).toBeLessThan(at(parent));
  });

  it('draws every parent between its two children, with a free column between cards in a row', () => {
    const byId = new Map(last.nodes.map((n) => [n.id, n.cell]));
    for (const node of last.nodes) {
      if (node.type !== 'BinaryExpression') continue;
      const [left, right] = [byId.get(node.left)!, byId.get(node.right)!];
      expect([left.col, right.col]).toEqual([node.cell.col - 1, node.cell.col + 1]);
      expect([left.row, right.row]).toEqual([node.cell.row + 1, node.cell.row + 1]);
    }
  });

  it.each(LINES)('line %i’s token row is its calculation, on one line', (line) => {
    const tokens = last.tokens.filter((t) => t.line === line);
    const calculation = CODE_LINES[line - 1].split(' = ')[1].replace(/[\s;]/g, '');
    expect(tokens.map((t) => t.text).join('')).toBe(calculation);
    expect(tokens.map((t) => t.cell)).toEqual(tokens.map((_, col) => ({ col, row: 0 })));
    expect(tokens.length).toBeLessThanOrEqual(7);
    for (const t of tokens) expect(t.text.length).toBeLessThanOrEqual(5);
  });

  it('spotlights keys and fades only the line the shot is not on', () => {
    expect(isFocused(beat('plus-waits'), 'n1-tax')).toBe(true);
    expect(isFocused(beat('plus-waits'), 'n1-price')).toBe(false);
    for (const b of STORY_BEATS) {
      expect(isFaded(b, 1), b.id).toBe(b.shot === 'line-2');
      expect(isFaded(b, 2), b.id).toBe(b.shot === 'line-1');
    }
  });
});

describe('aha beats', () => {
  it('plus-waits: + is taken first, but * has the higher precedence and claims tax', () => {
    const waits = beat('plus-waits');
    expect(nextToken(waits)?.text).toBe('*');
    expect(precedence('*')!).toBeGreaterThan(precedence('+')!);
    expect(waits.tokens.find((t) => t.id === 't1-plus')?.state).toBe('waiting');
    expect(parentOf(waits, 'n1-tax')).toBeUndefined();
    expect(parentOf(beat('times-joins'), 'n1-tax')).toBe('n1-times');
  });

  it('plus-first: with brackets + is finished before *', () => {
    const [one, two] = [finishOrder(1), finishOrder(2)];
    expect(one.indexOf('*')).toBeLessThan(one.indexOf('+'));
    expect(two.indexOf('+')).toBeLessThan(two.indexOf('*'));
    const next = nextToken(beat('inside-brackets'));
    expect(next?.text).toBe(')');
    expect(precedence(next!.text)).toBeUndefined();
  });

  it('two-trees: the same parts, two shapes, and brackets in neither tree', () => {
    expect(partsOf(1)).toEqual(partsOf(2));
    expect(shapeOf(1)).toBe('(price + (tax * 2))');
    expect(shapeOf(2)).toBe('((price + tax) * 2)');
    const tokens = last.tokens.map((t) => t.text);
    const nodes = last.nodes.map((n) => n.text);
    for (const bracket of ['(', ')']) {
      expect(tokens).toContain(bracket);
      expect(nodes).not.toContain(bracket);
    }
  });

  it('two-trees: gives the numbers in its caption', () => {
    const names = { price: 10, tax: 3 };
    expect([evaluate(1, names), evaluate(2, names)]).toEqual([16, 26]);
    const run = new Function('price', 'tax', `${STORY_CODE}\nreturn [total, both];`);
    expect(run(names.price, names.tax)).toEqual([16, 26]);
    expect(last.caption).toMatch(/line 1 gives 16 and line 2 gives 26/);
  });
});

describe('the same as a real parser (acorn)', () => {
  type Shape = { type: string; text: string; left?: Shape; right?: Shape };

  const textOf = (node: acorn.Node): string => {
    const { type, name, raw, operator } = node as acorn.Node & Record<string, string>;
    return type === 'Identifier' ? name : type === 'Literal' ? raw : operator;
  };

  const shapeOfAcorn = (node: acorn.Expression): Shape =>
    node.type === 'BinaryExpression'
      ? {
          type: node.type,
          text: node.operator,
          left: shapeOfAcorn(node.left as acorn.Expression),
          right: shapeOfAcorn(node.right),
        }
      : { type: node.type, text: textOf(node) };

  const shapeOfStory = (line: StoryLine): Shape => {
    const byId = new Map(last.nodes.map((n) => [n.id, n]));
    const visit = (node: TreeNode): Shape =>
      node.type === 'BinaryExpression'
        ? {
            type: node.type,
            text: node.text,
            left: visit(byId.get(node.left)!),
            right: visit(byId.get(node.right)!),
          }
        : { type: node.type, text: node.text };
    return visit(last.nodes.find((n) => n.line === line && !parentOf(last, n.id))!);
  };

  const options: acorn.Options = { ecmaVersion: 'latest' };
  const initOf = (line: StoryLine): acorn.Expression =>
    (acorn.parse(STORY_CODE, options).body[line - 1] as acorn.VariableDeclaration).declarations[0]
      .init!;

  it.each(LINES)('line %i has the same tree', (line) => {
    expect(shapeOfStory(line)).toEqual(shapeOfAcorn(initOf(line)));
  });

  it.each(LINES)('line %i has the same tokens after its =', (line) => {
    const source = CODE_LINES[line - 1];
    const tokens = [...acorn.tokenizer(source, options)].map((t) => source.slice(t.start, t.end));
    expect(last.tokens.filter((t) => t.line === line).map((t) => t.text)).toEqual(
      tokens.slice(tokens.indexOf('=') + 1, -1)
    );
  });

  it.each(LINES)('line %i finishes its nodes in the same order', (line) => {
    const finished: string[] = [];
    // `finishNode` is acorn's plugin hook; its type declarations leave it out.
    const logFinished = (Base: typeof acorn.Parser) => {
      class Logged extends (Base as unknown as new (...args: unknown[]) => {
        finishNode(node: acorn.Node, type: string): acorn.Node;
      }) {
        finishNode(node: acorn.Node, type: string) {
          const done = super.finishNode(node, type);
          if (['Identifier', 'Literal', 'BinaryExpression'].includes(type))
            finished.push(textOf(done));
          return done;
        }
      }
      return Logged as unknown as typeof acorn.Parser;
    };
    acorn.Parser.extend(logFinished).parse(CODE_LINES[line - 1], options);
    // The first node is the declared name, which stands outside the calculation.
    expect(finished.slice(1)).toEqual(finishOrder(line));
  });
});
