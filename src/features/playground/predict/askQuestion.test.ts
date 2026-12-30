import { describe, expect, it } from 'vitest';
import {
  BETWEEN_MACROTASKS_CODE,
  NESTED_PROMISES_CODE,
} from '../../javascript/utils/sectionSampleCode';
import { pythonSupported, runPython } from '../instrumentation/pythonForTests';
import { startTrace } from '../tracer';
import { examples, type Example } from '../utils/examples';
import {
  askQuestion,
  askQuestions,
  isAsked,
  MAX_CHOICES,
  MIN_CHOICES,
  type AskableRun,
  type AskResult,
} from './askQuestion';
import type { PredictQuestion } from './types';

async function runJavaScript(code: string): Promise<AskableRun> {
  const run = startTrace(code);
  const trace = await run.finished;
  return { code, trace, printed: run.console };
}

async function runExample({ language, code }: Example): Promise<AskableRun> {
  if (language !== 'python') return runJavaScript(code);
  const { steps } = runPython(code);
  return { code, trace: { steps }, printed: [] };
}

/** Every question the examples ask, as the learner meets it: what they ask, and the answer */
const SHIPPED: Record<string, [prompt: string, answer: string][]> = {
  'stack-heap-story': [
    [
      'Line 10 is next: `bob = null;`. What does `ada.friends[0]` hold after it?',
      "{ name: 'Bob', friends: [] }",
    ],
  ],
  'event-loop-story': [
    ['What does the Console print next?', 'script end'],
    ['Which callback runs next?', 'onResolved'],
    ['Which callback runs next?', 'main'],
  ],
  'call-stack-recursion-story': [
    [
      'Line 3 is next: `const rest = factorial(n - 1);`. What does `rest` in `factorial(3)` hold after it?',
      '2',
    ],
  ],
  'array-sort': [
    [
      'Line 10 is next: `arr[j] = arr[j + 1];`. What does `arr` hold after it?',
      '[34, 34, 25, 12, 22, 11, 90]',
    ],
  ],
  'closure-demo': [
    ['Line 6 is next: `count++;`. What does `count` hold after it?', '2'],
    ['Line 6 is next: `count++;`. What does `count` hold after it?', '11'],
  ],
  'python-data-structures': [
    [
      'Line 7 is next: `fruits.insert(1, "avocado")`. What does `fruits` hold after it?',
      "['apple', 'avocado', 'banana', 'cherry', 'date']",
    ],
  ],
  'python-aliasing': [
    [
      'Line 3 is next: `items.append(item)`. What does `shopping` hold after it?',
      "['milk', 'eggs', 'bread']",
    ],
  ],
};

const asking = examples.filter((example) => example.questions);

describe('the questions of the examples', () => {
  it('are the ones listed here', () => {
    expect(asking.map(({ id }) => id).sort()).toEqual(Object.keys(SHIPPED).sort());
  });

  for (const example of asking) {
    describe.skipIf(example.language === 'python' && !pythonSupported)(example.id, () => {
      it('fit its run, and ask and answer what they are meant to', async () => {
        const run = await runExample(example);
        const results = example.questions!.map((question) => askQuestion(question, run));
        expect(results.filter((result) => !isAsked(result))).toEqual([]);
        const asked = results.filter(isAsked);
        expect(asked.map(({ prompt, answer }) => [prompt, answer])).toEqual(SHIPPED[example.id]);
        for (const { choices, answer, outcome } of asked) {
          expect(choices).toContain(answer);
          expect(new Set(choices).size).toBe(choices.length);
          expect(choices.length).toBeGreaterThanOrEqual(MIN_CHOICES);
          expect(choices.length).toBeLessThanOrEqual(MAX_CHOICES);
          expect(outcome).toContain(`\`${answer}\``);
        }
      });

      it('leave a step between them, where the learner sees what became of the last one', () => {
        const steps = example.questions!.map(({ step }) => step);
        for (let i = 1; i < steps.length; i++) {
          expect(steps[i] - steps[i - 1]).toBeGreaterThanOrEqual(2);
        }
      });

      it('are not answered by a comment in the code', () => {
        const comments = example.code.match(/(\/\/|#).*$/gm)?.join('\n') ?? '';
        for (const [, answer] of SHIPPED[example.id]) {
          expect(comments).not.toMatch(
            new RegExp(`(^|\\W)${answer.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\W|$)`, 'm')
          );
        }
      });
    });
  }
});

describe('a question its run cannot answer reliably', () => {
  const reason = (result: AskResult): string => (isAsked(result) ? 'asked' : result.misfit);
  const prints = (step: number): PredictQuestion => ({ kind: 'prints', step, wrong: ['a', 'b'] });
  const holds = (step: number, name: string, wrong = ['a', 'b']): PredictQuestion => ({
    kind: 'holds',
    step,
    name,
    wrong,
  });

  it('is refused at the first step and past the last, which have no step to stop before', async () => {
    const run = await runJavaScript('const a = 1;');
    const past = run.trace.steps.length + 1;
    expect(reason(askQuestion(holds(1, 'a'), run))).toMatch(/no such step/);
    expect(reason(askQuestion(holds(past, 'a'), run))).toMatch(/no such step/);
  });

  it('is refused where one step prints twice, or nothing', async () => {
    const run = await runJavaScript('[1, 2].forEach(console.log);\nlet b = 1;');
    const twice = run.trace.steps.findIndex(({ consoleLength }) => consoleLength === 2) + 1;
    expect(reason(askQuestion(prints(twice), run))).toMatch(/prints 2 entries/);
    expect(reason(askQuestion(prints(twice + 1), run))).toMatch(/prints 0 entries/);
  });

  it.skipIf(!pythonSupported)('is refused for what Python prints, which no step records', () => {
    const code = 'print("a")\nprint("b")\nprint("c")';
    const run = { code, trace: { steps: runPython(code).steps }, printed: ['a', 'b', 'c'] };
    expect(reason(askQuestion(prints(2), run))).toMatch(/prints 0 entries/);
  });

  it('is refused where the callback that runs is never drawn as waiting', async () => {
    const run = await runJavaScript(NESTED_PROMISES_CODE);
    const reasons = run.trace.steps.map((_, i) =>
      reason(askQuestion({ kind: 'callback', step: i + 1 }, run))
    );
    expect(reasons).toContain('the callback that runs is not drawn first in its queue');
    expect(reasons).not.toContain('asked');
  });

  it('is refused where two waiting callbacks go by one name', async () => {
    const run = await runJavaScript(BETWEEN_MACROTASKS_CODE);
    const step = run.trace.steps.findIndex(({ entryId }) => entryId !== undefined) + 1;
    expect(reason(askQuestion({ kind: 'callback', step }, run))).toMatch(/choices are the same/);
  });

  it('is refused where the queues are approximate', async () => {
    const eventLoop = examples.find(({ id }) => id === 'event-loop-story')!;
    const run = await runExample(eventLoop);
    const approximate = { ...run, trace: { ...run.trace, queuesApproximate: true as const } };
    expect(reason(askQuestion({ kind: 'callback', step: 10 }, run))).toBe('asked');
    expect(reason(askQuestion({ kind: 'callback', step: 10 }, approximate))).toMatch(/approximate/);
  });

  it('is refused for a value that can’t be written in full', async () => {
    const run = await runJavaScript(
      "const long = 'x'.repeat(60);\nconst self = {};\nself.me = self;\nconst map = new Map();"
    );
    const last = run.trace.steps.length;
    for (const name of ['long', 'self', 'map', 'nothing', 'self.nothing', 'a + b']) {
      expect(reason(askQuestion(holds(last, name), run)), name).not.toBe('asked');
    }
  });

  it('is refused with too few or too many choices, or the answer among the wrong ones', async () => {
    const run = await runJavaScript('const a = 1;');
    const last = run.trace.steps.length;
    expect(reason(askQuestion(holds(last, 'a', ['2']), run))).toMatch(/2 choices/);
    expect(reason(askQuestion(holds(last, 'a', ['2', '3', '4', '5', '6']), run))).toMatch(
      /6 choices/
    );
    expect(reason(askQuestion(holds(last, 'a', ['1', '2']), run))).toMatch(/choices are the same/);
    expect(reason(askQuestion(holds(last, 'a', ['2', '3']), run))).toBe('asked');
  });

  it('is left out of the run, and the others are asked in the order of their steps', async () => {
    const run = await runJavaScript('const a = 1;\nconst b = 2;\nconst c = 3;');
    const asked = askQuestions([holds(4, 'c'), holds(99, 'a'), holds(2, 'a')], run);
    expect(asked.map(({ answer }) => answer)).toEqual(['1', '3']);
  });
});
