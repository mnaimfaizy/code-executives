import { describe, expect, it } from 'vitest';
import { createTracer, traceSync, TRACER_NAME } from '../../playground/tracer';
import {
  HEAP_TRACE_LIMITS,
  functionBodies,
  heapInstructions,
  instrumentHeapCode,
  splitByFunction,
} from './heapProgram';

/** Runs the code the sandbox would get, in this realm. Returns once its timers have fired. */
async function run(source: string) {
  const instrumented = instrumentHeapCode(source);
  if (!instrumented.ok) throw new Error(instrumented.error.message);
  return new Promise<ReturnType<typeof heapInstructions>>((resolve) => {
    const tracer = createTracer(HEAP_TRACE_LIMITS, undefined, {
      settled: () => resolve(heapInstructions(tracer.getTrace())),
    });
    try {
      new Function(TRACER_NAME, instrumented.code)(tracer);
    } catch (error) {
      tracer.fail(error);
    }
  });
}

describe('heapInstructions', () => {
  it('lists the calls in order, each with the function that made it', async () => {
    const program = await run(`function createUser(name) {
  alloc('user', 3);
  return { name };
}
function main() {
  createUser('Ada');
  free('user');
  alloc('cache');
}
main();
alloc('top', 1);`);
    expect(program).toEqual([
      { type: 'alloc', label: 'user', size: 3, caller: 'createUser' },
      // createUser has returned: main made the next two calls
      { type: 'free', label: 'user', caller: 'main' },
      { type: 'alloc', label: 'cache', size: undefined, caller: 'main' },
      { type: 'alloc', label: 'top', size: 1, caller: undefined },
    ]);
  });

  it('reads the arguments back as they were given', async () => {
    const long = 'x'.repeat(200);
    const program = await run(
      `alloc("it's"); alloc('undefined'); alloc(5, '7'); alloc({ a: 1 }); alloc('${long}'); free(); free(null);`
    );
    expect(program.map(({ label }) => label)).toEqual([
      "it's",
      'undefined',
      '5',
      'Object',
      long,
      undefined,
      undefined,
    ]);
    expect(program[2]).toMatchObject({ size: 7 });
  });

  it('keeps the calls made before an error', async () => {
    expect(await run(`alloc('a');\nmissing();\nalloc('b');`)).toMatchObject([{ label: 'a' }]);
  });

  it('includes the calls of a timer callback', async () => {
    const program = await run(`setTimeout(() => alloc('later'), 5000);\nalloc('now');`);
    expect(program.map(({ label }) => label)).toEqual(['now', 'later']);
  });

  it('stops a loop that never ends, and keeps the calls made before it', async () => {
    expect(await run(`alloc('a');\nwhile (true) {}`)).toMatchObject([{ label: 'a' }]);
  });

  it('finishes a loop of a few thousand turns', async () => {
    const program = await run(
      `let n = 0;\nfor (let i = 0; i < 5000; i++) n += i;\nalloc('sum', n);`
    );
    expect(program).toMatchObject([{ label: 'sum', size: 12497500 }]);
  });

  it('ignores functions the learner named alloc and free', async () => {
    expect(
      await run(`function alloc(label) { return label; }\nalloc('mine');\nfree('ours');`)
    ).toMatchObject([{ type: 'free', label: 'ours' }]);
  });
});

describe('instrumentHeapCode', () => {
  it('reports a syntax error on the learner’s own line', () => {
    expect(instrumentHeapCode(`alloc('a'\nfoo`)).toEqual({
      ok: false,
      error: { message: 'Unexpected token', line: 2 },
    });
  });

  it('runs the code in strict mode and leaves its line numbers alone', () => {
    const instrumented = instrumentHeapCode(`const a = 1;\nundeclared = a;`);
    if (!instrumented.ok) throw new Error(instrumented.error.message);
    const tracer = createTracer(HEAP_TRACE_LIMITS);
    try {
      new Function(TRACER_NAME, instrumented.code)(tracer);
    } catch (error) {
      tracer.fail(error);
    }
    expect(tracer.getTrace().error).toEqual({
      message: 'ReferenceError: undeclared is not defined',
      line: 2,
    });
  });
});

const SHAPES = `function declared() {}
const arrow = (x) => x;
const holder = { method() {}, get size() { return 1; }, prop: function () {} };
class Store { constructor() { this.n = 0; } add() {} static make() { return new Store(); } field = () => 1; }
let later;
later = function () {};
holder.assigned = () => 2;
[0].forEach((n) => { arrow(n); });
declared(); arrow(1); holder.method(); holder.size; holder.prop(); later(); holder.assigned();
Store.make().add(); new Store().field();`;

describe('functionBodies', () => {
  it('names every function as the tracer names its frame', () => {
    const frames = new Set(
      traceSync(SHAPES)
        .steps.flatMap(({ snapshot }) => snapshot.frames.map(({ name }) => name))
        .filter((name) => name.includes('('))
        .map((name) => name.slice(0, name.indexOf('(')))
    );
    const labels = new Set(functionBodies(SHAPES).map(({ label }) => label));
    expect(frames.size).toBeGreaterThan(9);
    expect([...labels].sort()).toEqual([...frames].sort());
  });

  it('has nothing to say about code that does not parse', () => {
    expect(functionBodies('function (')).toEqual([]);
  });
});

describe('splitByFunction', () => {
  it('gives nested bodies their own piece and never repeats the source', () => {
    const source = `function outer() { const inner = () => 1; inner(); }\nouter();`;
    const pieces = splitByFunction(source, functionBodies(source));
    expect(pieces.map(({ text }) => text).join('')).toBe(source);
    expect(pieces.map(({ label }) => label)).toEqual([
      undefined,
      'outer',
      'inner',
      'outer',
      undefined,
    ]);
  });

  it('returns the whole source when there is no function in it', () => {
    expect(splitByFunction(`alloc('a');`, [])).toEqual([{ text: `alloc('a');`, label: undefined }]);
  });
});
