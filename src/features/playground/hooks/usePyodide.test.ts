import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FakePythonWorker } from '../services/fakePythonWorker';
import { usePyodide, type PyodideExecuteResult } from './usePyodide';

describe('usePyodide', () => {
  beforeEach(() => {
    FakePythonWorker.install();
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  /** Mounts the hook and starts a run that the worker has taken and not answered */
  const startRun = (kind: 'runPython' | 'runPythonInstrumented') => {
    const view = renderHook(() => usePyodide());
    let run!: Promise<PyodideExecuteResult>;
    act(() => {
      run = view.result.current[kind]('while True: pass');
    });
    act(() => FakePythonWorker.current.say({ type: 'ready' }));
    return { ...view, run };
  };
  const consoleOf = (hook: ReturnType<typeof usePyodide>) =>
    hook.entries.map((entry) => [entry.type, entry.args[0]]);

  it('Stop ends the run: the Console keeps what was printed and says it was stopped', async () => {
    const { result, run } = startRun('runPython');
    const worker = FakePythonWorker.current;
    expect(result.current.isRunning).toBe(true);
    worker.print('before the loop');

    await act(async () => result.current.terminate());
    expect(worker.terminated).toBe(true);
    await expect(run).resolves.toEqual({ error: 'Execution terminated', trace: null });
    expect(result.current.isRunning).toBe(false);
    expect(consoleOf(result.current)).toEqual([
      ['log', 'before the loop'],
      ['error', 'Execution terminated'],
    ]);
  });

  it('ends a run after 10 seconds, like JavaScript', async () => {
    const { result, run } = startRun('runPython');
    const worker = FakePythonWorker.current;
    await act(async () => vi.advanceTimersByTime(9_999));
    expect(worker.terminated).toBe(false);
    await act(async () => vi.advanceTimersByTime(1));
    expect(worker.terminated).toBe(true);
    expect((await run).error).toBe('Execution timed out (exceeded 10s limit)');
    expect(result.current.isRunning).toBe(false);
  });

  it('a run the step limit stopped keeps its steps, with one note and no error', async () => {
    const { result, run } = startRun('runPythonInstrumented');
    const worker = FakePythonWorker.current;
    const records = JSON.stringify({
      entities: [{ id: 'frame-0', name: 'global', slots: [] }],
      records: [{ line: 1, frames: [0], objects: [], truncated: false }],
    });
    await act(async () =>
      worker.say({
        type: 'done',
        runId: worker.lastRunId,
        recording: { records, outcome: 'step-limit' },
      })
    );
    const { error, trace } = await run;
    expect(error).toBeNull();
    expect(trace?.outcome).toBe('step-limit');
    expect(trace?.steps).toHaveLength(1);
    // The words of the JavaScript sandbox (sandboxRuntime.ts)
    expect(consoleOf(result.current)).toEqual([
      ['warn', 'Stopped after 2,000 steps. The steps recorded so far are kept.'],
    ]);
  });

  it('terminates the worker when the Playground closes', () => {
    const { unmount } = startRun('runPython');
    unmount();
    expect(FakePythonWorker.all.map((worker) => worker.terminated)).toEqual([true]);
  });
});
