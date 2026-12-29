/**
 * The page's side of a Python run: owns the worker Python runs in, and ends a run by
 * terminating that worker.
 *
 * Pyodide cannot be interrupted from outside without shared memory, which needs headers this
 * site does not send. A worker can always be terminated, whatever the code in it is doing.
 * What a terminated worker held is gone, so Pyodide is loaded again into a new one. The
 * browser has the files by then.
 */

import type { ConsoleEntry } from '../types';
import type { PythonRecording, PythonRunMessage, PythonWorkerMessage } from './pythonProtocol';

/** Loading state for UI feedback */
export interface PyodideLoadingState {
  status: 'idle' | 'loading' | 'ready' | 'error';
  error?: string;
  /** True while Pyodide loads again because a run was stopped, not for the first time */
  restarting?: boolean;
}

export interface PythonRunResult {
  /** What the run printed, up to the moment it ended or was stopped */
  entries: ConsoleEntry[];
  error?: string;
  /** What a traced run recorded; missing when the run failed or was stopped */
  recording?: PythonRecording;
  /** What a check run reported, as JSON; missing when the run failed or was stopped */
  check?: string;
}

export interface PythonRuntime {
  /** Start loading Pyodide, unless it is loaded or loading */
  load: () => void;
  /**
   * Run Python. The time limit starts when the code does, not while Pyodide loads.
   * A run that is still going is stopped first. Never rejects.
   */
  run: (
    code: string,
    options: { traced: boolean; timeout: number; check?: boolean }
  ) => Promise<PythonRunResult>;
  /** Stop: ends the run in progress, whatever it is doing, and replaces the worker */
  terminate: () => void;
  /** Drop the worker and any run. The runtime can still be used: the next run loads it again. */
  dispose: () => void;
}

interface PendingRun {
  message: PythonRunMessage;
  timeout: number;
  entries: ConsoleEntry[];
  /** Set once the worker has been given the run */
  timeoutId?: ReturnType<typeof setTimeout>;
  resolve: (result: PythonRunResult) => void;
}

const STOPPED = 'Execution terminated';

function createPythonWorker(): Worker {
  return new Worker(new URL('./pythonWorker.ts', import.meta.url), { type: 'module' });
}

export function createPythonRuntime(
  onLoadingState: (state: PyodideLoadingState) => void
): PythonRuntime {
  let worker: Worker | null = null;
  let ready = false;
  let pending: PendingRun | null = null;
  let runCount = 0;

  const settle = (result: Omit<PythonRunResult, 'entries'>): void => {
    if (!pending) return;
    const { timeoutId, entries, resolve } = pending;
    clearTimeout(timeoutId);
    pending = null;
    resolve({ entries, ...result });
  };

  /** Ends the thread at once, mid-loop or not. Nothing the old worker sent is heard after this. */
  const discard = (): void => {
    if (worker) {
      worker.onmessage = null;
      worker.onerror = null;
      worker.terminate();
    }
    worker = null;
    ready = false;
  };

  const start = (restarting: boolean): void => {
    onLoadingState(restarting ? { status: 'loading', restarting } : { status: 'loading' });
    const created = createPythonWorker();
    worker = created;
    created.onmessage = (event: MessageEvent<PythonWorkerMessage>) => receive(event.data);
    created.onerror = (event) => {
      event.preventDefault();
      if (!ready) {
        failToLoad('Failed to start the Python runtime.');
        return;
      }
      // Python let go of an exception Pyodide does not hand back, such as SystemExit from
      // exit(): the run would never answer
      if (!pending) return;
      settle({
        error:
          event.message.replace(/^Uncaught (PythonError: )?/, '') ||
          'Unknown Python execution error',
      });
      restart();
    };
  };

  /** A worker whose run was cut short cannot take another one. */
  const restart = (): void => {
    discard();
    start(true);
  };

  const failToLoad = (message: string): void => {
    discard();
    onLoadingState({ status: 'error', error: message });
    settle({ error: message });
  };

  const sendPending = (): void => {
    if (!worker || !pending) return;
    const { timeout } = pending;
    worker.postMessage(pending.message);
    pending.timeoutId = setTimeout(() => {
      settle({ error: `Execution timed out (exceeded ${timeout / 1000}s limit)` });
      restart();
    }, timeout);
  };

  const receive = (message: PythonWorkerMessage): void => {
    switch (message.type) {
      case 'ready':
        ready = true;
        onLoadingState({ status: 'ready' });
        sendPending();
        return;
      case 'load-error':
        failToLoad(message.message);
        return;
      case 'output':
        // A task an earlier run left behind can still print
        if (pending?.message.runId !== message.runId) return;
        pending.entries.push({
          id: `python-${message.runId}-${pending.entries.length}`,
          type: message.stream === 'stdout' ? 'log' : 'error',
          args: [message.text],
          timestamp: Date.now(),
        });
        return;
      case 'done':
        if (pending?.message.runId !== message.runId) return;
        settle({ error: message.error, recording: message.recording, check: message.check });
    }
  };

  const load = (): void => {
    if (!worker) start(false);
  };

  const terminate = (): void => {
    if (!pending) return;
    // A run that still waits for Pyodide is only forgotten: the download goes on
    const running = ready;
    settle({ error: STOPPED });
    if (running) restart();
  };

  return {
    load,
    run: (code, { traced, timeout, check }) => {
      terminate();
      return new Promise((resolve) => {
        const message: PythonRunMessage = {
          type: 'run',
          runId: ++runCount,
          code,
          traced,
          ...(check ? { check } : {}),
        };
        pending = { message, timeout, entries: [], resolve };
        if (ready) sendPending();
        else load();
      });
    },
    terminate,
    dispose: () => {
      settle({ error: STOPPED });
      discard();
      onLoadingState({ status: 'idle' });
    },
  };
}
