import { useState, useCallback, useEffect, useRef } from 'react';
import {
  createPythonRuntime,
  type PyodideLoadingState,
  type PythonRuntime,
} from '../services/pythonRuntime';
import type { ConsoleEntry, ConsoleEntryType } from '../types';
import { DEFAULT_EXECUTION_TIMEOUT_MS } from '../types';
import { DEFAULT_MAX_STEPS, type Trace } from '../tracer';
import { wrapPythonCodeWithTrace, parsePythonSteps } from '../instrumentation/PythonInstrumenter';
import type { PythonCheckReport } from '../exercises/types';
import { isTextContent, enforceEntryLimit } from '../utils/sanitize';

/** Maximum allowed code length (50 KB) */
const MAX_CODE_LENGTH = 50 * 1024;

/** Minimum interval between executions (ms) — rate limit */
const MIN_EXECUTION_INTERVAL_MS = 1_000;

/** What the Console says when the step limit stops a run: the JavaScript sandbox's words */
const STEP_LIMIT_NOTE = `Stopped after ${DEFAULT_MAX_STEPS.toLocaleString('en-US')} steps. The steps recorded so far are kept.`;

/** Result returned directly from run functions for immediate use by the caller */
export interface PyodideExecuteResult {
  error: string | null;
  /** The trace of a traced run, otherwise null */
  trace: Trace | null;
}

interface UsePyodideReturn {
  /** Execute Python code and return console entries */
  runPython: (code: string) => Promise<PyodideExecuteResult>;
  /** Execute Python code with instrumentation (sys.monitoring) */
  runPythonInstrumented: (
    code: string,
    /** `rateLimit: false` is for a run a control in the page starts on its own */
    options?: { rateLimit?: boolean }
  ) => Promise<PyodideExecuteResult>;
  /**
   * Run one check of an exercise. `code` is the wrapper `runPythonChecks` made. What the code
   * prints is dropped, as it is for a JavaScript check.
   */
  runCheck: (code: string, timeout: number) => Promise<PythonCheckReport>;
  /** Write an error to the Console that did not come from a run */
  reportError: (message: string, line?: number) => void;
  /** Stop the run in progress by terminating the worker it runs in */
  terminate: () => void;
  /** Current loading state */
  loadingState: PyodideLoadingState;
  /** Whether Pyodide is ready to execute */
  isReady: boolean;
  /** Whether Python code is currently running */
  isRunning: boolean;
  /** Console output entries */
  entries: ConsoleEntry[];
  /** Clear console output */
  clearEntries: () => void;
  /** Last execution error */
  error: string | null;
  /** Pre-load Pyodide (e.g., on hover) */
  preload: () => void;
}

/**
 * Hook that manages Pyodide lifecycle and Python code execution.
 * Pyodide runs in a worker (services/pythonRuntime.ts) and is loaded only on first use or an
 * explicit preload call.
 */
export function usePyodide(): UsePyodideReturn {
  const [loadingState, setLoadingState] = useState<PyodideLoadingState>({ status: 'idle' });
  const [isRunning, setIsRunning] = useState(false);
  const [entries, setEntries] = useState<ConsoleEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [runtime] = useState<PythonRuntime>(() => createPythonRuntime(setLoadingState));
  const lastExecutionRef = useRef<number>(0);
  /** Counts the runs: one that was replaced by a newer run does not end `isRunning` */
  const runRef = useRef(0);
  /** Keeps the ids of entries added in the same millisecond apart */
  const entryCountRef = useRef(0);

  // The worker does not outlive the page that shows its output
  useEffect(() => () => runtime.dispose(), [runtime]);

  const clearEntries = useCallback((): void => {
    setEntries([]);
    setError(null);
  }, []);

  const addEntry = useCallback((type: ConsoleEntryType, text: string, line?: number): void => {
    const timestamp = Date.now();
    const id = `${timestamp}-${type}-${++entryCountRef.current}`;
    setEntries((prev) =>
      enforceEntryLimit([
        ...prev,
        { id, type, args: [text], timestamp, ...(line === undefined ? {} : { line }) },
      ])
    );
  }, []);

  const reportError = useCallback(
    (message: string, line?: number): void => addEntry('error', message, line),
    [addEntry]
  );

  const execute = useCallback(
    async (code: string, traced: boolean, rateLimit = true): Promise<PyodideExecuteResult> => {
      const refuse = (msg: string): PyodideExecuteResult => {
        setError(msg);
        return { error: msg, trace: null };
      };

      // Input validation: max code length
      if (code.length > MAX_CODE_LENGTH) {
        const msg = `Code exceeds maximum length (${MAX_CODE_LENGTH / 1024} KB)`;
        addEntry('error', msg);
        return refuse(msg);
      }

      // Input validation: reject binary content
      if (!isTextContent(code)) {
        return refuse('Code contains binary content and cannot be executed');
      }

      // Rate limiting: max 1 execution per second
      const now = Date.now();
      if (rateLimit && now - lastExecutionRef.current < MIN_EXECUTION_INTERVAL_MS) {
        return refuse('Please wait before running again');
      }
      lastExecutionRef.current = now;

      const run = ++runRef.current;
      setIsRunning(true);
      setError(null);

      const result = await runtime.run(traced ? wrapPythonCodeWithTrace(code) : code, {
        traced,
        timeout: DEFAULT_EXECUTION_TIMEOUT_MS,
      });

      if (run === runRef.current) setIsRunning(false);
      // A run that was stopped or timed out keeps what it had printed
      setEntries((prev) => enforceEntryLimit([...prev, ...result.entries]));
      if (result.error !== undefined) {
        addEntry('error', result.error);
        return refuse(result.error);
      }
      if (!result.recording) return { error: null, trace: null };

      const { records, outcome } = result.recording;
      if (outcome === 'step-limit') addEntry('warn', STEP_LIMIT_NOTE);
      return { error: null, trace: { steps: parsePythonSteps(records), outcome } };
    },
    [runtime, addEntry]
  );

  const runPython = useCallback((code: string) => execute(code, false), [execute]);
  const runPythonInstrumented = useCallback(
    (code: string, options?: { rateLimit?: boolean }) => execute(code, true, options?.rateLimit),
    [execute]
  );

  const runCheck = useCallback(
    async (code: string, timeout: number): Promise<PythonCheckReport> => {
      const run = ++runRef.current;
      setIsRunning(true);
      const result = await runtime.run(code, { traced: false, check: true, timeout });
      if (run === runRef.current) setIsRunning(false);
      if (result.error === undefined && result.check !== undefined) {
        return JSON.parse(result.check) as PythonCheckReport;
      }
      return { status: 'unavailable', message: result.error ?? 'Python did not answer' };
    },
    [runtime]
  );

  return {
    runPython,
    runPythonInstrumented,
    runCheck,
    reportError,
    terminate: runtime.terminate,
    loadingState,
    isReady: loadingState.status === 'ready',
    isRunning,
    entries,
    clearEntries,
    error,
    preload: runtime.load,
  };
}
