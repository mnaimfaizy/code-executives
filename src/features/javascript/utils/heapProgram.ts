/**
 * The Memory Heap editor's program: the `alloc` and `free` calls a run of the learner's
 * JavaScript makes, in order.
 *
 * The code runs the way the Playground runs it: rewritten by the tracer, inside the sandboxed
 * iframe, under the tracer's step limit. Nothing here executes it. `alloc` and `free` are
 * empty functions put in front of the learner's code, so each call to one is a step of the
 * trace, with its arguments in the top frame and its caller in the frame below.
 */

import type { Slot } from '../../../shared/snapshot';
import {
  instrument,
  resolveTraceLimits,
  type InstrumentResult,
  type Trace,
  type TraceLimits,
} from '../../playground/tracer';
import { parseLearnerCode, type ProgramNode } from '../../playground/tracer/instrument';

export type HeapInstruction =
  | { type: 'alloc'; label: string; size?: number; caller?: string }
  | { type: 'free'; label?: string; caller?: string };

/** The part of the source between a function's braces, or an arrow function's expression. */
export interface FunctionBody {
  /** The name the tracer gives the function's frame. */
  label: string;
  start: number;
  end: number;
}

/**
 * Parameter names no learner would write. They tell a call of these helpers from a call of a
 * function the learner named `alloc` or `free` themselves.
 */
const ALLOC_LABEL = '__allocLabel';
const ALLOC_SIZE = '__allocSize';
const FREE_LABEL = '__freeLabel';

/** On the learner's first line, so every line keeps its number. The code is strict. */
const PRELUDE =
  `'use strict'; function alloc(${ALLOC_LABEL}, ${ALLOC_SIZE}) {} ` +
  `function free(${FREE_LABEL}) {} `;

/**
 * Ten times the Playground's steps, because nobody walks this trace step by step: a loop of a
 * few thousand turns finishes, and one that never ends still stops within a second. Labels are
 * read back from the trace, so they get room too.
 */
export const HEAP_TRACE_LIMITS: TraceLimits = resolveTraceLimits({
  maxSteps: 20_000,
  maxStringLength: 500,
});

/** The code to hand to the sandbox, or why it cannot run. */
export function instrumentHeapCode(source: string): InstrumentResult {
  // Parsed on its own first: an error is then about the learner's code, not the prelude
  const parsed = parseLearnerCode(source);
  return parsed.ok ? instrument(PRELUDE + source) : parsed;
}

/** The instructions of a finished run, up to where it stopped. */
export function heapInstructions(trace: Trace): HeapInstruction[] {
  const program: HeapInstruction[] = [];
  for (const { kind, snapshot } of trace.steps) {
    if (kind !== 'call') continue;
    const { frames, objects } = snapshot;
    const [first, second] = frames[frames.length - 1]?.slots ?? [];
    if (first?.name !== ALLOC_LABEL && first?.name !== FREE_LABEL) continue;

    // A string is shown in quotes, so `undefined` without them is the value itself
    const text = (slot: Slot): string =>
      slot.refId
        ? (objects.find((object) => object.id === slot.refId)?.label ?? 'Object')
        : (slot.value ?? '').replace(/^'([\s\S]*)'$/, '$1');
    const given = (slot: Slot | undefined): slot is Slot =>
      slot !== undefined && slot.value !== 'undefined' && slot.value !== 'null';

    // A frame's name carries its arguments: `createUser('Ada')`
    const below = frames[frames.length - 2]?.name;
    const paren = below?.indexOf('(') ?? -1;
    const caller = paren > 0 ? below.slice(0, paren) : undefined;

    program.push(
      first.name === ALLOC_LABEL
        ? {
            type: 'alloc',
            label: text(first),
            size: given(second) ? Number(text(second)) : undefined,
            caller,
          }
        : { type: 'free', label: given(first) ? text(first) : undefined, caller }
    );
  }
  return program;
}

const SKIP = new Set(['type', 'loc', 'start', 'end']);

/** Every function body in the source, an outer one before the ones inside it. */
export function functionBodies(source: string): FunctionBody[] {
  const parsed = parseLearnerCode(source);
  if (!parsed.ok) return [];
  const bodies: FunctionBody[] = [];

  const keyName = (key: ProgramNode | null | undefined): string | undefined => {
    if (key?.type === 'Identifier') return key.name;
    if (key?.type === 'PrivateIdentifier') return `#${key.name}`;
    if (key?.type === 'Literal') return String(key.value);
    if (key?.type === 'MemberExpression' && !key.computed) return keyName(key.property);
    return undefined;
  };

  // `hint` is the name the code around a function gives it, as in tracer/instrument.ts
  const visit = (node: unknown, hint?: string, className?: string): void => {
    if (Array.isArray(node)) {
      for (const child of node) visit(child, undefined, className);
      return;
    }
    const current = node as ProgramNode | null;
    if (!current || typeof current.type !== 'string') return;
    const named: Record<string, string | undefined> = {};
    let owner = className;

    switch (current.type) {
      case 'FunctionDeclaration':
      case 'FunctionExpression':
      case 'ArrowFunctionExpression': {
        const { body } = current;
        const inset = body.type === 'BlockStatement' ? 1 : 0;
        bodies.push({
          label: current.id?.name ?? hint ?? 'anonymous',
          start: body.start + inset,
          end: body.end - inset,
        });
        break;
      }
      case 'VariableDeclarator':
        named.init = keyName(current.id);
        break;
      case 'AssignmentExpression':
      case 'AssignmentPattern':
        named.right = keyName(current.left);
        break;
      case 'Property':
      case 'PropertyDefinition': {
        const name = current.computed ? undefined : keyName(current.key);
        const accessor = current.kind === 'get' || current.kind === 'set';
        named.value = accessor ? `${current.kind} ${name ?? 'anonymous'}` : name;
        break;
      }
      case 'ClassDeclaration':
      case 'ClassExpression':
        owner = current.id?.name ?? hint ?? 'class';
        break;
      case 'MethodDefinition': {
        const name = (current.computed ? undefined : keyName(current.key)) ?? 'anonymous';
        const accessor = current.kind === 'get' || current.kind === 'set';
        named.value =
          current.kind === 'constructor'
            ? `new ${className}`
            : `${accessor ? `${current.kind} ` : ''}${className}.${name}`;
        break;
      }
    }
    for (const key of Object.keys(current)) {
      if (!SKIP.has(key)) visit(current[key], named[key], owner);
    }
  };

  visit(parsed.program);
  return bodies.sort((a, b) => a.start - b.start || b.end - a.end);
}

/**
 * Cuts the source where a function body starts or ends. Each piece carries the innermost
 * function it is in, and the pieces joined are the source.
 */
export function splitByFunction(
  source: string,
  bodies: FunctionBody[]
): Array<{ text: string; label?: string }> {
  const cuts = [
    ...new Set([0, source.length, ...bodies.flatMap(({ start, end }) => [start, end])]),
  ];
  cuts.sort((a, b) => a - b);
  return cuts.slice(1).map((end, index) => {
    const start = cuts[index];
    const inside = bodies.filter((body) => body.start <= start && end <= body.end);
    return { text: source.slice(start, end), label: inside[inside.length - 1]?.label };
  });
}
