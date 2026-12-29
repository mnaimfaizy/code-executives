import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FakePythonWorker } from '../services/fakePythonWorker';
import type { PythonCheckReport } from '../exercises/types';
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

  describe('a check of an exercise', () => {
    const startCheck = () => {
      const view = renderHook(() => usePyodide());
      let check!: Promise<PythonCheckReport>;
      act(() => {
        check = view.result.current.runCheck('the wrapper', 5_000);
      });
      act(() => FakePythonWorker.current.say({ type: 'ready' }));
      return { ...view, check };
    };

    it('resolves with the report, and writes nothing to the Console', async () => {
      const { result, check } = startCheck();
      const worker = FakePythonWorker.current;
      expect(worker.runs[0]).toMatchObject({ code: 'the wrapper', traced: false, check: true });
      worker.print('from the learner');
      await act(async () =>
        worker.say({
          type: 'done',
          runId: worker.lastRunId,
          check: '{"status":"fail","actual":"None"}',
        })
      );
      expect(await check).toEqual({ status: 'fail', actual: 'None' });
      expect(result.current.entries).toEqual([]);
      expect(result.current.isRunning).toBe(false);
    });

    it('did not run when it ran out of time', async () => {
      const { check } = startCheck();
      await act(async () => vi.advanceTimersByTime(5_000));
      expect(await check).toEqual({
        status: 'unavailable',
        message: 'Execution timed out (exceeded 5s limit)',
      });
      expect(FakePythonWorker.all[0].terminated).toBe(true);
    });

    it('does not hold back a run, and a watched check is not held back by one', async () => {
      const { result, check } = startCheck();
      const worker = FakePythonWorker.current;
      const answer = (extra: object) =>
        act(async () => worker.say({ type: 'done', runId: worker.lastRunId, ...extra }));
      await answer({ check: '{"status":"pass"}' });
      await check;

      const recording = { records: '[]', outcome: 'completed' };
      const run = async (options?: { rateLimit?: boolean }): Promise<PyodideExecuteResult> => {
        let running!: Promise<PyodideExecuteResult>;
        act(() => {
          running = result.current.runPythonInstrumented('x = 1', options);
        });
        await answer({ recording });
        return running;
      };
      expect((await run()).error).toBeNull();
      expect((await run()).error).toBe('Please wait before running again');
      expect((await run({ rateLimit: false })).error).toBeNull();
    });
  });

  it('writes an error that did not come from a run to the Console, with its line', () => {
    const { result } = renderHook(() => usePyodide());
    act(() => result.current.reportError('SyntaxError: invalid syntax', 3));
    expect(result.current.entries).toMatchObject([
      { type: 'error', args: ['SyntaxError: invalid syntax'], line: 3 },
    ]);
  });

  it('terminates the worker when the Playground closes', () => {
    const { unmount } = startRun('runPython');
    unmount();
    expect(FakePythonWorker.all.map((worker) => worker.terminated)).toEqual([true]);
  });
});
