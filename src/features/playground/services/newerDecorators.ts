/**
 * Tells the newer, standard decorators from the older ones the Playground runs.
 *
 * Both are written `@log`. An older decorator is called with `(target, propertyKey,
 * descriptor)`, a newer one with `(value, context)`, and nothing in the code says which one
 * its author meant. Called the older way, a newer one fails far from the cause or does
 * nothing at all, so a run should say so up front.
 *
 * The answer is 'newer' only on evidence that the decorator cannot work the older way. All
 * other code runs: stopping a decorator that works would be worse than missing one that
 * does not. Only decorators the code applies are looked at, never comments or strings.
 */

import type { ProgramNode } from '../tracer/instrument';
import type { DecoratorUse } from './compiledDecorators';

/** 'both' is a decorator that looks at how it was called, so it may well handle either way */
export type DecoratorKind = 'newer' | 'both' | 'unknown';

/** What a newer decorator finds in its context. A property key, a string, has none of them. */
const CONTEXT_KEYS = new Set([
  'kind',
  'name',
  'static',
  'private',
  'access',
  'addInitializer',
  'metadata',
]);
const CONTEXT_NAME = /^_*(?:context|ctx)$/i;
const SKIP = new Set(['type', 'loc', 'start', 'end']);

type Visit = (node: ProgramNode, parent: ProgramNode | null) => boolean | void;

/** Calls `visit` for a node and everything below it, until a call returns false for a branch. */
function walk(node: unknown, visit: Visit, parent: ProgramNode | null = null): void {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const child of node) walk(child, visit, parent);
    return;
  }
  const current = node as ProgramNode;
  if (visit(current, parent) === false) return;
  for (const key of Object.keys(current)) {
    if (!SKIP.has(key)) walk(current[key], visit, current);
  }
}

const isFunction = (node: ProgramNode | null | undefined): boolean =>
  node?.type === 'FunctionDeclaration' ||
  node?.type === 'FunctionExpression' ||
  node?.type === 'ArrowFunctionExpression';

const isNamed = (node: ProgramNode | null | undefined, name: string): boolean =>
  node?.type === 'Identifier' && node.name === name;

/** The name of a property that is written out, as in `a.name`, `a['name']` or `{ name }` */
function keyOf(key: ProgramNode, computed: boolean): string | undefined {
  if (!computed && key.type === 'Identifier') return key.name;
  return key.type === 'Literal' ? String(key.value) : undefined;
}

/** True for an identifier that reads the variable, not for a key that has the same name */
function readsVariable(node: ProgramNode, parent: ProgramNode | null): boolean {
  if (parent?.type === 'MemberExpression') return parent.object === node || parent.computed;
  if (parent?.type === 'Property' || parent?.type === 'MethodDefinition') {
    return parent.value === node || parent.computed;
  }
  return true;
}

/** Every value the program gives a name. A name with several is one we cannot be sure of. */
function valuesOf(program: ProgramNode): Map<string, Array<ProgramNode | null>> {
  const values = new Map<string, Array<ProgramNode | null>>();
  const add = (name: string, value: ProgramNode | null) =>
    values.set(name, [...(values.get(name) ?? []), value]);
  const addPattern = (pattern: ProgramNode) =>
    walk(pattern, (node, parent) => {
      if (node.type === 'Identifier' && readsVariable(node, parent)) add(node.name, null);
    });
  walk(program, (node) => {
    if (node.type === 'FunctionDeclaration' && node.id) add(node.id.name, node);
    if (node.type === 'ClassDeclaration' && node.id) add(node.id.name, null);
    if (node.type === 'VariableDeclarator') {
      if (node.id.type === 'Identifier') add(node.id.name, node.init);
      else addPattern(node.id);
    }
    if (node.type === 'AssignmentExpression' && node.left.type === 'Identifier') {
      add(node.left.name, null);
    }
    if (isFunction(node)) node.params.forEach(addPattern);
  });
  return values;
}

/** What a function returns, one entry per `return`, without the functions inside it */
function returnsOf(fn: ProgramNode): Array<ProgramNode | null> {
  if (fn.body.type !== 'BlockStatement') return [fn.body];
  const out: Array<ProgramNode | null> = [];
  walk(fn.body, (node) => {
    if (isFunction(node)) return false;
    if (node.type === 'ReturnStatement') out.push(node.argument);
  });
  return out;
}

/** How a function's body uses one of its parameters */
interface ParameterUse {
  /** It is given another value, or another variable in there has its name */
  changed: boolean;
  /** The body asks whether it is there, or what type it has */
  tested: boolean;
  /** Something the newer context has is read from it */
  readAsContext: boolean;
  /** It is called: directly, or through `call` or `apply` */
  called: boolean;
}

function useOf(fn: ProgramNode, name: string, ownMembers: ReadonlySet<string>): ParameterUse {
  const use = { changed: false, tested: false, readAsContext: false, called: false };
  walk(fn.body, (node, parent) => {
    if (isFunction(node)) {
      for (const param of node.params) {
        walk(param, (inner, above) => {
          if (isNamed(inner, name) && readsVariable(inner, above)) use.changed = true;
        });
      }
    }
    if (node.type === 'VariableDeclarator') {
      walk(node.id, (inner, above) => {
        if (isNamed(inner, name) && readsVariable(inner, above)) use.changed = true;
      });
      if (isNamed(node.init, name) && readsContextKeys(node.id)) use.readAsContext = true;
    }
    if (node.type === 'AssignmentExpression' && isNamed(node.left, name)) use.changed = true;
    if (node.type === 'CallExpression') {
      const { callee } = node;
      if (isNamed(callee, name)) use.called = true;
      if (callee.type === 'MemberExpression' && isNamed(callee.object, name)) {
        const key = keyOf(callee.property, callee.computed);
        // Unless the decorated class has a method of that name, only a function has these
        if ((key === 'call' || key === 'apply') && !ownMembers.has(key)) use.called = true;
      }
    }
    if (!isNamed(node, name) || !parent || !readsVariable(node, parent)) return;
    if (parent.type === 'MemberExpression' && parent.object === node) {
      if (parent.optional) use.tested = true;
      else if (CONTEXT_KEYS.has(keyOf(parent.property, parent.computed) ?? '')) {
        use.readAsContext = true;
      }
    }
    if (
      parent.type === 'UnaryExpression' ||
      parent.type === 'LogicalExpression' ||
      parent.type === 'BinaryExpression' ||
      ((parent.type === 'IfStatement' || parent.type === 'ConditionalExpression') &&
        parent.test === node)
    ) {
      use.tested = true;
    }
  });
  return use;
}

/** True for `{ name, kind }`: a pattern that takes a newer context apart */
const readsContextKeys = (pattern: ProgramNode | undefined): boolean =>
  pattern?.type === 'ObjectPattern' &&
  pattern.properties.some(
    (property: ProgramNode) =>
      property.type === 'Property' && CONTEXT_KEYS.has(keyOf(property.key, property.computed) ?? '')
  );

/** Works out, for one program, which kind the decorators it applies are */
export function createDecoratorJudge(program: ProgramNode): (use: DecoratorUse) => DecoratorKind {
  const values = valuesOf(program);
  const members = new Set<string>();
  walk(program, (node) => {
    if (node.type !== 'MethodDefinition' && node.type !== 'PropertyDefinition') return;
    const key = keyOf(node.key, node.computed);
    if (key !== undefined) members.add(key);
  });

  /** The function an expression stands for, when there is no doubt about it */
  const functionOf = (
    node: ProgramNode | null | undefined,
    inside?: ProgramNode
  ): ProgramNode | null => {
    if (!node || isFunction(node)) return node ?? null;
    if (node.type === 'Identifier') {
      // A name of the function it is used in comes before one of the whole program
      const found = (inside && valuesOf(inside.body).get(node.name)) ?? values.get(node.name);
      return found?.length === 1 && isFunction(found[0]) ? found[0] : null;
    }
    if (node.type === 'CallExpression') {
      // A factory, as in `@log('info')`: the decorator is the function it returns
      const factory = functionOf(node.callee, inside);
      if (!factory || factory.async || factory.generator) return null;
      const returned = returnsOf(factory);
      return returned.length === 1 && returned[0]?.type !== 'CallExpression'
        ? functionOf(returned[0], factory)
        : null;
    }
    return null;
  };

  return ({ decorator, on }) => {
    const fn = functionOf(decorator);
    // With a third parameter, or any number of them, it can be an older decorator
    if (!fn || fn.params.length > 2) return 'unknown';
    if (fn.params.some((param: ProgramNode) => param.type === 'RestElement')) return 'unknown';
    const [value, context] = fn.params as Array<ProgramNode | undefined>;

    let looksAtArguments = false;
    walk(fn.body, (node) => {
      // Any function but an arrow has its own
      if (isFunction(node) && node.type !== 'ArrowFunctionExpression') return false;
      if (isNamed(node, 'arguments')) looksAtArguments = true;
    });
    if (looksAtArguments) return 'both';

    if (readsContextKeys(context)) return 'newer';
    const contextUse =
      context?.type === 'Identifier' ? useOf(fn, context.name, members) : undefined;
    if (contextUse?.tested) return 'both';
    if (contextUse?.changed) return 'unknown';
    if (contextUse?.readAsContext) return 'newer';

    // A class decorator gets the class either way, so one that ignores its context works
    if (on === 'class') return 'unknown';

    // The older way passes the prototype here, which cannot be called; the newer, the method
    if (on === 'method' && value?.type === 'Identifier') {
      const { called, changed, tested } = useOf(fn, value.name, members);
      if (called && !changed && !tested) return 'newer';
    }
    // The older way takes a descriptor back: a function in its place is ignored. The name
    // and the length set it apart from an older factory whose parentheses were forgotten.
    if (context?.type === 'Identifier' && CONTEXT_NAME.test(context.name)) {
      const returned = returnsOf(fn).map((node) => functionOf(node, fn));
      if (returned.length > 0 && returned.every((made) => made && made.params.length < 3)) {
        return 'newer';
      }
    }
    return 'unknown';
  };
}

const OPENING = '([{<';
const CLOSING = ')]}>';

/** The index just after the bracket that closes the one at `from`; an arrow is no bracket */
function closingAfter(text: string, from: number): number {
  let depth = 0;
  for (let at = from; at < text.length; at++) {
    if (OPENING.includes(text[at])) depth++;
    else if (CLOSING.includes(text[at]) && !(text[at] === '>' && text[at - 1] === '=')) {
      if (--depth === 0) return at + 1;
    }
  }
  return text.length;
}

/** Splits `log<T>(a: X, b: Y): Z` or `(a: X, b: Y) => Z` into its parameters and the rest */
function readSignature(text: string): { params: string[]; returns: string } | null {
  let open = 0;
  while (open < text.length && text[open] !== '(') {
    open = text[open] === '<' ? closingAfter(text, open) : open + 1;
  }
  if (open >= text.length) return null;
  const close = closingAfter(text, open);
  const params: string[] = [];
  let from = open + 1;
  for (let at = from; at < close - 1; at++) {
    if (OPENING.includes(text[at])) at = closingAfter(text, at) - 1;
    else if (text[at] === ',') {
      params.push(text.slice(from, at).trim());
      from = at + 1;
    }
  }
  params.push(text.slice(from, close - 1).trim());
  return { params, returns: text.slice(close).replace(/^\s*(?::|=>)\s*/, '') };
}

/**
 * Reads the type the editor shows for a name, such as
 * `function log(value: any, context: ClassMethodDecoratorContext): void`. True when the second
 * parameter of the decorator is a newer context and nothing else: a union with `string`, or a
 * function with several signatures, may take an older call too. For `@log('info')`, `calls`
 * is 1: the decorator is what the function returns.
 */
export function isTypedAsNewer(shown: string, calls: number): boolean {
  if (/\(\+\d+ overloads?\)/.test(shown)) return false;
  // `(property) log: …`, `(method) Tools.log(…)`
  let signature = readSignature(shown.replace(/^\([a-z ]+\) /, ''));
  for (let i = 0; i < calls && signature; i++) signature = readSignature(signature.returns);
  const context = /^\w+\??: (?:Class\w*)?DecoratorContext(?=<|$)/.exec(signature?.params[1] ?? '');
  if (!context) return false;
  const typeArguments = context.input.slice(context[0].length);
  return typeArguments === '' || closingAfter(typeArguments, 0) === typeArguments.length;
}
