/**
 * The Python check runner, on the machine's own `python3` with the wrapper the browser's worker
 * runs.
 */
import { describe, it, expect, vi } from 'vitest';
import {
  buildWatchCode,
  describeResult,
  formatCall,
  formatValue,
  runPythonChecks,
} from './runChecks';
import { pythonSupported, runCheckInPython, runPython } from '../instrumentation/pythonForTests';
import { DEFAULT_MAX_STEPS } from '../tracer';
import type { CheckValue, ChecksRun, Exercise, PythonCheckReport } from './types';

const base: Exercise = {
  id: 'python-double',
  title: 'Double',
  language: 'python',
  level: 'easy',
  summary: 'Double a number.',
  task: 'Write `double(n)`.',
  starterCode: 'def double(n):\n    pass\n',
  entry: 'double',
  checks: [
    { args: [2], expected: 4, explanation: '2 + 2' },
    { args: [0], expected: 0 },
    { args: [-3], expected: -6, hidden: true },
  ],
  hints: ['Multiply by two.'],
  solution: { code: 'def double(n):\n    return n * 2\n', explanation: '' },
  suggestedLens: 'stack-heap',
};

const resultsOf = (run: ChecksRun) => {
  if (run.kind !== 'ran') throw new Error(`no check ran: ${run.kind}`);
  return run.results;
};
const check = async (code: string, exercise = base) =>
  resultsOf(await runPythonChecks(exercise, code, runCheckInPython));
const statuses = async (code: string) => (await check(code)).map((result) => result.status);

/** What a function that returns `python` gets when the check expects `expected` */
const verdict = async (python: string, expected: CheckValue, compare?: 'any-order') =>
  (
    await check(`def double():\n    return ${python}`, {
      ...base,
      checks: [{ args: [], expected }],
      compare,
    })
  )[0];

describe.skipIf(!pythonSupported)('runPythonChecks', () => {
  it('passes each check the function answers correctly, and reports the rest with their values', async () => {
    const code = 'def double(n):\n    return "none" if n == 0 else n * 2';
    expect(await runPythonChecks(base, code, runCheckInPython)).toEqual({
      kind: 'ran',
      passed: false,
      results: [
        { index: 0, hidden: false, status: 'pass', actual: '4' },
        { index: 1, hidden: false, status: 'fail', actual: "'none'" },
        { index: 2, hidden: true, status: 'pass' },
      ],
    });
  });

  it('does not take printing for returning', async () => {
    const [first] = await check('def double(n):\n    print(n * 2)');
    expect(first).toMatchObject({ status: 'fail', actual: 'None' });
  });

  it('reports an error with its message, says less of a hidden check, and runs the others', async () => {
    const results = await check(
      'def double(n):\n    if n != 0:\n        return {}["secret"]\n    return 0'
    );
    expect(results).toEqual([
      { index: 0, hidden: false, status: 'threw', message: "KeyError: 'secret'" },
      { index: 1, hidden: false, status: 'pass', actual: '0' },
      { index: 2, hidden: true, status: 'fail' },
    ]);
    expect(describeResult(results[0], base)).toBe(
      "Failed: double raised an error. KeyError: 'secret'"
    );
  });

  it('reports an error before the call, exit() too', async () => {
    const [early] = await check('def double(n):\n    return n * 2\nmissing_name');
    expect(early).toMatchObject({ status: 'threw', beforeCall: true });
    expect(describeResult(early, base)).toMatch(
      /^Failed: the code raised an error before double was called\. NameError: /
    );
    const [exit] = await check('raise SystemExit("bye")');
    expect(exit).toMatchObject({ status: 'threw', message: 'SystemExit: bye', beforeCall: true });
  });

  it('reports a name that is missing or not a function', async () => {
    expect(await statuses('def twice(n):\n    return n * 2')).toEqual([
      'missing',
      'missing',
      'fail',
    ]);
    expect(await statuses('double = 4')).toEqual(['missing', 'missing', 'fail']);
    expect(await statuses('double = lambda n: n * 2')).toEqual(['pass', 'pass', 'pass']);
  });

  it.each([
    ['a bracket that is never closed', 'def double(n):\n    return (n * 2', 2],
    ['a body that is missing', 'def double(n):\n    # nothing yet', 2],
  ])('reports %s once, at a line of the learner’s code', async (_, code, line) => {
    const run = vi.fn(runCheckInPython);
    const outcome = await runPythonChecks(base, code, run);
    expect(outcome).toMatchObject({ kind: 'syntax-error', line });
    expect(run).toHaveBeenCalledTimes(1);
  });

  describe('compares as Python does', () => {
    it.each<[string, CheckValue]>([
      ['[1, [2, None], "a"]', [1, [2, null], 'a']],
      ['4.0', 4],
      ['{"b": 2, "a": [1]}', { a: [1], b: 2 }],
      // A dict of another kind is still a dict
      ['__import__("collections").Counter("aab")', { a: 2, b: 1 }],
    ])('%s passes', async (python, expected) => {
      expect((await verdict(python, expected)).status).toBe('pass');
    });

    it.each<[string, CheckValue, string]>([
      ['1', true, '1'],
      ['True', 1, 'True'],
      ['None', false, 'None'],
      ['(1, 2)', [1, 2], '(1, 2)'],
      ['"1"', 1, "'1'"],
      ['{"a": 1, "b": 2}', { a: 1 }, "{'a': 1, 'b': 2}"],
      ['[1, 2, 3]', [1, 2], '[1, 2, 3]'],
      ['(x for x in [1])', [1], '<generator object double.<locals>.<genexpr>>'],
    ])('%s is not %j', async (python, expected, actual) => {
      expect(await verdict(python, expected)).toMatchObject({ status: 'fail', actual });
    });

    it('leaves the order open only where the exercise does', async () => {
      expect((await verdict('[2, 1, 2]', [2, 2, 1])).status).toBe('fail');
      expect((await verdict('[2, 1, 2]', [2, 2, 1], 'any-order')).status).toBe('pass');
      expect((await verdict('[2, 1, 1]', [2, 2, 1], 'any-order')).status).toBe('fail');
    });

    it('ends for a list that holds itself, and shows it', async () => {
      const [result] = await check('def double(n):\n    a = []\n    a.append(a)\n    return a');
      expect(result).toMatchObject({ status: 'fail', actual: '[[...]]' });
    });
  });

  it('gives each check arguments of its own', async () => {
    const same = { args: [[1]], expected: [1, 0] };
    const results = await check('def double(a):\n    a.append(0)\n    return a', {
      ...base,
      checks: [same, same],
    });
    expect(results.map((result) => result.status)).toEqual(['pass', 'pass']);
  });

  describe('an endless loop', () => {
    it.each([
      ['on one line', 'def double(n):\n    while True: pass'],
      ['over several lines', 'def double(n):\n    while True:\n        n += 1'],
      [
        'that catches everything',
        'def double(n):\n    while True:\n        try:\n            n += 1\n        except BaseException:\n            pass',
      ],
      [
        'whose stop is answered',
        'def double(n):\n    try:\n        while True: pass\n    except BaseException: return n * 2',
      ],
      ['at the top level', 'while True: pass'],
      [
        'that __repr__ calls',
        'class A:\n    def loop(self):\n        while True: pass\n    def __repr__(self):\n        return self.loop()\ndef double(n):\n    return A()',
      ],
    ])('%s ends at the step limit, and the other checks are skipped', async (_, code) => {
      const results = await check(code);
      expect(results.map((result) => result.status)).toEqual(['step-limit', 'skipped', 'skipped']);
      expect(describeResult(results[0], base)).toMatch(/stopped after 2,000 steps/);
      expect(describeResult(results[1], base)).toMatch(/^Not run/);
    });

    it('is a recursion error when it is a recursion', async () => {
      const [first] = await check('def double(n):\n    return double(n)');
      expect(first).toMatchObject({ status: 'threw' });
      expect(first.message).toMatch(/^RecursionError: /);
    });
  });

  it('allows a call exactly the steps that can be watched', async () => {
    // Each turn is one step on the loop's line and one in its body
    const code = (turns: number, extra = '') =>
      `def double(n):\n    for i in range(${turns}):\n        pass\n${extra}    return n * 2`;
    const watch = (source: string) => runPython(buildWatchCode(source, base, base.checks[0]));
    const fits = [980, 990, 997, 998, 999, 1000, 1010].map((turns) => code(turns));
    for (const source of [...fits, ...fits.map((_, at) => code(996 + at, '    n = n\n'))]) {
      const passes = (await check(source))[0].status === 'pass';
      const { outcome, steps } = watch(source);
      expect(steps.length).toBeLessThanOrEqual(DEFAULT_MAX_STEPS);
      expect(outcome === 'completed', `${steps.length} steps`).toBe(passes);
    }
  });
});

describe('runPythonChecks, when Python does not answer', () => {
  it('skips the rest after a check that ran out of time or could not run', async () => {
    const run = vi.fn(async (): Promise<PythonCheckReport> => ({
      status: 'unavailable',
      message: 'timed out',
    }));
    const results = resultsOf(await runPythonChecks(base, base.solution.code, run));
    expect(results.map((result) => result.status)).toEqual(['unavailable', 'skipped', 'skipped']);
    // The next one would wait for Pyodide to load again, only to be stopped too
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('reports a run that fails as one that did not run', async () => {
    const run = async (): Promise<PythonCheckReport> => {
      throw new Error('no worker');
    };
    const [first] = resultsOf(await runPythonChecks(base, base.solution.code, run));
    expect(first).toMatchObject({ status: 'unavailable', message: 'no worker' });
  });
});

describe('a check in words, in Python', () => {
  it('writes values as Python does', () => {
    const values: CheckValue = [1, -2.5, true, false, null, { 'a b': 1, c: [] }, {}];
    expect(formatValue(values, 'python')).toBe(
      "[1, -2.5, True, False, None, {'a b': 1, 'c': []}, {}]"
    );
    expect(formatCall(base, { args: ['a', [2]], expected: null })).toBe("double('a', [2])");
  });

  it.skipIf(!pythonSupported)(
    'writes a string as repr does, and it reads back the same',
    async () => {
      const strings = [
        'plain',
        "it's",
        'say "hi"',
        `both ' and "`,
        'back\\slash',
        'a\nb\tc',
        'é 日本',
      ];
      const { printed } = runPython(`for s in ${formatValue(strings, 'python')}: print(repr(s))`);
      expect(printed.split('\n')).toEqual(strings.map((text) => formatValue(text, 'python')));
      expect((await verdict(formatValue(strings, 'python'), strings)).status).toBe('pass');
    }
  );

  it('puts a watched call on a line of its own', () => {
    expect(buildWatchCode('def double(n):\n    return n', base, base.checks[0])).toBe(
      'def double(n):\n    return n\ndouble(2)'
    );
  });
});
