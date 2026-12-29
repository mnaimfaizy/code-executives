/**
 * Test support: stands in for the browser's `Worker`, which jsdom does not have. A test plays
 * the worker's side. One that is never told to answer is what an endless loop looks like
 * from the page: silent until it is terminated.
 */

import { vi } from 'vitest';
import type { PythonRunMessage, PythonWorkerMessage } from './pythonProtocol';

export class FakePythonWorker {
  static all: FakePythonWorker[] = [];
  static get current(): FakePythonWorker {
    return FakePythonWorker.all[FakePythonWorker.all.length - 1];
  }
  /** Puts the fake in place of `Worker`; undo with `vi.unstubAllGlobals()` */
  static install(): void {
    FakePythonWorker.all = [];
    vi.stubGlobal('Worker', FakePythonWorker);
  }

  onmessage: ((event: { data: PythonWorkerMessage }) => void) | null = null;
  onerror: ((event: { message: string; preventDefault: () => void }) => void) | null = null;
  terminated = false;
  runs: PythonRunMessage[] = [];

  constructor() {
    FakePythonWorker.all.push(this);
  }
  postMessage(message: PythonRunMessage): void {
    this.runs.push(message);
  }
  terminate(): void {
    this.terminated = true;
  }

  // ---- What the worker's own code would do ----

  get lastRunId(): number {
    return this.runs[this.runs.length - 1].runId;
  }
  say(message: PythonWorkerMessage): void {
    this.onmessage?.({ data: message });
  }
  print(text: string): void {
    this.say({ type: 'output', runId: this.lastRunId, stream: 'stdout', text });
  }
  crash(message: string): void {
    this.onerror?.({ message, preventDefault: () => {} });
  }
}
