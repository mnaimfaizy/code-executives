/**
 * Finds what the TypeScript compiler made of the learner's decorators.
 *
 * `@log` above a method becomes a statement after the class: `__decorate([log], …)`. The
 * Playground needs to know three things about those calls: whether one decorates a field
 * (such code is compiled differently, see `transpileTypeScript.ts`), which lines they are on
 * (a step on one belongs to the `@` line), and which names the compiler added next to them.
 */

import { parseLearnerCode, type ProgramNode } from '../tracer/instrument';

export interface CompiledDecorators {
  /** True when the code has any decorator */
  any: boolean;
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
    out.any = true;
    // A field has no descriptor: its fourth argument is `void 0`, a method's is `null`
    if (current.arguments[3]?.type === 'UnaryExpression') out.onField = true;
    const line = current.loc?.start.line;
    const first = current.arguments[0].elements[0]?.loc?.start.line;
    if (line !== undefined && first !== undefined) out.lines.set(line, first);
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
    any: false,
    onField: false,
    lines: new Map(),
    addedNames: new Set(),
  };
  // Most code has no decorator: do not parse it a second time
  if (!js.includes('__decorate')) return out;
  const parsed = parseLearnerCode(js);
  if (parsed.ok) collect(parsed.program, out);
  return out;
}
