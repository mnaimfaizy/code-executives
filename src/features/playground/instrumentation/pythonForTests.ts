/**
 * Test support: runs the tracing wrapper on the machine's own `python3`, as Pyodide does in the
 * browser. `sys.monitoring` needs Python 3.12: skip what uses this where `python3` is older or
 * missing. 3.12.7 and earlier also show the settrace fault.
 */

import { spawnSync } from 'node:child_process';
import type { PythonCheckReport } from '../exercises/types';
import { parsePythonSteps, wrapPythonCodeWithTrace } from './PythonInstrumenter';

export const pythonSupported =
  spawnSync('python3', ['-c', 'import sys; sys.monitoring'], { encoding: 'utf8' }).status === 0;

/** Runs a wrapper, and says what it printed and what it left in the globals named. */
function runWrapper(wrapper: string, globals: string[]) {
  const source = `${wrapper}
print(${globals.map((name) => `'@@' + ${name}`).join(', ')}, sep='')`;
  // From stdin: with -c the wrapper would be named <string>, which counts as user code.
  // The timeout ends a program the step limit failed to stop; its output then has no @@.
  // Python 3.14 warns about a `continue` in `finally`, which a program of a test has on purpose.
  const { stdout, stderr } = spawnSync('python3', ['-W', 'ignore::SyntaxWarning', '-'], {
    input: source,
    encoding: 'utf8',
    timeout: 4_000,
  });
  const [printed, ...left] = stdout.split('@@');
  return { printed: printed.trim(), stderr, left };
}

export function runPython(code: string, maxSteps?: number) {
  const { printed, stderr, left } = runWrapper(wrapPythonCodeWithTrace(code, maxSteps), [
    '_instrumentation_result',
    '_instrumentation_outcome',
  ]);
  const [json = '', outcome = 'never ended'] = left;
  return { printed, stderr, steps: parsePythonSteps(json), outcome: outcome.trim() };
}

/** The `run` argument of `runPythonChecks`, on the machine's own Python. */
export async function runCheckInPython(wrappedCode: string): Promise<PythonCheckReport> {
  const { stderr, left } = runWrapper(wrappedCode, ['_check_report']);
  if (left.length === 0) return { status: 'unavailable', message: stderr || 'never ended' };
  return JSON.parse(left[0]) as PythonCheckReport;
}
