/**
 * Finds what the TypeScript compiler made of the learner's decorators.
 *
 * `@log` above a method becomes a statement after the class: `__decorate([log], …)`. The
 * Playground needs to know three things about those calls: whether one decorates a field
 * (such code is compiled differently, see `transpileTypeScript.ts`), which lines they are on
 * (a step on one belongs to the `@` line), and which names the compiler added next to them.
 * It also lists the decorators themselves, for `newerDecorators.ts` to tell their kind.
 */

import { parseLearnerCode, type ProgramNode } from '../tracer/instrument';

/** One decorator the code applies to a class or a member. Those of parameters are left out. */
export interface DecoratorUse {
  /** What stands behind the `@`: a name, or a call that makes the decorator */
  decorator: ProgramNode;
  /** `method` includes getters, setters and accessors */
  on: 'class' | 'method' | 'field';
  /** Emitted line it is on */
  line: number;
}

export interface CompiledDecorators {
  /** The parsed code; null when it has no decorator */
  program: ProgramNode | null;
  uses: DecoratorUse[];
  /** True when one of them is on a class field */
  onField: boolean;
  /** Emitted line of each `__decorate` call → emitted line of the first decorator in it */
  lines: Map<number, number>;
  /**
   * Variables the compiler added: a decorated class that mentions itself gets a second name
   * (`Db_1`), so that it means the class its decorators returned
   */
  addedNames: Set<string>;
}

const SKIP = new Set(['type', 'loc', 'start', 'end']);

const isDecorateCall = (node: ProgramNode | null | undefined): boolean =>
  node?.type === 'CallExpression' &&
  node.callee.type === 'Identifier' &&
  node.callee.name === '__decorate' &&
  node.arguments[0]?.type === 'ArrayExpression';

function collect(node: unknown, out: CompiledDecorators): void {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const child of node) collect(child, out);
    return;
  }
  const current = node as ProgramNode;
  if (isDecorateCall(current)) {
    const [list, , key, descriptor] = current.arguments as ProgramNode[];
    // A field has no descriptor: its fourth argument is `void 0`, a method's is `null`
    const on = !key ? 'class' : descriptor?.type === 'UnaryExpression' ? 'field' : 'method';
    if (on === 'field') out.onField = true;
    const line = current.loc?.start.line;
    const first = list.elements[0]?.loc?.start.line;
    if (line !== undefined && first !== undefined) out.lines.set(line, first);
    for (const decorator of list.elements as ProgramNode[]) {
      if (decorator.type === 'CallExpression' && decorator.callee.name === '__param') continue;
      out.uses.push({ decorator, on, line: decorator.loc?.start.line ?? line ?? 1 });
    }
  } else if (
    // `Db = Db_1 = __decorate([…], Db)`
    current.type === 'AssignmentExpression' &&
    current.left.type === 'Identifier' &&
    current.right.type === 'AssignmentExpression' &&
    current.right.left.type === 'Identifier' &&
    isDecorateCall(current.right.right)
  ) {
    out.addedNames.add(current.right.left.name);
  }
  for (const key of Object.keys(current)) {
    if (!SKIP.has(key)) collect(current[key], out);
  }
}

/** Reads the compiler's output. Code that does not parse has nothing to report. */
export function findCompiledDecorators(js: string): CompiledDecorators {
  const out: CompiledDecorators = {
    program: null,
    uses: [],
    onField: false,
    lines: new Map(),
    addedNames: new Set(),
  };
  // Most code has no decorator: do not parse it a second time
  if (!js.includes('__decorate')) return out;
  const parsed = parseLearnerCode(js);
  if (!parsed.ok) return out;
  collect(parsed.program, out);
  if (out.lines.size > 0) out.program = parsed.program;
  return out;
}
