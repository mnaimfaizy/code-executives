import { describe, expect, it } from 'vitest';
import { startTrace, traceSync, type Step, type TraceOptions } from '../../tracer';
import { pythonSupported, runPython } from '../../instrumentation/pythonForTests';
import { examples } from '../../utils/examples';
import { MAX_NARRATED, narrateStep } from './narrateStep';

/** What every step says after its "Step 1 of 9, " */
const lines = (steps: readonly Step[]): string[] =>
  steps.map((_, i) => narrateStep(steps, i).replace(/^Step \d+ of \d+, /, ''));

const narrate = (code: string, options?: TraceOptions): string[] =>
  lines(traceSync(code, options).steps);

const narrateAll = async (code: string): Promise<string[]> =>
  lines((await startTrace(code).finished).steps);

describe('narrateStep', () => {
  it('says where the step is, its line, and what it changed', () => {
    const { steps } = traceSync('const a = [1];\nconst b = a;');
    expect(steps.map((_, i) => narrateStep(steps, i))).toEqual([
      'Step 1 of 3, line 1: the run starts.',
      'Step 2 of 3, line 1: a in global points to new Array #o1.',
      'Step 3 of 3, line 2: b in global points to Array #o1.',
    ]);
  });

  it('says nothing without a step', () => {
    expect(narrateStep([], 0)).toBe('');
    expect(narrateStep(traceSync('let a = 1;').steps, 99)).toBe('');
  });

  it('says a call, what it returns to, and the Console', () => {
    expect(
      narrate(`function add(x, y) {
  const sum = x + y;
  return sum;
}
const r = add(1, 2);
console.log(r);`)
    ).toEqual([
      'line 5: the run starts.',
      'line 5: add(1, 2) is called.',
      'line 2: sum in add(1, 2) is 3.',
      'line 3: add(1, 2) returns.',
      'line 5: r in global is 3.',
      'line 6: the Console gets a new line.',
    ]);
  });

  it('says what changed inside an object, and that a slot is gone', () => {
    expect(
      narrate(`const user = { name: 'Ada', age: 1 };
const list = [1, 2];
user.age = 2;
delete user.name;
list.shift();
let same = 1;
same = 1;`).slice(3)
    ).toEqual([
      'line 3: age in Object #o1 is 2.',
      'line 4: Object #o1 lost a slot.',
      'line 5: [0] in Array #o2 is 2; Array #o2 lost a slot.',
      'line 6: same in global is 1.',
      'line 7: no change to show.',
    ]);
  });

  it('says that a scope stays when its frame goes', () => {
    expect(
      narrate(`function counter() {
  let count = 0;
  return () => ++count;
}
const next = counter();
next();`).slice(4)
    ).toEqual([
      'line 5: next in global points to new ƒ anonymous #o2; counter() scope #f1 stays on the heap.',
      'line 6: anonymous() is called.',
      'line 3: count in counter() scope #f1 is 1; anonymous() returns.',
      'line 6: no change to show.',
    ]);
  });

  it('follows callbacks through the queues, and an async function over its await', async () => {
    expect(
      await narrateAll(`setTimeout(function late() {}, 50);
Promise.resolve(1).then(function first() {});
async function wait() {
  await null;
  console.log('on');
}
wait();`)
    ).toEqual([
      'line 1: the run starts.',
      'line 1: a timer of 50 ms is set for late.',
      'line 2: first joins the microtask queue.',
      'line 7: wait() is called.',
      'line 4: wait() leaves the call stack; wait joins the microtask queue.',
      'line 7: no change to show.',
      'line 7: the script ends and the call stack is empty.',
      'line 2: the microtask first starts; first() is called.',
      'line 2: first() returns.',
      'line 4: wait continues after its await.',
      'line 5: the Console gets a new line; wait() returns.',
      'line 1: the task late starts; late() is called.',
      'line 1: late() returns.',
    ]);
  });

  it('says that a timer is cleared', async () => {
    const said = await narrateAll('const t = setTimeout(function f() {}, 9);\nclearTimeout(t);');
    expect(said.at(-1)).toBe('line 2: f leaves the timers.');
  });

  it('stays one line when a step changes a lot', () => {
    const said = narrate('let a, b, c, d, e, f;\n[a, b, c, d, e, f] = [1, 2, 3, 4, 5, 6];').at(-1);
    expect(said).toMatch(/d in global is 4; and 2 more changes\.$/);
    expect(said?.split(';')).toHaveLength(MAX_NARRATED + 1);
  });

  it('says how much of a large object is not recorded', () => {
    const said = narrate('const list = [1, 2];\nlist.push(3, 4);', { maxSlots: 2 }).at(-1);
    expect(said).toBe('line 2: Array #o1 has 2 more than a step records.');
  });

  it.each(examples.filter((e) => e.language === 'javascript').map((e) => [e.id, e.code]))(
    'has one plain line for every step of the example %s',
    async (_, code) => {
      const said = await narrateAll(code);
      expect(said.length).toBeGreaterThan(0);
      for (const line of said) {
        expect(line).toMatch(/^line \d+: .+\.$/);
        expect(line).not.toMatch(/\n|undefined|not shown|\bnull (is|joins|leaves)/);
      }
    }
  );
});

describe.skipIf(!pythonSupported)('narrateStep, Python', () => {
  it('names the line about to run, since the changes are those of the line before it', () => {
    expect(
      lines(
        runPython(`a = [1]
b = a
def add(x, y):
    return x + y
r = add(1, 2)
a.append(r)
print(r)`).steps
      )
    ).toEqual([
      'about to run line 1: the run starts.',
      'about to run line 2: a in global points to new list #o1.',
      'about to run line 3: b in global points to list #o1.',
      'about to run line 5: no change to show.',
      'about to run line 4: add is called; x in add is 1; y in add is 2.',
      'about to run line 6: add leaves the call stack; r in global is 3.',
      'about to run line 7: [1] in list #o1 is 3.',
    ]);
  });

  it('tells two functions called at one depth apart, where frames share an id', () => {
    const said = lines(
      runPython(`def one():
    return 1
def two():
    return 2
x = one() + two()`).steps
    );
    expect(said.slice(3)).toEqual([
      'about to run line 2: one is called.',
      'about to run line 4: one leaves the call stack; two is called.',
    ]);
  });
});
