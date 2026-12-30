import { describe, expect, it } from 'vitest';
import { traceSync } from '../tracer';
import type { Step } from '../tracer';
import type { ConsoleEntry } from '../types';
import { consoleAtStep } from './consoleAtStep';

const entry = (text: string): ConsoleEntry => ({
  id: text,
  type: 'log',
  args: [text],
  timestamp: 0,
});
const entries = ['a', 'b'].map(entry);
const { steps } = traceSync("console.log('a');\nlet x = 1;\nconsole.log('b');\nx = 2;\nx = 3;");
const shown = (index: number, all = entries, of: readonly Step[] = steps, done = false) =>
  consoleAtStep(all, { running: false, steps: of, index, done }).map(({ id }) => id);

describe('consoleAtStep', () => {
  it('shows what was printed up to the step', () => {
    const printsB = steps.findIndex(({ consoleLength }) => consoleLength === 2);
    expect(shown(0)).toEqual([]);
    expect(shown(printsB - 1)).toEqual(['a']);
    expect(shown(printsB)).toEqual(['a', 'b']);
  });

  it('shows what came after the last step at the last step only', () => {
    const withError = [...entries, entry('Uncaught Error')];
    expect(shown(steps.length - 2, withError)).toEqual(['a', 'b']);
    expect(shown(steps.length - 1, withError)).toEqual(['a', 'b', 'Uncaught Error']);
  });

  it('shows nothing while the run is going, and everything when it left no steps', () => {
    expect(consoleAtStep(entries, { running: true, steps: [], index: 0, done: false })).toEqual([]);
    expect(shown(0, entries, [])).toEqual(['a', 'b']);
  });

  it('waits for the last answer in Python, whose steps don’t record printing', () => {
    const python = steps.map((step): Step => ({ ...step, lineIsNext: true, consoleLength: 0 }));
    expect(shown(python.length - 1, entries, python)).toEqual([]);
    expect(shown(1, entries, python, true)).toEqual(['a', 'b']);
  });
});
