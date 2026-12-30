/**
 * Predict mode in the whole Playground: the switch, the questions, every way of stepping on, and
 * what the Console shows meanwhile. The lenses, the step controls, the Console and the narration
 * are the real ones; the editor and the runners are mocked, the runners with real traces.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { mockScreen, restoreScreen } from '../../test/mockScreen';
import { TABBED_QUERY } from './hooks/usePaneTabs';
import { pythonSupported, runPython } from './instrumentation/pythonForTests';
import { startTrace, type Trace } from './tracer';
import { examples } from './utils/examples';
import type { ConsoleEntry } from './types';

const mocks = vi.hoisted(() => ({
  js: { trace: null as unknown, printed: [] as string[] },
  python: { trace: null as unknown, printed: [] as string[] },
  runs: 0,
}));

/** A runner's hook: its Console entries add up from run to run, as the real ones do */
async function fakeRunner(which: 'js' | 'python') {
  const { useState } = await import('react');
  return () => {
    const [entries, setEntries] = useState<ConsoleEntry[]>([]);
    const run = async () => {
      mocks.runs += 1;
      const { trace, printed } = mocks[which];
      const own = printed.map((text, i): ConsoleEntry => ({
        id: `${mocks.runs}-${i}`,
        type: 'log',
        args: [text],
        timestamp: 0,
      }));
      setEntries((prev) => [...prev, ...own]);
      return { error: null, trace, ...(which === 'js' ? { entries: own } : {}) };
    };
    return {
      sandboxRef: { current: null },
      execute: run,
      runPython: run,
      runPythonInstrumented: run,
      runCheck: vi.fn(),
      reportError: vi.fn(),
      terminate: vi.fn(),
      loadingState: { status: 'idle' },
      isRunning: false,
      entries,
      clearEntries: () => setEntries([]),
      error: null,
    };
  };
}

vi.mock('./hooks/useSandbox', async () => ({ useSandbox: await fakeRunner('js') }));
vi.mock('./hooks/usePyodide', async () => ({ usePyodide: await fakeRunner('python') }));
vi.mock('./components/editor/MonacoEditor', () => ({
  __esModule: true,
  default: ({ code, onChange }: { code: string; onChange: (code: string) => void }) => (
    <>
      <button onClick={() => onChange(`${code}\n`)}>add a line</button>
      <button onClick={() => onChange(code.replace(/\n$/, ''))}>take it back</button>
    </>
  ),
}));
vi.mock('./components/execution/SandboxFrame', () => ({
  __esModule: true,
  default: () => <iframe title="sandbox" />,
}));
vi.mock('./components/theme/SpaceBackground', () => ({ __esModule: true, default: () => null }));
vi.mock('./components/theme/playground-theme.css', () => ({}));

import PlaygroundApp from './PlaygroundApp';

const codeOf = (id: string) => examples.find((example) => example.id === id)!.code;

const predictSwitch = () => screen.getByRole('switch', { name: 'Predict' });
const position = () => screen.getByText(/^Step \d+ of \d+$/).textContent;
const log = () => screen.getByRole('log', { name: 'Console' });
const question = (name: RegExp) => screen.queryByRole('group', { name });
const said = () => screen.getByTestId('step-narration');

async function open(search: string): Promise<UserEvent> {
  window.history.replaceState(null, '', `/playground${search}`);
  const user = userEvent.setup();
  render(<PlaygroundApp />);
  return user;
}

const run = (user: UserEvent) => user.click(screen.getByRole('button', { name: 'Run code' }));

/** The keys step from the page, not from a control */
const press = (key: string) =>
  act(async () => {
    fireEvent.keyDown(document.body, { key });
  });

describe('Predict mode', () => {
  let eventLoop: { trace: Trace; printed: string[] };

  beforeAll(async () => {
    const started = startTrace(codeOf('event-loop-story'));
    eventLoop = { trace: await started.finished, printed: started.console };
  });
  beforeEach(() => {
    localStorage.clear();
    mocks.js = eventLoop;
    mocks.runs = 0;
    mockScreen({});
  });
  afterEach(() => {
    localStorage.clear();
    restoreScreen();
    window.history.replaceState(null, '', '/');
  });

  it('has a switch only for an example with questions, and it starts off', async () => {
    await open('');
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
    await open('?example=event-loop-story');
    expect(predictSwitch()).not.toBeChecked();
    expect(screen.getByText('Stops before 3 steps and asks what happens.')).toBeInTheDocument();
  });

  it('changes nothing while it is off', async () => {
    const user = await open('?example=event-loop-story');
    await run(user);
    expect(log()).toHaveTextContent('timeout');
    await press('End');
    expect(position()).toBe('Step 18 of 18');
  });

  it('asks, shows the step with the answer, and goes on to the next question', async () => {
    const user = await open('?example=event-loop-story');
    await user.click(predictSwitch());
    await run(user);

    // The Console does not give the output away, to the eye or to a screen reader
    expect(position()).toBe('Step 1 of 18');
    expect(log()).toHaveTextContent(/^Nothing to show yet$/);
    expect(screen.getByText(/shows as you step/)).toBeInTheDocument();
    expect(screen.getByText('Step on: 3 questions to come.')).toBeInTheDocument();

    // The last step is behind three questions: End stops at the first
    await press('End');
    expect(position()).toBe('Step 7 of 18');
    expect(log()).toHaveTextContent(/^before await$/);
    const first = question(/Question 1 of 3\s*What does the Console print next\?/)!;
    expect(
      within(first)
        .getAllByRole('radio')
        .map((radio) => radio.getAttribute('value'))
    ).toEqual(['after await', 'promise', 'script end', 'timeout']);
    const answer = within(first).getByRole('button', { name: 'Answer' });
    expect(answer).toBeDisabled();
    await user.click(within(first).getByRole('radio', { name: 'promise' }));
    await user.click(answer);

    expect(position()).toBe('Step 8 of 18');
    const outcome = question(/^Not promise\. The Console prints script end\.$/)!;
    expect(outcome).toHaveFocus();
    expect(within(outcome).queryByRole('radio')).not.toBeInTheDocument();
    expect(log()).toHaveTextContent(/^before awaitscript end$/);

    await press('ArrowRight');
    await user.click(screen.getByRole('button', { name: 'Show me' }));
    expect(position()).toBe('Step 10 of 18');
    expect(question(/^onResolved runs next\.$/)).toHaveFocus();

    await press('End');
    expect(position()).toBe('Step 12 of 18');
    await user.click(screen.getByRole('radio', { name: 'main' }));
    await user.keyboard('{Enter}');
    expect(question(/^Right\. main runs next: it continues after its await\.$/)).toHaveFocus();

    await press('ArrowRight');
    expect(screen.getByText('No more questions in this run.')).toBeInTheDocument();
    await press('End');
    expect(position()).toBe('Step 18 of 18');
    expect(log()).toHaveTextContent(/timeout$/);
    expect(screen.queryByText(/Predict is on/)).not.toBeInTheDocument();
  });

  it('shows nothing that says which callback runs next until that is answered', async () => {
    const user = await open('?example=event-loop-story');
    await user.click(predictSwitch());
    await run(user);
    const lens = await screen.findByTestId('stack-queues-lens');
    await user.click(within(lens).getByRole('button', { name: 'Table' }));
    const givesAway = /NEXT|next first|first to run first/;
    const names = /onResolved|onTimeout|onQueued/;
    const drawing = () => within(lens).getByRole('img');
    const queues = () => within(lens).getByRole('table', { name: /^Queues and timers/ });
    /** Everything the lens shows, or tells a screen reader */
    const expectCovered = (): void => {
      expect(lens).not.toHaveTextContent(givesAway);
      expect(drawing()).not.toHaveAccessibleName(givesAway);
    };

    await press('End');
    expectCovered();
    expect(queues()).toHaveTextContent('onResolved');
    await user.click(screen.getByRole('button', { name: 'Show me' }));
    expectCovered();

    // Which callback, first time: the queues are covered, and one step back they are not
    await press('End');
    expect(position()).toBe('Step 9 of 18');
    expectCovered();
    expect(lens).not.toHaveTextContent(names);
    expect(drawing()).not.toHaveAccessibleName(names);
    expect(lens).toHaveTextContent('What waits in the queues is hidden until you answer');
    await waitFor(() => expect(said()).toHaveTextContent(/^Step 9 of 18/));
    expect(said()).not.toHaveTextContent(names);
    await press('ArrowLeft');
    expect(queues()).toHaveTextContent('onResolved');
    expectCovered();
    await press('ArrowRight');
    await user.click(screen.getByRole('button', { name: 'Show me' }));

    // Second time
    await press('End');
    expect(position()).toBe('Step 12 of 18');
    expectCovered();
    expect(queues()).not.toHaveTextContent(/main|onQueued|onTimeout/);
    await user.click(screen.getByRole('button', { name: 'Show me' }));

    // Nothing left to ask, so nothing left to cover
    expect(lens).toHaveTextContent('NEXT');
    expect(queues()).toHaveAccessibleName('Queues and timers, first to run first');
    expect(queues()).toHaveTextContent('onQueued');
  });

  it('is not passed by any way of stepping: each one leads to the question', async () => {
    const user = await open('?example=event-loop-story');
    await user.click(predictSwitch());
    await run(user);
    fireEvent.change(screen.getByRole('slider'), { target: { value: '15' } });
    expect(position()).toBe('Step 7 of 18');

    const asked = () => question(/Question 1 of 3/)!;
    for (const name of ['Next step', 'Last step', 'Play']) {
      const button = screen.getByRole('button', { name });
      await user.click(button);
      expect(asked(), name).toHaveFocus();
      expect(position()).toBe('Step 7 of 18');
    }
    for (const key of ['ArrowRight', 'End', ' ']) {
      act(() => (document.activeElement as HTMLElement).blur());
      await press(key);
      expect(asked(), key).toHaveFocus();
      expect(position()).toBe('Step 7 of 18');
    }

    // Back is free, and the question is there again on return
    await press('ArrowLeft');
    expect(question(/Question 1/)).not.toBeInTheDocument();
    await press('ArrowRight');
    expect(asked()).toBeInTheDocument();
  });

  it('leaves the arrow keys and Space to the choices', async () => {
    const user = await open('?example=event-loop-story');
    await user.click(predictSwitch());
    await run(user);
    await press('End');
    await user.click(screen.getByRole('radio', { name: 'after await' }));
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('radio', { name: 'promise' })).toBeChecked();
    await user.keyboard('{ArrowLeft}');
    expect(screen.getByRole('radio', { name: 'after await' })).toBeChecked();
    expect(position()).toBe('Step 7 of 18');
    // Space presses "Show me", and does not play the steps
    act(() => screen.getByRole('button', { name: 'Show me' }).focus());
    await user.keyboard(' ');
    expect(position()).toBe('Step 8 of 18');
    expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument();
  });

  it('says the question after the step, and nothing of the step behind it', async () => {
    const user = await open('?example=event-loop-story');
    await user.click(predictSwitch());
    await run(user);
    await press('End');
    await waitFor(() =>
      expect(said()).toHaveTextContent(
        /^Step 7 of 18, line 14: .*\. A question before the next step: What does the Console print next\?$/
      )
    );
    expect(said()).not.toHaveTextContent('script end');
  });

  it('turned on after a run, runs the example again from the start', async () => {
    const user = await open('?example=event-loop-story');
    await run(user);
    await press('End');
    expect(mocks.runs).toBe(1);
    await user.click(predictSwitch());
    expect(mocks.runs).toBe(2);
    expect(position()).toBe('Step 1 of 18');
    expect(log()).toHaveTextContent(/^Nothing to show yet$/);
  });

  it('turned on with Trace off, turns Trace on', async () => {
    const user = await open('?example=event-loop-story');
    await user.click(screen.getByRole('checkbox', { name: 'Trace' }));
    await user.click(predictSwitch());
    expect(screen.getByRole('checkbox', { name: 'Trace' })).toBeChecked();
  });

  it('says that nothing is asked when Trace is turned off again', async () => {
    const user = await open('?example=event-loop-story');
    await user.click(predictSwitch());
    expect(screen.getByText(/^Stops before 3 steps/)).toBeInTheDocument();
    await user.click(screen.getByRole('checkbox', { name: 'Trace' }));
    expect(screen.getByText(/^Trace is off, so nothing is asked\./)).toBeInTheDocument();
    expect(screen.queryByText(/^Stops before/)).not.toBeInTheDocument();
    await user.click(screen.getByRole('checkbox', { name: 'Trace' }));
    expect(screen.getByText(/^Stops before 3 steps/)).toBeInTheDocument();
  });

  it('still shows what is printed after the Console was cleared partway', async () => {
    const user = await open('?example=event-loop-story');
    await user.click(predictSwitch());
    await run(user);
    await press('End');
    expect(log()).toHaveTextContent(/^before await$/);
    await user.click(screen.getByRole('button', { name: 'Clear console' }));
    expect(log()).toHaveTextContent(/^Nothing to show yet$/);
    await user.click(screen.getByRole('button', { name: 'Show me' }));
    expect(log()).toHaveTextContent(/^script end$/);
    // What was cleared stays cleared, on the way back and with Predict off
    await press('ArrowLeft');
    expect(log()).toHaveTextContent(/^Nothing to show yet$/);
    await user.click(predictSwitch());
    expect(log()).toHaveTextContent(/^script end.*timeout$/);
    // At the end nothing is to come, and the Console is empty as always
    await user.click(screen.getByRole('button', { name: 'Clear console' }));
    expect(log()).toHaveTextContent(/^Run code to see/);
  });

  it('turned off, opens every step and the whole Console', async () => {
    const user = await open('?example=event-loop-story');
    await user.click(predictSwitch());
    await run(user);
    await press('End');
    await user.click(predictSwitch());
    expect(question(/Question 1/)).not.toBeInTheDocument();
    expect(log()).toHaveTextContent(/timeout$/);
    expect(position()).toBe('Step 7 of 18');
    act(() => (document.activeElement as HTMLElement).blur());
    await press('End');
    expect(position()).toBe('Step 18 of 18');
  });

  it('ends for the run once the code is changed, even if it is changed back', async () => {
    const user = await open('?example=event-loop-story');
    await user.click(predictSwitch());
    await run(user);
    await press('End');
    await user.click(screen.getByRole('button', { name: 'add a line' }));
    expect(question(/Question 1/)).not.toBeInTheDocument();
    expect(predictSwitch()).toBeDisabled();
    expect(predictSwitch()).not.toBeChecked();
    expect(screen.getByText(/Off for code you changed/)).toBeInTheDocument();
    expect(log()).toHaveTextContent(/timeout$/);

    await user.click(screen.getByRole('button', { name: 'take it back' }));
    expect(question(/Question 1/)).not.toBeInTheDocument();
    // The switch is as the learner left it, for the next run
    expect(predictSwitch()).toBeChecked();
    await run(user);
    expect(screen.getByText('Step on: 3 questions to come.')).toBeInTheDocument();
  });

  it('comes in front in a narrow window when the learner steps on from another tab', async () => {
    mockScreen({ [TABBED_QUERY]: true });
    const user = await open('?example=event-loop-story');
    await user.click(screen.getByRole('tab', { name: /Trace/ }));
    await user.click(predictSwitch());
    await run(user);
    await press('End');
    await user.click(screen.getByRole('tab', { name: /Editor/ }));
    act(() => (document.activeElement as HTMLElement).blur());
    await press('ArrowRight');
    expect(screen.getByRole('tab', { name: /Trace/ })).toHaveAttribute('aria-selected', 'true');
    expect(question(/Question 1 of 3/)).toHaveFocus();
  });

  it('takes a lens out of full screen, where the question would not show', async () => {
    const exitFullscreen = vi.fn().mockResolvedValue(undefined);
    Object.assign(document, { exitFullscreen });
    const user = await open('?example=event-loop-story');
    await user.click(predictSwitch());
    await run(user);
    Object.defineProperty(document, 'fullscreenElement', {
      configurable: true,
      value: document.body,
    });
    await press('ArrowRight');
    expect(exitFullscreen).not.toHaveBeenCalled();
    await press('End');
    expect(exitFullscreen).toHaveBeenCalledOnce();

    // Back in full screen for a look at the drawing: stepping on goes to the question
    act(() => (document.activeElement as HTMLElement).blur());
    await press('ArrowRight');
    expect(exitFullscreen).toHaveBeenCalledTimes(2);
    expect(question(/Question 1 of 3/)).toHaveFocus();
    Reflect.deleteProperty(document, 'fullscreenElement');
    Reflect.deleteProperty(document, 'exitFullscreen');
  });

  it.skipIf(!pythonSupported)(
    'keeps what Python printed back until the last question is answered',
    async () => {
      const { steps, printed } = runPython(codeOf('python-aliasing'));
      mocks.python = {
        trace: { steps, outcome: 'completed' } satisfies Trace,
        printed: printed.split('\n'),
      };
      const user = await open('?example=python-aliasing');
      await user.click(predictSwitch());
      await run(user);
      await press('End');
      expect(question(/What does shopping hold after it\?/)).toBeInTheDocument();
      expect(log()).toHaveTextContent(/^Nothing to show yet$/);
      expect(screen.getByText(/once every question is answered/)).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Show me' }));
      expect(log()).toHaveTextContent('same object? True False');
    }
  );
});
