/**
 * Test support: runs the tracing wrapper on the machine's own `python3`, as Pyodide does in the
 * browser. `sys.monitoring` needs Python 3.12: skip what uses this where `python3` is older or
 * missing. 3.12.7 and earlier also show the settrace fault.
 */

import { spawnSync } from 'node:child_process';
import { parsePythonSteps, wrapPythonCodeWithTrace } from './PythonInstrumenter';

export const pythonSupported =
  spawnSync('python3', ['-c', 'import sys; sys.monitoring'], { encoding: 'utf8' }).status === 0;

export function runPython(code: string, maxSteps?: number) {
  const source = `${wrapPythonCodeWithTrace(code, maxSteps)}
print('@@' + _instrumentation_result + '@@' + _instrumentation_outcome)`;
  // From stdin: with -c the wrapper would be named <string>, which counts as user code.
  // The timeout ends a program the step limit failed to stop; its output then has no @@.
  // Python 3.14 warns about a `continue` in `finally`, which a program of a test has on purpose.
  const { stdout, stderr } = spawnSync('python3', ['-W', 'ignore::SyntaxWarning', '-'], {
    input: source,
    encoding: 'utf8',
    timeout: 4_000,
  });
  const [printed, json = '', outcome = 'never ended'] = stdout.split('@@');
  return {
    printed: printed.trim(),
    stderr,
    steps: parsePythonSteps(json),
    outcome: outcome.trim(),
  };
}
