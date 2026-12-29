import { spawnSync } from 'node:child_process';
import { describe, it, expect, vi } from 'vitest';
import { MAX_CONSOLE_ENTRIES } from '../utils/sanitize';
import type { PythonRunMessage, PythonWorkerMessage } from './pythonProtocol';
import {
  PYTHON_PREAMBLE,
  servePython,
  type PyodideInstance,
  type PythonWorkerScope,
} from './pythonRunner';

/** A Pyodide whose Python is a function: what the code prints, records or throws */
function fakePyodide(python: (code: string, print: (text: string) => void) => void) {
  const globals = new Map<string, unknown>();
  let print: (text: string) => void = () => {};
  const instance: PyodideInstance = {
    runPythonAsync: async (code) => {
      if (code !== PYTHON_PREAMBLE) python(code, print);
    },
    setStdout: ({ batched }) => {
      print = batched;
    },
    setStderr: () => {},
    globals: { get: (name) => globals.get(name) },
  };
  return { instance, globals };
}

async function serve(load: () => Promise<PyodideInstance>) {
  const sent: PythonWorkerMessage[] = [];
  const scope: PythonWorkerScope = {
    postMessage: (message) => sent.push(message),
    onmessage: null,
  };
  await servePython(scope, load);
  const run = async (message: Omit<PythonRunMessage, 'type'>): Promise<PythonWorkerMessage[]> => {
    const from = sent.length;
    scope.onmessage?.({ data: { type: 'run', ...message } } as MessageEvent<PythonRunMessage>);
    await vi.waitFor(() => expect(sent[sent.length - 1].type).toBe('done'));
    return sent.slice(from);
  };
  return { sent, scope, run };
}

describe('servePython', () => {
  it('says it is ready once Pyodide is loaded, and not before', async () => {
    let loaded: (pyodide: PyodideInstance) => void = () => {};
    const sent: PythonWorkerMessage[] = [];
    const scope: PythonWorkerScope = { postMessage: (m) => sent.push(m), onmessage: null };
    const serving = servePython(scope, () => new Promise((resolve) => (loaded = resolve)));
    expect(sent).toEqual([]);
    loaded(fakePyodide(() => {}).instance);
    await serving;
    expect(sent).toEqual([{ type: 'ready' }]);
  });

  it('reports a Pyodide that does not load', async () => {
    const { sent, scope } = await serve(() => Promise.reject(new Error('no network')));
    expect(sent).toEqual([{ type: 'load-error', message: 'no network' }]);
    expect(scope.onmessage).toBeNull();
  });

  it('sends each line as it is printed, then that the run is done', async () => {
    const { instance } = fakePyodide((_, print) => {
      print('one');
      print('two');
    });
    const { run } = await serve(async () => instance);
    expect(await run({ runId: 7, code: 'x', traced: false })).toEqual([
      { type: 'output', runId: 7, stream: 'stdout', text: 'one' },
      { type: 'output', runId: 7, stream: 'stdout', text: 'two' },
      { type: 'done', runId: 7 },
    ]);
  });

  it('does not flood the page: lines past the limit are dropped, long ones are cut', async () => {
    const { instance } = fakePyodide((_, print) => {
      for (let i = 0; i < MAX_CONSOLE_ENTRIES * 3; i++) print('x'.repeat(50_000));
    });
    const { run } = await serve(async () => instance);
    // The count is per run, so the second run prints as much as the first
    for (const runId of [1, 2]) {
      const messages = await run({ runId, code: 'x', traced: false });
      const lines = messages.filter((message) => message.type === 'output');
      expect(lines).toHaveLength(MAX_CONSOLE_ENTRIES);
      expect(lines[0].text.length).toBeLessThan(11_000);
    }
  });

  it('reports an error with its message', async () => {
    const { instance } = fakePyodide(() => {
      throw new Error('ZeroDivisionError: division by zero');
    });
    const { run } = await serve(async () => instance);
    expect(await run({ runId: 1, code: '1 / 0', traced: false })).toEqual([
      { type: 'done', runId: 1, error: 'ZeroDivisionError: division by zero' },
    ]);
  });

  it('sends what a traced run recorded and whether the step limit stopped it', async () => {
    const { instance, globals } = fakePyodide(() => {
      globals.set('_instrumentation_result', '[]');
      globals.set('_instrumentation_outcome', 'step-limit');
    });
    const { run } = await serve(async () => instance);
    expect(await run({ runId: 1, code: 'x', traced: true })).toEqual([
      { type: 'done', runId: 1, recording: { records: '[]', outcome: 'step-limit' } },
    ]);
  });

  it('sends the report of a check, and only for a check', async () => {
    const { instance, globals } = fakePyodide(() => {
      globals.set('_check_report', '{"status":"pass"}');
    });
    const { run } = await serve(async () => instance);
    expect(await run({ runId: 1, code: 'x', traced: false, check: true })).toEqual([
      { type: 'done', runId: 1, check: '{"status":"pass"}' },
    ]);
    // What a check left behind is not sent with another run
    const { run: runCode } = await serve(async () => instance);
    expect(await runCode({ runId: 2, code: 'x', traced: false })).toEqual([
      { type: 'done', runId: 2 },
    ]);
  });
});

const hasPython = spawnSync('python3', ['--version']).status === 0;

describe.skipIf(!hasPython)('the preamble, run by Python', () => {
  it.each([
    ['input()', 'input("Name? ")', 'RuntimeError: input() does not work in the Playground.'],
    ['the network', 'import socket\nsocket.socket()', 'ImportError: Network access is blocked'],
    ['a shell', 'import os\nos.system("ls")', 'PermissionError: os.system is blocked'],
  ])('refuses %s with a reason', (_, code, message) => {
    const { stderr } = spawnSync('python3', ['-'], {
      input: `${PYTHON_PREAMBLE}\n${code}`,
      encoding: 'utf8',
    });
    expect(stderr).toContain(message);
  });
});
