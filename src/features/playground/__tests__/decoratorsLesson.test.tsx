/**
 * The examples of the TypeScript module's Decorators lesson, run as a learner would who
 * pastes them into the Playground: compiled by Monaco's TypeScript worker, then run by the
 * real sandbox script with Trace off and with Trace on.
 */
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import {
  guardLoops,
  instrument,
  resolveTraceLimits,
  runtimeSource,
  TRACER_NAME,
  type Trace,
} from '../tracer';
import { installSandbox } from '../exercises/sandboxForTests';
import { mapTraceLines } from '../hooks/useSandbox';
import { createMonacoForTests } from '../services/monacoForTests';
import { prepareTypeScript, transpileTypeScript } from '../services/transpileTypeScript';
import Decorators from '../../typescript/components/sections/Decorators';

const holder = vi.hoisted(() => ({ monaco: null as unknown, code: new Map<string, string>() }));
vi.mock('@monaco-editor/react', () => ({ loader: { init: async () => holder.monaco } }));
// The lesson hands each example to a code block: note them there
vi.mock('../../typescript/components/shared/TypeScriptCodeBlock', () => ({
  default: ({ code, title }: { code: string; title: string }) => {
    holder.code.set(title, code);
    return null;
  },
}));

interface Report {
  error?: string;
  entries: Array<{ type: string; args: string[]; line?: number }>;
  trace: Trace | null;
}

const fake = createMonacoForTests();
let nextRunId = 5_000_000;

function send(message: object): Promise<Report> {
  const runId = ++nextRunId;
  return new Promise((resolve) => {
    const onMessage = (event: MessageEvent): void => {
      const data = event.data as (Report & { runId?: number; type?: string }) | null;
      if (data?.runId !== runId || (data.type !== 'result' && data.type !== 'error')) return;
      window.removeEventListener('message', onMessage);
      resolve(data);
    };
    window.addEventListener('message', onMessage);
    window.postMessage({ type: 'execute', timeout: 3_000, runId, ...message }, '*');
  });
}

async function runPasted(source: string) {
  const compiled = await transpileTypeScript(source);
  if (!compiled.ok) throw new Error(compiled.message);

  const guarded = guardLoops(compiled.code);
  if (!guarded.ok) throw new Error(guarded.error.message);
  const plain = await send({ code: guarded.code, guard: guarded.guard });

  const instrumented = instrument(compiled.code, { hiddenNames: compiled.addedNames });
  if (!instrumented.ok) throw new Error(instrumented.error.message);
  const traced = await send({
    code: instrumented.code,
    tracer: { runtime: runtimeSource, name: TRACER_NAME, limits: resolveTraceLimits() },
  });
  if (!traced.trace) throw new Error('no trace');
  return { plain, traced, trace: mapTraceLines(traced.trace, compiled.mapLine) };
}

const printed = (report: Report): string[] => report.entries.map((entry) => entry.args.join(' '));

/** Every step as "innermost frame: the learner's line" */
function stepsOf(trace: Trace, source: string): string[] {
  const lines = source.split('\n');
  return trace.steps.map(
    (step) => `${step.snapshot.frames.at(-1)?.name}: ${lines[step.line - 1].trim()}`
  );
}

beforeAll(() => {
  holder.monaco = fake.monaco;
  prepareTypeScript(fake.monaco as never);
  installSandbox();
  render(
    <MemoryRouter>
      <Decorators />
    </MemoryRouter>
  );
});

describe("the Decorators lesson's examples in the Playground", () => {
  it.each([
    [
      'class-decorator.ts',
      ['Class created: Person', 'Creating instance of Service', 'Service initialized'],
    ],
    [
      'method-decorator.ts',
      [
        'Executing add with args: [\n  5,\n  3\n]',
        'Method add returned: 8',
        'Executing multiply with args: [\n  4,\n  2\n]',
        'Method multiply returned: 8',
      ],
    ],
    ['property-decorator.ts', ['localhost', '3000']],
    ['parameter-decorator.ts', []],
    ['decorator-factory.ts', ['55', '55', 'Searching for: abc']],
  ])('%s runs with Trace off and on', async (title, output) => {
    const source = holder.code.get(title);
    if (source === undefined) throw new Error(`The lesson has no ${title}`);
    const { plain, traced, trace } = await runPasted(source);
    expect(plain.error).toBeUndefined();
    expect(printed(plain)).toEqual(output);
    expect(traced.error).toBeUndefined();
    expect(printed(traced)).toEqual(output);
    expect(trace.outcome).toBe('completed');

    // The steps are on lines the learner wrote, in functions the learner wrote
    const lines = source.split('\n');
    for (const step of trace.steps) {
      expect(lines[step.line - 1].trim()).not.toBe('');
      for (const frame of step.snapshot.frames) expect(frame.name).not.toContain('__');
    }
    for (const line of lines.keys()) {
      // Every class or method decorator gets a step of its own
      if (!/^ {0,2}@\w/.test(lines[line]) || /^ {0,2}@/.test(lines[line - 1])) continue;
      expect(trace.steps.map((step) => step.line)).toContain(line + 1);
    }
  });

  it('underlines no decorator in the editor', async () => {
    for (const [title, source] of holder.code) {
      const errors = await fake.underlined(source);
      expect(
        errors.filter((error) => /decorator|metadata/i.test(error)),
        title
      ).toEqual([]);
    }
  });
});

describe('steps through a decorator', () => {
  it('go from the @ line into the decorator, and through the wrapper on a call', async () => {
    const source = [
      'function log(target: any, key: string, descriptor: PropertyDescriptor) {',
      '  const original = descriptor.value;',
      '  descriptor.value = function (n: number) {',
      '    return original.call(this, n);',
      '  };',
      '}',
      'class A {',
      '  @log',
      '  double(n: number) {',
      '    return n * 2;',
      '  }',
      '}',
      'console.log(new A().double(4));',
    ].join('\n');
    const { trace, traced } = await runPasted(source);
    expect(printed(traced)).toEqual(['8']);
    const steps = stepsOf(trace, source).map((step) => step.replace(/\(.*\): /, ': '));
    expect(steps.filter((step, i) => step !== steps[i - 1])).toMatchInlineSnapshot(`
      [
        "global: class A {",
        "log: @log",
        "log: const original = descriptor.value;",
        "log: descriptor.value = function (n: number) {",
        "global: @log",
        "value: console.log(new A().double(4));",
        "A.double: return original.call(this, n);",
        "A.double: return n * 2;",
        "value: return original.call(this, n);",
        "global: console.log(new A().double(4));",
      ]
    `);
  });

  it('leave out the second name the compiler gives a class that mentions itself', async () => {
    const source =
      'const c = (t: Function) => {};\n@c\nclass Db {\n  static make() { return new Db(); }\n}\nconst db = Db.make();';
    const { trace } = await runPasted(source);
    const names = trace.steps.flatMap((step) =>
      step.snapshot.frames.flatMap((frame) => frame.slots.map((slot) => slot.name))
    );
    expect(names).toContain('Db');
    expect(names.filter((name) => name.includes('_'))).toEqual([]);
  });

  it('report an error a decorator throws on the line that threw it', async () => {
    const source = [
      'function broken(target: Function) {',
      "  throw new Error('no');",
      '}',
      '@broken',
      'class A {}',
    ].join('\n');
    const { plain, trace } = await runPasted(source);
    expect(printed(plain)).toEqual(['Uncaught Error: no']);
    expect(trace.error).toMatchObject({ line: 2 });
  });
});
