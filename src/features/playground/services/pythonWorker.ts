/**
 * The worker Python runs in, off the page's thread: a loop that does not end cannot freeze
 * the page, and the page can end it (`pythonRuntime.ts`).
 *
 * Pyodide is not bundled. It is about 11 MB, loaded from the approved CDN when the learner
 * first runs Python.
 */

import { PYODIDE_INDEX_URL } from './pythonProtocol';
import { servePython, type PyodideInstance, type PythonWorkerScope } from './pythonRunner';

interface PyodideModule {
  loadPyodide: (options: { indexURL: string }) => Promise<PyodideInstance>;
}

async function load(): Promise<PyodideInstance> {
  let pyodideModule: PyodideModule;
  try {
    pyodideModule = (await import(
      /* @vite-ignore */ `${PYODIDE_INDEX_URL}pyodide.mjs`
    )) as PyodideModule;
  } catch {
    throw new Error('Failed to load Pyodide from CDN. Check your network connection.');
  }
  return pyodideModule.loadPyodide({ indexURL: PYODIDE_INDEX_URL });
}

// The page's types describe `self` as a window; here it is the worker's own scope
void servePython(self as unknown as PythonWorkerScope, load);
