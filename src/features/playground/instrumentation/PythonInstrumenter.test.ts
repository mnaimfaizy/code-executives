import { spawnSync } from 'node:child_process';
import { describe, it, expect } from 'vitest';
import { wrapPythonCodeWithTrace, parsePythonSteps } from './PythonInstrumenter';

describe('PythonInstrumenter', () => {
  describe('wrapPythonCodeWithTrace', () => {
    it('generates a Python wrapper that observes with sys.monitoring, not sys.settrace', () => {
      const wrapped = wrapPythonCodeWithTrace('x = 1');
      expect(wrapped).toContain('sys.monitoring');
      // It writes locals back, which breaks comprehensions on Pyodide's Python
      expect(wrapped).not.toContain('settrace');
    });

    it('encodes user code as base64 to avoid escaping issues', () => {
      const wrapped = wrapPythonCodeWithTrace('print("hello")');
      expect(wrapped).toContain('base64.b64decode');
      expect(wrapped).toContain('_user_code');
    });

    it('includes frame filtering for user code only', () => {
      const wrapped = wrapPythonCodeWithTrace('x = 1');
      expect(wrapped).toContain('<user_code>');
      expect(wrapped).toContain('filename != _TRACE_FILE');
    });

    it('captures local variables', () => {
      const wrapped = wrapPythonCodeWithTrace('x = 1');
      expect(wrapped).toContain('_capture_vars');
      expect(wrapped).toContain('local_vars');
    });

    it('serializes what it recorded to JSON', () => {
      const wrapped = wrapPythonCodeWithTrace('x = 1');
      expect(wrapped).toContain('json.dumps');
      expect(wrapped).toContain('_instrumentation_result');
    });

    it('handles code with special characters', () => {
      const code = 'print("Hello, \'World\'! <>&")';
      const wrapped = wrapPythonCodeWithTrace(code);
      // base64 encoding handles the special characters
      expect(wrapped).toContain('base64.b64decode');
    });

    it('handles multi-line code', () => {
      const code = `x = 1
y = 2
z = x + y
print(z)`;
      const wrapped = wrapPythonCodeWithTrace(code);
      expect(wrapped).toContain('base64.b64decode');
    });

    it('includes MAX_STEPS limit', () => {
      const wrapped = wrapPythonCodeWithTrace('x = 1');
      expect(wrapped).toContain('_MAX_STEPS');
      expect(wrapped).toContain('1000');
    });

    it('includes error handling with try/finally', () => {
      const wrapped = wrapPythonCodeWithTrace('x = 1');
      expect(wrapped).toContain('try:');
      expect(wrapped).toContain('finally:');
      expect(wrapped).toContain('free_tool_id');
    });

    it('tracks call stack with call/return events', () => {
      const wrapped = wrapPythonCodeWithTrace('def foo(): pass');
      expect(wrapped).toContain('PY_START: _on_enter');
      expect(wrapped).toContain('PY_RETURN: _on_leave');
      expect(wrapped).toContain('_call_stack');
    });
  });

  /**
   * Runs the wrapper itself. sys.monitoring needs Python 3.12, so these are skipped where
   * `python3` is older or missing; 3.12.7 and earlier also show the settrace fault.
   */
  const supported =
    spawnSync('python3', ['-c', 'import sys; sys.monitoring'], { encoding: 'utf8' }).status === 0;

  describe.skipIf(!supported)('the wrapper, run by Python', () => {
    const run = (code: string) => {
      const source = `${wrapPythonCodeWithTrace(code)}\nprint('@@' + _instrumentation_result)`;
      // From stdin: with -c the wrapper would be named <string>, which counts as user code
      const { stdout, stderr } = spawnSync('python3', ['-'], { input: source, encoding: 'utf8' });
      const [printed, json] = stdout.split('@@');
      return { printed: printed.trim(), stderr, steps: parsePythonSteps(json) };
    };

    it.each([
      ['on one line', 'print([x ** 2 for x in range(4)])', '[0, 1, 4, 9]'],
      [
        'over several lines',
        'print([\n  x * 10\n  for x in range(4)\n  if x % 2 == 0\n])',
        '[0, 20]',
      ],
      ['nested', 'print([[a * b for a in range(3)] for b in range(2)])', '[[0, 0, 0], [0, 1, 2]]'],
    ])('leaves a comprehension %s as it is, with no warning', (_, code, expected) => {
      const { printed, stderr, steps } = run(code);
      expect(stderr).toBe('');
      expect(printed).toBe(expected);
      expect(steps.length).toBeGreaterThan(1);
    });

    it('takes a step for every round of a loop written on one line', () => {
      const { steps } = run('t = 3\nwhile t > 0: t -= 1\nprint(t)');
      const lines = steps.map((step) => step.line);
      expect([lines[0], lines[lines.length - 1]]).toEqual([1, 3]);
      const rounds = lines.slice(1, -1);
      expect(new Set(rounds)).toEqual(new Set([2]));
      // Python versions differ on whether the last check, which ends the loop, is a step too
      expect([3, 4]).toContain(rounds.length);
    });

    it('pushes a frame per call and pops it on return, on yield and on an error', () => {
      const depths = (code: string) => run(code).steps.map((s) => s.snapshot.frames.length);
      expect(depths('def f(n):\n  if n:\n    f(n - 1)\nf(1)\nx = 1')).toEqual([1, 1, 2, 2, 3, 1]);
      expect(depths('def g():\n  yield 1\nfor v in g():\n  pass\nx = 1')).toEqual([
        1, 1, 2, 1, 1, 1,
      ]);
      expect(
        depths('def b():\n  raise ValueError\ntry:\n  b()\nexcept ValueError:\n  x = 1')
      ).toEqual([1, 1, 1, 2, 1, 1]);
    });

    it('stops recording at the step limit and lets the program finish', () => {
      const { printed, steps } = run('n = 0\nwhile n < 3000:\n  n += 1\nprint(n)');
      expect(steps).toHaveLength(1000);
      expect(printed).toBe('3000');
    });
  });

  describe('parsePythonSteps', () => {
    /** What the trace function records for: x = 1 / def add(a, b) / total = add(x, 2) */
    const records = [
      { line: 1, callStack: [{ functionName: '<module>' }], variables: [] },
      {
        line: 4,
        callStack: [{ functionName: '<module>' }],
        variables: [{ name: 'x', value: 1, type: 'number' }],
      },
      {
        line: 3,
        callStack: [{ functionName: '<module>' }, { functionName: 'add' }],
        variables: [
          { name: 'a', value: 1, type: 'number' },
          { name: 'b', value: 2, type: 'number' },
        ],
      },
      {
        line: 5,
        callStack: [{ functionName: '<module>' }],
        variables: [
          { name: 'x', value: 1, type: 'number' },
          { name: 'total', value: 3, type: 'number' },
        ],
      },
    ];
    const steps = parsePythonSteps(JSON.stringify(records));

    it('makes one statement step per record, with its line and no heap', () => {
      expect(steps.map((step) => step.line)).toEqual([1, 4, 3, 5]);
      for (const step of steps) {
        expect(step.kind).toBe('statement');
        expect(step.snapshot.objects).toEqual([]);
      }
    });

    it('builds the frames from the call stack, with ids that are stable per depth', () => {
      expect(steps[1].snapshot.frames).toEqual([
        { id: 'frame-0', name: 'global', slots: [{ name: 'x', value: '1' }] },
      ]);
      expect(steps[2].snapshot.frames.map((frame) => [frame.id, frame.name])).toEqual([
        ['frame-0', 'global'],
        ['frame-1', 'add'],
      ]);
      expect(steps[3].snapshot.frames.map((frame) => frame.id)).toEqual(['frame-0']);
    });

    it('gives the top frame the recorded values; a frame below keeps its last slots', () => {
      const [global, add] = steps[2].snapshot.frames;
      expect(add.slots).toEqual([
        { name: 'a', value: '1' },
        { name: 'b', value: '2' },
      ]);
      expect(global.slots).toEqual([{ name: 'x', value: '1' }]);
    });

    it('derives the focus from the values that changed since the previous step', () => {
      expect(steps[0].focus).toEqual(['frame-0']);
      expect(steps[1].focus).toEqual(['frame-0.x']);
      expect(steps[2].focus).toEqual(['frame-1', 'frame-1.a', 'frame-1.b']);
      expect(steps[3].focus).toEqual(['frame-0.total']);
    });

    it('writes values the way Python does', () => {
      const [step] = parsePythonSteps(
        JSON.stringify([
          {
            line: 1,
            callStack: [],
            variables: [
              { name: 'name', value: 'Ada' },
              { name: 'done', value: true },
              { name: 'nothing', value: null },
              { name: 'items', value: [1, 'two', [3]] },
              { name: 'ages', value: { ada: 36 } },
              { name: 'long', value: 'x'.repeat(100) },
            ],
          },
        ])
      );
      const [frame] = step.snapshot.frames;
      expect(frame.name).toBe('global');
      expect(frame.slots.slice(0, 5).map((slot) => slot.value)).toEqual([
        "'Ada'",
        'True',
        'None',
        "[1, 'two', [3]]",
        "{'ada': 36}",
      ]);
      expect(frame.slots[5].value).toHaveLength(61);
      expect(frame.slots.every((slot) => slot.refId === undefined)).toBe(true);
    });

    it('returns no steps for JSON that is invalid, empty or not a list', () => {
      expect(parsePythonSteps('not valid json')).toEqual([]);
      expect(parsePythonSteps('')).toEqual([]);
      expect(parsePythonSteps('{}')).toEqual([]);
      expect(parsePythonSteps('[]')).toEqual([]);
    });
  });
});
