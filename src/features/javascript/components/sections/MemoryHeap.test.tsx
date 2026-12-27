/**
 * The Memory Heap editor on the real sandbox script. jsdom does not run the scripts of an
 * iframe's srcdoc, so the script is evaluated in the test window (`installSandbox`) and the
 * frame is replaced by one that posts to it, with the message `SandboxFrame` would send.
 */
import React from 'react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { installSandbox } from '../../../playground/exercises/sandboxForTests';
import { runtimeSource, TRACER_NAME, type TraceLimits } from '../../../playground/tracer';

const sandbox = vi.hoisted(() => ({ execute: vi.fn() }));

vi.mock('../../../playground/components/execution/SandboxFrame', () => {
  const SandboxFrame = React.forwardRef((_: unknown, ref: React.Ref<unknown>) => {
    React.useImperativeHandle(ref, () => ({ execute: sandbox.execute, terminate: vi.fn() }));
    return <iframe data-testid="mock-sandbox" title="sandbox" />;
  });
  SandboxFrame.displayName = 'SandboxFrame';
  return { __esModule: true, default: SandboxFrame };
});

vi.mock('./StackHeapStory', () => ({ __esModule: true, default: () => null }));

import MemoryHeap from './MemoryHeap';

let runId = 0;

function execute(code: string, timeout: number, limits: TraceLimits): Promise<unknown> {
  const id = ++runId;
  return new Promise((resolve) => {
    const onMessage = ({ data }: MessageEvent): void => {
      if (data?.runId !== id || (data.type !== 'result' && data.type !== 'error')) return;
      window.removeEventListener('message', onMessage);
      resolve({ entries: data.entries, trace: data.trace ?? undefined });
    };
    window.addEventListener('message', onMessage);
    const tracer = { runtime: runtimeSource, name: TRACER_NAME, limits };
    window.postMessage({ type: 'execute', code, timeout, runId: id, tracer }, '*');
  });
}

const editor = () => screen.getByPlaceholderText(/^Write JavaScript/) as HTMLTextAreaElement;
const write = (source: string) => fireEvent.change(editor(), { target: { value: source } });
const press = (title: string) => fireEvent.click(screen.getByTitle(title));

/** Presses Step and waits for the line it adds to the output. */
async function step(line: string | RegExp): Promise<void> {
  press('Step Through Code');
  await screen.findByText(line);
}

describe('the Memory Heap editor', () => {
  beforeAll(() => {
    installSandbox();
  });

  beforeEach(() => {
    sandbox.execute.mockReset().mockImplementation(execute);
  });

  it('plays the example, one heap event per step', async () => {
    render(<MemoryHeap />);
    await step('alloc(user, 3)');
    expect(screen.getByText('Starting heap demo')).toBeInTheDocument();
    await step('alloc(settings, 2)');
    await step('free(settings)');
    await step('alloc(cache, 4)');
    await step('Program complete.');
    await waitFor(() => expect(screen.getByText(/2 objects allocated/)).toBeInTheDocument());
  });

  it('runs the code once, in the sandbox, however many steps are taken', async () => {
    render(<MemoryHeap />);
    await step('alloc(user, 3)');
    await step('alloc(settings, 2)');
    expect(sandbox.execute).toHaveBeenCalledTimes(1);
  });

  it('shows where an error was thrown and plays the events before it', async () => {
    render(<MemoryHeap />);
    write(`alloc('a');\nmissing();\nalloc('b');`);
    await step('alloc(a)');
    expect(
      screen.getByText('Uncaught ReferenceError: missing is not defined (line 2)')
    ).toBeInTheDocument();
    await step('Program complete.');
    expect(screen.queryByText('alloc(b)')).not.toBeInTheDocument();
  });

  it('does not send code that cannot be parsed to the sandbox', async () => {
    render(<MemoryHeap />);
    write(`alloc('a'\nfoo`);
    await step('Compile error: Unexpected token (line 2)');
    expect(sandbox.execute).not.toHaveBeenCalled();
  });

  it('stops a loop that never ends and says so', async () => {
    render(<MemoryHeap />);
    write(`alloc('a');\nwhile (true) {}`);
    await step(/^Stopped after 20,000 loop turns/);
    expect(screen.getByText('alloc(a)')).toBeInTheDocument();
  });

  it('keeps the stop message out of the lines that scroll', async () => {
    render(<MemoryHeap />);
    write(`console.log('hi');\nalloc('a');\nwhile (true) {}`);
    await step('alloc(a)');
    await step('Program complete.');
    const scroller = screen.getByText('Program complete.').closest('.overflow-y-auto');
    expect(scroller).toContainElement(screen.getByText('hi'));
    expect(scroller).not.toContainElement(screen.getByText(/^Stopped after 20,000 loop turns/));

    press('Reset Code');
    expect(screen.queryByText(/^Stopped after/)).not.toBeInTheDocument();
  });

  it('drops the result of code that was edited while it ran', async () => {
    let finish: (result: unknown) => void = () => {};
    sandbox.execute.mockImplementationOnce(() => new Promise((resolve) => (finish = resolve)));
    render(<MemoryHeap />);
    press('Step Through Code');
    write(`alloc('new');`);
    await act(async () => finish({ entries: [{ type: 'log', args: ['old output'] }] }));
    expect(screen.queryByText('old output')).not.toBeInTheDocument();
    await step('alloc(new)');
  });

  it('says why when the sandbox is not available', async () => {
    sandbox.execute.mockRejectedValueOnce(new Error('Sandbox iframe not available'));
    render(<MemoryHeap />);
    await step('Error: Sandbox iframe not available');
  });

  it('gives the editor back on Reset', async () => {
    render(<MemoryHeap />);
    await step('alloc(user, 3)');
    expect(screen.queryByPlaceholderText(/^Write JavaScript/)).not.toBeInTheDocument();
    press('Reset Code');
    expect(editor().value).toContain('function createUser');
  });

  it('plays edited code from its first event after a run', async () => {
    render(<MemoryHeap />);
    fireEvent.change(screen.getByDisplayValue(/Very Slow/), { target: { value: 'normal' } });
    write(`alloc('one');`);
    press('Run Code');
    await screen.findByText('Program complete.', {}, { timeout: 3000 });
    write(`alloc('two');\nalloc('three');`);
    await step('alloc(two)');
  });

  it('still plays the simple DSL, without the sandbox', async () => {
    render(<MemoryHeap />);
    fireEvent.change(screen.getByLabelText('Language'), { target: { value: 'dsl' } });
    await step('alloc(user, 3)');
    expect(sandbox.execute).not.toHaveBeenCalled();
  });
});
