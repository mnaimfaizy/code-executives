/** The table under a drawing, through the two lenses that open it. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { startTrace, traceSync, type Step } from '../../tracer';

vi.mock('../../../../shared/utils/webgl', () => ({ canUseWebGL: () => false }));

import StackHeapLens from './lenses/StackHeapLens';
import StackQueuesLens from './lenses/StackQueuesLens';

const toggle = () => screen.getByRole('button', { name: 'Table' });
const tables = () => screen.getByRole('region', { name: 'The step as a table' });

/** A table's rows as text. A name that spans rows stands on the first of them. */
const rows = (caption: RegExp): string[] =>
  within(within(tables()).getByRole('table', { name: caption }))
    .getAllByRole('row')
    .slice(1)
    .map((row) => [...row.children].map((cell) => cell.textContent).join(' | '));

async function open(lens: React.ReactElement) {
  const view = render(lens);
  await userEvent.click(toggle());
  return view;
}

const ALIAS = traceSync(`const a = [1];
const b = a;
function read(list) {
  const first = list[0];
  return first;
}
read(b);`).steps;

describe('StepTable', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => window.localStorage.clear());

  it('is closed until asked for, and the choice holds for the other lens', async () => {
    const { unmount } = render(<StackHeapLens steps={ALIAS} index={1} />);
    expect(toggle()).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();

    await userEvent.click(toggle());
    expect(toggle()).toHaveAttribute('aria-expanded', 'true');
    expect(tables().id).toBe(toggle().getAttribute('aria-controls'));
    unmount();

    const queues = render(<StackQueuesLens steps={ALIAS} index={1} />);
    expect(tables()).toBeInTheDocument();
    await userEvent.click(toggle());
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    queues.unmount();
    render(<StackHeapLens steps={ALIAS} index={1} />);
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('comes into view when it is opened, and stays put when it was open before', async () => {
    const original = Element.prototype.scrollIntoView;
    const shown: string[] = [];
    Element.prototype.scrollIntoView = function () {
      shown.push(this.id);
    };
    try {
      const { unmount, rerender } = await open(<StackHeapLens steps={ALIAS} index={1} />);
      expect(shown).toEqual([tables().id]);
      rerender(<StackHeapLens steps={ALIAS} index={2} />);
      unmount();
      render(<StackQueuesLens steps={ALIAS} index={1} />);
      expect(tables()).toBeInTheDocument();
      expect(shown).toHaveLength(1);
    } finally {
      Element.prototype.scrollIntoView = original;
    }
  });

  it('lists the frames, top first, and the heap, with what the step changed', async () => {
    const { rerender } = await open(<StackHeapLens steps={ALIAS} index={2} />);
    expect(rows(/^Call stack/)).toEqual([
      'global | a | points to Array #o1',
      'b | points to Array #o1 changed',
      'read | ƒ',
    ]);
    expect(rows(/^Heap/)).toEqual(['Array #o1 | [0] | 1']);

    rerender(<StackHeapLens steps={ALIAS} index={3} />);
    expect(rows(/^Call stack/).slice(0, 2)).toEqual([
      'read([…]) changed | list | points to Array #o1',
      'first | not initialised yet',
    ]);
  });

  it('names an owner over all of its rows', async () => {
    await open(<StackHeapLens steps={ALIAS} index={2} />);
    const name = within(tables()).getByRole('rowheader', { name: 'global' });
    expect(name).toHaveAttribute('rowspan', '3');
    expect(name).toHaveAttribute('scope', 'rowgroup');
  });

  it('says what is unreachable, as the drawing does', async () => {
    const { steps } = traceSync('let last = { i: 0 };\nlast = {};');
    const { container } = await open(<StackHeapLens steps={steps} index={2} />);
    expect(container.querySelectorAll('[data-viz-unreachable]')).toHaveLength(1);
    expect(rows(/^Heap/)).toEqual(
      expect.arrayContaining(['Object #o1unreachable | i | 0', 'Object #o2 changed | empty'])
    );
  });

  it('holds what the drawing holds and no more: folded frames, hidden objects', async () => {
    const deep = traceSync(`function down(n) {
  if (n === 0) return 0;
  return down(n - 1);
}
down(9);`).steps;
    const at = deep.findIndex((s) => s.snapshot.frames.length === 11);
    await open(<StackHeapLens steps={deep} index={at} />);
    const names = within(tables())
      .getAllByRole('rowheader')
      .map((th) => th.textContent);
    expect(names).toEqual(['down(0) changed', 'down(1)', 'down(2)', '… 7 more frames', 'global']);
  });

  it('has a line in place of the tables when the step is too large to draw', async () => {
    const { steps } = traceSync(`const keep = [];
for (let i = 0; i < 25; i++) {
  keep.push({ i });
}`);
    await open(<StackHeapLens steps={steps} index={steps.length - 1} />);
    expect(tables()).toHaveTextContent('This step is too large to draw, so it has no table.');
  });

  it('lists the queues in the order they run, and what runs now', async () => {
    const { steps } = await startTrace(`setTimeout(function late() {}, 5);
queueMicrotask(function soon() {});
queueMicrotask(function next() {});`).finished;
    const { rerender } = await open(<StackQueuesLens steps={steps} index={3} />);
    expect(rows(/^Queues/)).toEqual([
      'Microtask queue | soon | queueMicrotask',
      'next changed | queueMicrotask',
      'Task queue | empty',
      'Timers | late | timeout · 5 ms',
    ]);

    const at = steps.findIndex((s: Step) => s.entryId !== undefined);
    rerender(<StackQueuesLens steps={steps} index={at} />);
    expect(rows(/^Call stack/)).toEqual(['soon()running the microtask soon changed | empty']);
    expect(rows(/^Queues/)[0]).toBe('Microtask queue | next | queueMicrotask');

    // The script has ended and the first callback has not started: nothing is on the stack
    rerender(<StackQueuesLens steps={steps} index={at - 1} />);
    expect(tables()).toHaveTextContent('Call stack: empty');
  });

  it('keeps what Predict mode asks about: the order first, then the entries', async () => {
    const { steps } = traceSync(`queueMicrotask(function one() {});
queueMicrotask(function two() {});`);
    const at = steps.findIndex((s) => s.snapshot.microtasks?.length === 2);
    const { rerender } = await open(<StackQueuesLens steps={steps} index={at} />);
    expect(rows(/^Queues and timers, first to run first$/)[1]).toMatch(/^two/);
    rerender(<StackQueuesLens steps={steps} index={at} cover="next" />);
    expect(rows(/^Queues and timers$/)[1]).toMatch(/^two/);
    rerender(<StackQueuesLens steps={steps} index={at} cover="entries" />);
    expect(rows(/^Queues and timers$/)[0]).toBe('Microtask queue | +2 more');
    expect(tables()).not.toHaveTextContent(/one|two/);
  });

  it('counts the entries the drawing leaves out', async () => {
    const { steps } = traceSync(`for (let i = 0; i < 8; i++) queueMicrotask(() => {});`);
    const at = steps.findLastIndex((s) => s.snapshot.microtasks?.length === 8);
    await open(<StackQueuesLens steps={steps} index={at} />);
    expect(rows(/^Queues/)[6]).toBe('+2 more');
  });

  it('has the stack alone for a trace that records no queues', async () => {
    const steps = ALIAS.map(({ snapshot: { frames, objects }, ...step }) => ({
      ...step,
      snapshot: { frames, objects },
    }));
    await open(<StackQueuesLens steps={steps} index={2} queuesRecorded={false} />);
    expect(within(tables()).getAllByRole('table')).toHaveLength(1);
    expect(rows(/^Call stack/)[1]).toBe('b | Array changed');
  });
});
