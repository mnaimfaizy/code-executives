/**
 * What the page and the Python worker say to each other. Plain data: it crosses `postMessage`.
 */

import type { TraceOutcome } from '../tracer';

/** The approved source of Pyodide: jsdelivr, at one pinned version (Python 3.12.7) */
export const PYODIDE_INDEX_URL = 'https://cdn.jsdelivr.net/pyodide/v0.27.7/full/';

/** Page → worker. The worker loads Pyodide by itself as soon as it starts. */
export interface PythonRunMessage {
  type: 'run';
  runId: number;
  /** The Python to run: the learner's own code, or the tracing wrapper around it */
  code: string;
  /** True when `code` is the tracing wrapper, so the worker sends back what it recorded */
  traced: boolean;
  /** True when `code` is the wrapper of an exercise's check, so the worker sends back its report */
  check?: boolean;
}

/** What the tracing wrapper recorded, still as the JSON it wrote */
export interface PythonRecording {
  /** For `parsePythonSteps` */
  records: string;
  outcome: TraceOutcome;
}

/** Worker → page. `check` is a `PythonCheckReport`, still as the JSON the wrapper wrote. */
export type PythonWorkerMessage =
  /** Pyodide is loaded: the worker can take a run */
  | { type: 'ready' }
  | { type: 'load-error'; message: string }
  /** One printed line, sent as it is printed so that it survives a run that is stopped */
  | { type: 'output'; runId: number; stream: 'stdout' | 'stderr'; text: string }
  | { type: 'done'; runId: number; error?: string; recording?: PythonRecording; check?: string };
