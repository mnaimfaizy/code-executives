/**
 * The worker's side of a Python run: loads Pyodide, runs what the page sends, and reports.
 *
 * It takes the worker's scope and the loader as arguments, so tests run it without a worker
 * and without Pyodide. `pythonWorker.ts` is the worker itself.
 *
 * Nothing here can end a run that does not end: while Python runs, this thread hears nothing.
 * The page does that by terminating the worker (`pythonRuntime.ts`).
 */

import { MAX_CONSOLE_ENTRIES, sanitizeOutput } from '../utils/sanitize';
import type { PythonRunMessage, PythonWorkerMessage } from './pythonProtocol';

/** Pyodide's interface (minimal typing for what is used) */
export interface PyodideInstance {
  runPythonAsync: (code: string) => Promise<unknown>;
  setStdout: (options: { batched: (msg: string) => void }) => void;
  setStderr: (options: { batched: (msg: string) => void }) => void;
  globals: { get: (name: string) => unknown };
}

/** The part of a worker's global scope that is used */
export interface PythonWorkerScope {
  postMessage: (message: PythonWorkerMessage) => void;
  onmessage: ((event: MessageEvent<PythonRunMessage>) => void) | null;
}

/**
 * Runs before the learner's code: blocks modules that reach the network or start processes,
 * and `input()`. A worker cannot ask the learner for a line and wait for it.
 */
export const PYTHON_PREAMBLE = `
import sys

# Block network-related modules
class _BlockedModule:
    # Not '__main__', or a trace would draw it as an object of the learner's own class
    __module__ = 'playground'
    def __getattr__(self, name):
        raise ImportError("Network access is blocked in the sandbox for security")

for _mod_name in ('urllib', 'urllib.request', 'http', 'http.client', 'socket', 'requests', 'httpx', 'aiohttp'):
    sys.modules[_mod_name] = _BlockedModule()

# Block os.system, subprocess, and other dangerous functions
import os as _os
_os.system = lambda *a, **kw: (_ for _ in ()).throw(PermissionError("os.system is blocked in the sandbox"))
_os.popen = lambda *a, **kw: (_ for _ in ()).throw(PermissionError("os.popen is blocked in the sandbox"))
sys.modules['subprocess'] = _BlockedModule()
del _mod_name, _BlockedModule

import builtins as _builtins
def _no_input(prompt=''):
    raise RuntimeError("input() does not work in the Playground. Give the variable a value in the code instead.")
_builtins.input = _no_input
del _builtins, _no_input
`;

const messageOf = (err: unknown): string =>
  err instanceof Error ? err.message : 'Unknown Python execution error';

/** Loads Pyodide, says `ready`, then answers each `run` message with its output and a `done`. */
export async function servePython(
  scope: PythonWorkerScope,
  load: () => Promise<PyodideInstance>
): Promise<void> {
  let pyodide: PyodideInstance;
  try {
    pyodide = await load();
  } catch (err) {
    scope.postMessage({ type: 'load-error', message: messageOf(err) });
    return;
  }

  const run = async ({ runId, code, traced, check }: PythonRunMessage): Promise<void> => {
    // Printing in an endless loop must not flood the page: past the Console's limit, lines
    // are dropped here
    let printed = 0;
    const send =
      (stream: 'stdout' | 'stderr') =>
      (text: string): void => {
        if (++printed > MAX_CONSOLE_ENTRIES) return;
        scope.postMessage({ type: 'output', runId, stream, text: sanitizeOutput(text) });
      };
    pyodide.setStdout({ batched: send('stdout') });
    pyodide.setStderr({ batched: send('stderr') });

    try {
      await pyodide.runPythonAsync(PYTHON_PREAMBLE);
      await pyodide.runPythonAsync(code);
    } catch (err) {
      scope.postMessage({ type: 'done', runId, error: messageOf(err) });
      return;
    }
    scope.postMessage({
      type: 'done',
      runId,
      ...(traced
        ? {
            recording: {
              records: String(pyodide.globals.get('_instrumentation_result')),
              outcome:
                pyodide.globals.get('_instrumentation_outcome') === 'step-limit'
                  ? 'step-limit'
                  : 'completed',
            },
          }
        : {}),
      ...(check ? { check: String(pyodide.globals.get('_check_report')) } : {}),
    });
  };

  scope.onmessage = (event) => {
    if (event.data?.type === 'run') void run(event.data);
  };
  scope.postMessage({ type: 'ready' });
}
