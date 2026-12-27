import { describe, it, expect } from 'vitest';
import { getReachable, getReferences } from '../../../shared/snapshot';
import { DEFAULT_MAX_STEPS, MAX_HEAP_OBJECTS } from '../tracer';
import type { Step } from '../tracer';
import { codeTemplates } from '../utils/codeTemplates';
import { examples } from '../utils/examples';
import { wrapPythonCodeWithTrace, parsePythonSteps } from './PythonInstrumenter';
import { pythonSupported, runPython as run } from './pythonForTests';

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
      expect(wrapped).toContain('filename == _TRACE_FILE');
    });

    it('captures local variables', () => {
      const wrapped = wrapPythonCodeWithTrace('x = 1');
      expect(wrapped).toContain('f_locals');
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

    it("has the JavaScript tracer's step limit", () => {
      expect(wrapPythonCodeWithTrace('x = 1')).toContain(`_MAX_STEPS = ${DEFAULT_MAX_STEPS}\n`);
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

  describe.skipIf(!pythonSupported)('the wrapper, run by Python', () => {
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

    describe('heap objects', () => {
      const last = (steps: Step[]) => steps[steps.length - 1].snapshot;
      const slotsOf = (step: Step['snapshot'], name: string) => {
        const refId = step.frames[0].slots.find((slot) => slot.name === name)?.refId;
        return step.objects.find((object) => object.id === refId)?.slots;
      };

      it('draws two names for one list as two references to one object, and a copy apart', () => {
        const { steps } = run('a = [1, 2]\nb = a\nc = a.copy()\nb.append(3)\nprint(a)');
        const { frames, objects } = last(steps);
        expect(frames[0].slots).toEqual([
          { name: 'a', refId: 'o1' },
          { name: 'b', refId: 'o1' },
          { name: 'c', refId: 'o2' },
        ]);
        expect(objects).toEqual([
          {
            id: 'o1',
            label: 'list',
            kind: 'array',
            state: 'live',
            slots: [
              { name: '0', value: '1' },
              { name: '1', value: '2' },
              { name: '2', value: '3' },
            ],
          },
          {
            id: 'o2',
            label: 'list',
            kind: 'array',
            state: 'live',
            slots: [
              { name: '0', value: '1' },
              { name: '1', value: '2' },
            ],
          },
        ]);
        // The change made through b is one change to one object
        expect(steps[steps.length - 1].focus).toEqual(['o1.2']);
        expect(steps[2].focus).toEqual(['frame-0.b']);
      });

      it('sees a list that a function was passed as the same list, and what it does to it', () => {
        const { steps } = run('def add(items):\n  items.append(1)\n  x = 0\nmine = []\nadd(mine)');
        const { frames, objects } = last(steps);
        expect(frames.map((frame) => frame.name)).toEqual(['global', 'add']);
        const at = (frame: number, name: string) =>
          frames[frame].slots.find((slot) => slot.name === name)?.refId;
        expect(at(0, 'mine')).toBe(at(1, 'items'));
        expect(objects).toHaveLength(1);
        expect(objects[0].slots).toEqual([{ name: '0', value: '1' }]);
      });

      it('sees a waiting frame change when the running one rebinds its variable', () => {
        const { steps } = run(
          'def outer():\n  n = 1\n  def inner():\n    nonlocal n\n    n = 2\n    return 0\n  inner()\ng = 1\ndef f():\n  global g\n  g = [5]\n  return 0\nouter()\nf()'
        );
        const inInner = steps.filter((s) => s.snapshot.frames.some((f) => f.name === 'inner'));
        const outerN = inInner.map(
          (s) => s.snapshot.frames[1].slots.find((slot) => slot.name === 'n')?.value
        );
        expect(outerN).toEqual(['1', '2']);
        expect(slotsOf(last(steps), 'g')).toEqual([{ name: '0', value: '5' }]);
      });

      it('draws instances with their attributes, and a cycle once', () => {
        const { steps } = run(
          'class Node:\n  def __init__(self, v):\n    self.v = v\n    self.next = self\nn = Node(7)\nx = 1'
        );
        expect(last(steps).objects).toEqual([
          {
            id: 'o1',
            label: 'Node',
            kind: 'object',
            state: 'live',
            slots: [
              { name: 'v', value: '7' },
              { name: 'next', refId: 'o1' },
            ],
          },
        ]);
      });

      it.each([
        ['a dict', "{'k': [1], 5: None, (0, 1): 'g'}", 'dict', ["'k'", '5', '(0, 1)']],
        ['a tuple', '(1, [2])', 'tuple', ['0', '1']],
        ['a set', '{4}', 'set', ['0']],
        ['a deque', '__import__("collections").deque([1])', 'deque', ['0']],
        ['an error', "ValueError('bad')", 'ValueError', ['args[0]']],
        [
          'a named tuple',
          '__import__("collections").namedtuple("P", "x y")(1, 2)',
          'P',
          ['x', 'y'],
        ],
        [
          'two long keys that are cut to the same text',
          "{'the same start 1': 1, 'the same start 2': 2}",
          'dict',
          ["'the same sta…'", "'the same sta…' [1]"],
        ],
      ])('draws %s', (_, code, label, names) => {
        const { objects } = last(run(`v = ${code}\nx = 1`).steps);
        expect(objects[0].label).toBe(label);
        expect(objects[0].slots.map((slot) => slot.name)).toEqual(names);
      });

      it('reads an enum member, also while it is being made', () => {
        const { stderr, steps } = run(`import enum
def look(member):
  return 0
class Size(enum.Enum):
  SMALL = 1
  def __new__(cls, n):
    self = object.__new__(cls)
    look(self)
    self._value_ = n
    return self
size = Size.SMALL
x = 1`);
        expect(stderr).toBe('');
        const making = steps.flatMap(({ snapshot }) => snapshot.frames.flatMap((f) => f.slots));
        expect(making).toContainEqual({ name: 'member', value: '<Size>' });
        expect(last(steps).frames[0].slots).toContainEqual({ name: 'size', value: 'Size.SMALL' });
      });

      it('draws __slots__, named attributes and all', () => {
        const { steps } = run(
          "class P:\n  __slots__ = ('x', 'unset')\n  def __init__(self): self.x = 1\np = P()\ny = 1"
        );
        expect(slotsOf(last(steps), 'p')).toEqual([{ name: 'x', value: '1' }]);
      });

      it('writes plain values in the slot, the way Python does', () => {
        const values = {
          name: "'Ada'",
          quote: '"it\'s"',
          whole: '1.0',
          odd: "float('nan')",
          done: 'True',
          nothing: 'None',
          long: "'x' * 100",
          huge: '10 ** 5000',
        };
        const { steps } = run(
          `${Object.entries(values)
            .map(([name, value]) => `${name} = ${value}`)
            .join('\n')}\nlast = 1`
        );
        const { frames, objects } = last(steps);
        expect(objects).toEqual([]);
        expect(Object.fromEntries(frames[0].slots.map((s) => [s.name, s.value]))).toEqual({
          name: "'Ada'",
          quote: '"it\'s"',
          whole: '1.0',
          odd: 'nan',
          done: 'True',
          nothing: 'None',
          long: `'${'x'.repeat(40)}…'`,
          huge: '<int of 16610 bits>',
        });
      });

      it('lets an object go once nothing reaches it, and never gives its id to another', () => {
        const { steps } = run(
          'rows = []\nfor i in range(6):\n  tmp = [i]\n  tmp = None\nprint("end")'
        );
        const contents = new Map<string, Set<string>>();
        for (const { snapshot } of steps) {
          for (const { id, slots } of snapshot.objects) {
            if (slots.length === 0) continue;
            contents.set(id, (contents.get(id) ?? new Set()).add(String(slots[0].value)));
          }
        }
        expect(contents.size).toBe(6);
        for (const seen of contents.values()) expect(seen.size).toBe(1);
        expect(last(steps).objects.map((object) => object.label)).toEqual(['list']);
      });

      it('does not change what the program does or prints', () => {
        const { printed, stderr } = run(`import sys, weakref
class Loud:
  def __init__(self): self.items = [1]
  def __del__(self): print('gone')
  def __str__(self): print('str'); return ''
  def __repr__(self): print('repr'); return ''
  def __getattribute__(self, name): print('get'); return object.__getattribute__(self, name)
  @property
  def total(self): print('total')
a = Loud()
b = a
ref = weakref.ref(a)
del a
print(ref() is b)
b = None
print(ref())
shared = []
again = shared
print(sys.getrefcount(shared))`);
        expect(stderr).toBe('');
        expect(printed.split('\n')).toEqual(['True', 'gone', 'None', '3']);
      });

      it('stops at the limits of a trace, with the step marked', () => {
        const { steps } = run('big = list(range(50))\nrows = [[n] for n in range(100)]\nx = 1');
        const { objects } = last(steps);
        expect(slotsOf(last(steps), 'big')).toHaveLength(21);
        expect(slotsOf(last(steps), 'big')?.[20]).toEqual({ name: '…', value: '+30 more' });
        expect(objects.length).toBeLessThanOrEqual(MAX_HEAP_OBJECTS);
        expect(steps[steps.length - 1].truncated).toBe(false);

        const wide = run('m = [[[j] for j in range(20)] for i in range(20)]\nx = 1').steps;
        expect(last(wide).objects).toHaveLength(MAX_HEAP_OBJECTS);
        expect(wide[wide.length - 1].truncated).toBe(true);
      });

      it.each([
        ['the Python template', codeTemplates.python],
        ...examples
          .filter((example) => example.language === 'python')
          .map((example) => [example.id, example.code]),
      ])('records %s with every reference landing on something drawn', (_, code) => {
        const { steps, stderr, outcome } = run(code);
        expect(stderr).toBe('');
        expect(outcome).toBe('completed');
        expect(last(steps).objects.length).toBeGreaterThan(0);
        for (const { snapshot, truncated } of steps) {
          expect(truncated).toBe(false);
          const ids = new Set(snapshot.objects.map((object) => object.id));
          for (const reference of getReferences(snapshot)) expect(ids).toContain(reference.to);
          expect(getReachable(snapshot)).toEqual(ids);
        }
      });
    });

    describe('the step limit', () => {
      it('stops the run, not only the recording, and keeps the steps so far', () => {
        const { printed, stderr, steps, outcome } = run(
          'print("start")\nn = 0\nwhile n < 5000:\n  n += 1\nprint("end")'
        );
        expect(outcome).toBe('step-limit');
        expect(steps).toHaveLength(DEFAULT_MAX_STEPS);
        expect(printed).toBe('start');
        // The stop is not an error of the learner's
        expect(stderr).toBe('');
      });

      it('leaves a program that takes exactly the limit alone', () => {
        const three = 'a = 1\nb = 2\nprint(a + b)';
        expect(run(three, 3)).toMatchObject({ printed: '3', outcome: 'completed' });
        expect(run(three, 2)).toMatchObject({ printed: '', outcome: 'step-limit' });
      });

      it.each([
        ['with a body', 'n = 0\nwhile True:\n  n += 1'],
        ['on one line', 'while True: pass'],
        ['inside a function', 'def f():\n  while True: pass\nf()'],
        ['in a comprehension', 'import itertools\nx = [n for n in itertools.count()]'],
      ])('stops an endless loop %s', (_, code) => {
        const { stderr, steps, outcome } = run(code, 50);
        expect(outcome).toBe('step-limit');
        expect(steps).toHaveLength(50);
        expect(stderr).toBe('');
      });

      it.each([
        ['except', 'while True:\n  try:\n    n = 1\n  except BaseException:\n    pass'],
        ['a bare except on one line', 'while True:\n  try: n = 1\n  except: pass'],
        ['finally', 'while True:\n  try:\n    n = 1\n  finally:\n    continue'],
        [
          'contextlib.suppress',
          'import contextlib\nwhile True:\n  with contextlib.suppress(BaseException): n = 1',
        ],
        [
          'a function the trace leaves out',
          'def _keep(f):\n  while True:\n    try:\n      f()\n    except BaseException:\n      pass\ndef f():\n  n = 1\n_keep(f)',
        ],
        [
          'an error of its own',
          'try:\n  while True: pass\nexcept BaseException:\n  raise ValueError("mine")',
        ],
        [
          'a generator that cleans up',
          'def g():\n  try:\n    while True: yield 1\n  finally:\n    print("closed")\nfor v in g(): pass',
        ],
      ])('cannot be swallowed by %s', (_, code) => {
        const { printed, stderr, outcome } = run(code, 50);
        expect({ printed, stderr, outcome }).toEqual({
          printed: '',
          stderr: '',
          outcome: 'step-limit',
        });
      });
    });

    it('still reports an error of the learner, and a run that ends by itself', () => {
      const { stderr, outcome } = run('x = 1\nx / 0');
      expect(stderr.trim()).toBe('Error: division by zero');
      expect(outcome).toBe('completed');
    });
  });

  describe('parsePythonSteps', () => {
    const frame = (id: string, name: string, slots: object[]) => ({ id, name, slots });
    /** What the wrapper records for: x = [1] / def add(a, b) / total = add(x, 2) */
    const recording = {
      entities: [
        frame('frame-0', 'global', []),
        frame('frame-0', 'global', [{ name: 'x', refId: 'o1' }]),
        {
          id: 'o1',
          label: 'list',
          kind: 'array',
          slots: [{ name: '0', value: '1' }],
          state: 'live',
        },
        frame('frame-1', 'add', [
          { name: 'a', refId: 'o1' },
          { name: 'b', value: '2' },
        ]),
        frame('frame-0', 'global', [
          { name: 'x', refId: 'o1' },
          { name: 'total', value: '3' },
        ]),
        { id: 'o1', label: 'list', kind: 'array', slots: [], state: 'live' },
      ],
      records: [
        { line: 1, frames: [0], objects: [], truncated: false },
        { line: 4, frames: [1], objects: [2], truncated: false },
        { line: 3, frames: [1, 3], objects: [2], truncated: false },
        { line: 5, frames: [4], objects: [5], truncated: true },
      ],
    };
    const steps = parsePythonSteps(JSON.stringify(recording));

    it('makes one statement step per record, with its line', () => {
      expect(steps.map((step) => step.line)).toEqual([1, 4, 3, 5]);
      expect(steps.every((step) => step.kind === 'statement')).toBe(true);
      expect(steps.map((step) => step.truncated)).toEqual([false, false, false, true]);
    });

    it('gives each step its frames and objects, and shares the ones that did not change', () => {
      expect(steps[2].snapshot.frames.map((f) => f.name)).toEqual(['global', 'add']);
      expect(steps[2].snapshot.objects.map((o) => o.id)).toEqual(['o1']);
      expect(steps[2].snapshot.objects[0]).toBe(steps[1].snapshot.objects[0]);
      expect(steps[3].snapshot.frames.map((f) => f.id)).toEqual(['frame-0']);
    });

    it('derives the focus from what changed since the previous step', () => {
      expect(steps[0].focus).toEqual(['frame-0']);
      expect(steps[1].focus).toEqual(['frame-0.x', 'o1']);
      expect(steps[2].focus).toEqual(['frame-1', 'frame-1.a', 'frame-1.b']);
      // The list lost its item: there is no slot left to point at
      expect(steps[3].focus).toEqual(['frame-0.total', 'o1']);
    });

    it('returns no steps for JSON that is invalid, empty or not a recording', () => {
      for (const json of ['not valid json', '', 'null', '{}', '[]', '{"records":[]}']) {
        expect(parsePythonSteps(json)).toEqual([]);
      }
    });
  });
});
