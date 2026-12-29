/**
 * PlaygroundApp in a window below 768px: the panes are tabs. The heavy children are mocked as
 * in PlaygroundApp.test.tsx; the pane layout, the tabs and the toolbar are the real ones.
 */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { mockScreen, restoreScreen } from '../../test/mockScreen';
import { TABBED_QUERY } from './hooks/usePaneTabs';
import { examples } from './utils/examples';
import { pythonExercises } from './exercises/pythonExercises';
import { traceSync } from './tracer';

const mocks = vi.hoisted(() => ({
  execute: vi.fn(),
  runPythonInstrumented: vi.fn(),
  reportError: vi.fn(),
  editorMounts: vi.fn(),
  entries: [] as unknown[],
}));

vi.mock('./components/editor/MonacoEditor', () => ({
  __esModule: true,
  default: function MockEditor({ onChange }: { onChange: (code: string) => void }) {
    React.useEffect(() => mocks.editorMounts(), []);
    return (
      <div data-testid="mock-editor">
        <button onClick={() => onChange('const = ;')}>break the code</button>
      </div>
    );
  },
}));

vi.mock('./components/execution/SandboxFrame', () => ({
  __esModule: true,
  default: () => <iframe title="sandbox" />,
}));

vi.mock('./components/theme/SpaceBackground', () => ({ __esModule: true, default: () => null }));

vi.mock('./components/visualizations/VisualizationCanvas', () => ({
  __esModule: true,
  default: ({ lens }: { lens: string }) => <div data-testid="mock-visualization">{lens}</div>,
}));

vi.mock('./components/theme/playground-theme.css', () => ({}));

vi.mock('./hooks/useSandbox', () => ({
  useSandbox: () => ({
    sandboxRef: { current: null },
    execute: mocks.execute,
    runCheck: vi.fn(),
    reportError: mocks.reportError,
    terminate: vi.fn(),
    isRunning: false,
    entries: mocks.entries,
    clearEntries: vi.fn(),
    error: null,
  }),
}));

vi.mock('./hooks/usePyodide', () => ({
  usePyodide: () => ({
    runPython: vi.fn(),
    runPythonInstrumented: mocks.runPythonInstrumented,
    runCheck: vi.fn(),
    reportError: vi.fn(),
    terminate: vi.fn(),
    loadingState: { status: 'idle' },
    isReady: false,
    isRunning: false,
    entries: [],
    clearEntries: vi.fn(),
    error: null,
    preload: vi.fn(),
  }),
}));

import PlaygroundApp from './PlaygroundApp';

const PANES = {
  Editor: 'editor-pane',
  Trace: 'lens-pane',
  Task: 'side-pane',
  Console: 'side-pane',
};

/** The tab in front, after checking that its pane shows and the others do not */
function front(): string {
  const label = screen.getByRole('tab', { selected: true }).firstChild!.textContent!;
  for (const id of new Set(Object.values(PANES))) {
    const pane = screen.getByTestId(id);
    if (id === PANES[label as keyof typeof PANES]) expect(pane).toBeVisible();
    else expect(pane).not.toBeVisible();
  }
  return label;
}

const tab = (name: string): HTMLElement => screen.getByRole('tab', { name: new RegExp(name) });

async function run(): Promise<void> {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Run code' }));
  });
}

let view: ReturnType<typeof mockScreen>;

function open(search = ''): void {
  window.history.replaceState(null, '', `/playground${search}`);
  render(<PlaygroundApp />);
}

describe('PlaygroundApp below 768px', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    mocks.entries = [];
    mocks.execute.mockResolvedValue({
      error: null,
      trace: traceSync('const a = 1;\nconst b = 2;'),
    });
    view = mockScreen({ [TABBED_QUERY]: true });
  });

  afterEach(() => {
    restoreScreen();
    window.history.replaceState(null, '', '/');
  });

  it('shows one pane at a time behind one row of tabs, with no dividers', () => {
    open();
    expect(screen.getAllByRole('tablist')).toHaveLength(1);
    expect(screen.getAllByRole('tab').map((item) => item.textContent)).toEqual([
      'Editor',
      'Trace',
      'Task',
      'Console',
    ]);
    expect(screen.queryByRole('separator')).toBeNull();
    expect(front()).toBe('Editor');
    for (const name of ['Trace', 'Task', 'Console', 'Editor']) {
      fireEvent.click(tab(name));
      expect(front()).toBe(name);
      expect(screen.getByRole('tabpanel', { name: new RegExp(name) })).toBeInTheDocument();
    }
  });

  it('chooses the lens in the Trace tab, not in the toolbar', () => {
    open();
    fireEvent.click(tab('Trace'));
    const lenses = within(screen.getByTestId('lens-pane')).getByRole('radiogroup', {
      name: 'Visualization lens',
    });
    fireEvent.click(within(lenses).getByRole('radio', { name: /Stack & Heap/ }));
    expect(screen.getByTestId('mock-visualization')).toHaveTextContent('stack-heap');
  });

  it('brings a traced run in front, and stays in the Console for a learner who reads it', async () => {
    open();
    await run();
    expect(front()).toBe('Trace');
    expect(screen.getByText(/^Step 1 of/)).toBeInTheDocument();
    fireEvent.click(tab('Console'));
    await run();
    expect(front()).toBe('Console');
  });

  it('brings the Console in front for a run with Trace off', async () => {
    open();
    fireEvent.click(screen.getByLabelText('Trace', { selector: 'input' }));
    await run();
    expect(front()).toBe('Console');
  });

  it('brings the Console in front when the code did not run or left no steps', async () => {
    open();
    mocks.execute.mockResolvedValue({ error: 'boom', trace: null });
    await run();
    expect(front()).toBe('Console');

    fireEvent.click(screen.getByText('break the code'));
    fireEvent.click(tab('Editor'));
    mocks.execute.mockClear();
    await run();
    expect(mocks.execute).not.toHaveBeenCalled();
    expect(mocks.reportError).toHaveBeenCalled();
    expect(front()).toBe('Console');
  });

  it('treats a Python run the same: its steps in the Trace, or the Console without any', async () => {
    open();
    fireEvent.click(screen.getByRole('radio', { name: 'Python' }));
    const trace = traceSync('const a = 1;');
    mocks.runPythonInstrumented.mockResolvedValue({ error: null, trace });
    await run();
    expect(front()).toBe('Trace');

    fireEvent.click(tab('Editor'));
    mocks.runPythonInstrumented.mockResolvedValue({ error: 'SyntaxError', trace: null });
    await run();
    expect(front()).toBe('Console');
  });

  it('watches a check of a Python exercise in the Trace', async () => {
    const exercise = pythonExercises[0];
    mocks.runPythonInstrumented.mockResolvedValue({
      error: null,
      trace: traceSync('const a = 1;'),
    });
    open(`?exercise=${exercise.id}`);
    expect(front()).toBe('Task');
    await act(async () => {
      fireEvent.click(screen.getAllByRole('button', { name: /^Watch check/ })[0]);
    });
    expect(mocks.runPythonInstrumented).toHaveBeenCalled();
    expect(front()).toBe('Trace');
  });

  it('counts the errors on the Console tab while another is in front', () => {
    mocks.entries = [{ id: '1', type: 'error', args: ['no'], timestamp: 0 }];
    open();
    expect(tab('Console')).toHaveAccessibleName(/1\s*error/);
  });

  it('opens an exercise at its Task, watches a check in the Trace, and leaves to the Editor', async () => {
    open('?exercise=two-sum');
    expect(front()).toBe('Task');
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /^Watch check 1/ }));
    });
    expect(front()).toBe('Trace');
    fireEvent.click(tab('Task'));
    fireEvent.click(screen.getByRole('button', { name: 'Leave exercise' }));
    expect(front()).toBe('Editor');
  });

  it('shows the code of an example that was picked', () => {
    open('?exercise=two-sum');
    const example = examples.find((item) => item.language === 'javascript')!;
    fireEvent.click(screen.getByRole('button', { name: /Examples/ }));
    fireEvent.click(screen.getByRole('option', { name: new RegExp(`^${example.label}`) }));
    expect(front()).toBe('Editor');
  });

  it('opens a link to a step in the Trace', async () => {
    open(`?example=stack-heap-story&step=2`);
    expect(await screen.findByText(/^Step 2 of/)).toBeInTheDocument();
    expect(front()).toBe('Trace');
  });

  it('closes a menu on a touch outside it, which sends no mouse event on iOS', () => {
    open();
    for (const [button, shown] of [
      [/Examples/, () => screen.queryByRole('listbox')],
      [/Exercises/, () => screen.queryByRole('link', { name: /Your progress/ })],
      [/settings/, () => screen.queryByRole('dialog', { name: 'Playground settings' })],
    ] as const) {
      fireEvent.click(screen.getByRole('button', { name: button }));
      expect(shown()).toBeInTheDocument();
      fireEvent.pointerDown(document.body, { pointerType: 'touch' });
      expect(shown()).toBeNull();
    }
  });

  it('becomes three panes when the window widens, with the same editor and the same steps', async () => {
    open();
    await run();
    act(() => view.set(TABBED_QUERY, false));
    for (const id of new Set(Object.values(PANES))) expect(screen.getByTestId(id)).toBeVisible();
    expect(screen.getAllByRole('separator')).toHaveLength(2);
    expect(screen.getAllByRole('tab').map((item) => item.textContent)).toEqual(['Task', 'Console']);
    expect(screen.getByText(/^Step 1 of/)).toBeInTheDocument();
    expect(screen.getAllByRole('radiogroup', { name: 'Visualization lens' })).toHaveLength(1);
    expect(mocks.editorMounts).toHaveBeenCalledTimes(1);
  });
});
