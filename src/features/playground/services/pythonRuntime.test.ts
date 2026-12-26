import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FakePythonWorker } from './fakePythonWorker';
import { createPythonRuntime, type PyodideLoadingState } from './pythonRuntime';

/** Mirrors "Stop and the timeout backstop" in SandboxFrame.test.tsx, for Python's worker. */
describe('createPythonRuntime', () => {
  let states: PyodideLoadingState[];
  const setup = () => createPythonRuntime((state) => states.push(state));
  const options = { traced: false, timeout: 10_000 };
  const printed = (result: { entries: Array<{ args: unknown[] }> }) =>
    result.entries.map((entry) => entry.args[0]);

  beforeEach(() => {
    states = [];
    FakePythonWorker.install();
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('starts no worker until Python is needed, then holds the run until it is ready', async () => {
    const runtime = setup();
    expect(FakePythonWorker.all).toHaveLength(0);

    const run = runtime.run('print(1)', options);
    const worker = FakePythonWorker.current;
    expect(worker.runs).toEqual([]);
    expect(states).toEqual([{ status: 'loading' }]);

    worker.say({ type: 'ready' });
    expect(worker.runs.map((message) => message.code)).toEqual(['print(1)']);
    worker.print('1');
    worker.say({ type: 'done', runId: worker.lastRunId });
    const result = await run;
    expect(printed(result)).toEqual(['1']);
    expect(result.error).toBeUndefined();

    // The next run uses the worker that is there
    void runtime.run('print(2)', options);
    expect(FakePythonWorker.all).toHaveLength(1);
    expect(worker.runs).toHaveLength(2);
  });

  it('Stop terminates the worker of an endless loop, and the next run works', async () => {
    const runtime = setup();
    const first = runtime.run('print("a")\nwhile True: pass', options);
    const stuck = FakePythonWorker.current;
    stuck.say({ type: 'ready' });
    const stuckRunId = stuck.lastRunId;
    stuck.print('a');

    runtime.terminate();
    expect(stuck.terminated).toBe(true);
    const stopped = await first;
    expect(stopped.error).toBe('Execution terminated');
    // What it printed before the stop is kept
    expect(printed(stopped)).toEqual(['a']);

    // A fresh worker is already loading, and the page can say why
    const fresh = FakePythonWorker.current;
    expect(fresh).not.toBe(stuck);
    expect(states[states.length - 1]).toEqual({ status: 'loading', restarting: true });

    // The next run goes to it once it is ready, and nothing the old one still says is heard
    const second = runtime.run('print("next")', options);
    fresh.say({ type: 'ready' });
    expect(stuck.runs).toHaveLength(1);
    expect(fresh.runs.map((message) => message.code)).toEqual(['print("next")']);
    stuck.say({ type: 'done', runId: stuckRunId });
    stuck.say({ type: 'done', runId: fresh.lastRunId, error: 'from the old worker' });
    fresh.print('next');
    fresh.say({ type: 'done', runId: fresh.lastRunId });
    const next = await second;
    expect(next.error).toBeUndefined();
    expect(printed(next)).toEqual(['next']);
  });

  it('the time limit terminates the worker of an endless loop', async () => {
    const runtime = setup();
    const run = runtime.run('while True: pass', options);
    const stuck = FakePythonWorker.current;

    // Loading does not count: the limit starts when the code does
    vi.advanceTimersByTime(60_000);
    stuck.say({ type: 'ready' });
    stuck.print('still here');
    vi.advanceTimersByTime(9_999);
    expect(stuck.terminated).toBe(false);
    vi.advanceTimersByTime(1);
    expect(stuck.terminated).toBe(true);

    const result = await run;
    expect(result.error).toBe('Execution timed out (exceeded 10s limit)');
    expect(printed(result)).toEqual(['still here']);
    expect(FakePythonWorker.current).not.toBe(stuck);
  });

  it('a run that ended in time is not stopped later', async () => {
    const runtime = setup();
    const run = runtime.run('x = 1', options);
    const worker = FakePythonWorker.current;
    worker.say({ type: 'ready' });
    worker.say({ type: 'done', runId: worker.lastRunId });
    await run;
    vi.advanceTimersByTime(60_000);
    runtime.terminate();
    expect(worker.terminated).toBe(false);
  });

  it('a run started while another is going also gets a fresh worker', async () => {
    const runtime = setup();
    const first = runtime.run('first', options);
    const busy = FakePythonWorker.current;
    busy.say({ type: 'ready' });

    const second = runtime.run('second', options);
    expect((await first).error).toBe('Execution terminated');
    expect(busy.terminated).toBe(true);
    const fresh = FakePythonWorker.current;
    fresh.say({ type: 'ready' });
    expect(fresh.runs.map((message) => message.code)).toEqual(['second']);
    fresh.say({ type: 'done', runId: fresh.lastRunId });
    expect((await second).error).toBeUndefined();
  });

  it('Stop while Pyodide loads drops the run and lets the download finish', async () => {
    const runtime = setup();
    const run = runtime.run('print(1)', options);
    runtime.terminate();
    expect((await run).error).toBe('Execution terminated');
    const worker = FakePythonWorker.current;
    expect(worker.terminated).toBe(false);
    worker.say({ type: 'ready' });
    expect(worker.runs).toEqual([]);
  });

  it('reports a failed load, and the next run tries again', async () => {
    const runtime = setup();
    const run = runtime.run('print(1)', options);
    FakePythonWorker.current.say({ type: 'load-error', message: 'no network' });
    expect((await run).error).toBe('no network');
    expect(states[states.length - 1]).toEqual({ status: 'error', error: 'no network' });

    void runtime.run('print(1)', options);
    expect(FakePythonWorker.all).toHaveLength(2);
    // The worker's own script can fail as well
    FakePythonWorker.current.crash('');
    expect(states[states.length - 1].status).toBe('error');
  });

  it('ends a run whose exception Pyodide lets go of, such as exit()', async () => {
    const runtime = setup();
    const run = runtime.run('exit()', options);
    const worker = FakePythonWorker.current;
    worker.say({ type: 'ready' });
    worker.crash('Uncaught PythonError: SystemExit: None');
    expect((await run).error).toBe('SystemExit: None');
    expect(worker.terminated).toBe(true);
  });

  it('dispose ends the worker and starts no other', async () => {
    const runtime = setup();
    const run = runtime.run('while True: pass', options);
    FakePythonWorker.current.say({ type: 'ready' });
    runtime.dispose();
    await run;
    expect(FakePythonWorker.all.map((worker) => worker.terminated)).toEqual([true]);
  });
});
