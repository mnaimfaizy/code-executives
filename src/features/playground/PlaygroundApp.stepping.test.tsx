/**
 * Stepping by keyboard from inside a lens, and what a screen reader hears of it. The lenses, the
 * step controls and the narration are the real ones; the editor and the runners are mocked.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { traceSync } from './tracer';

const mocks = vi.hoisted(() => ({ execute: vi.fn() }));

vi.mock('./components/editor/MonacoEditor', () => ({
  __esModule: true,
  default: () => <div data-testid="mock-editor" />,
}));
vi.mock('./components/execution/SandboxFrame', () => ({
  __esModule: true,
  default: () => <iframe title="sandbox" />,
}));
vi.mock('./components/theme/SpaceBackground', () => ({ __esModule: true, default: () => null }));
vi.mock('./components/theme/playground-theme.css', () => ({}));
vi.mock('../../shared/utils/webgl', () => ({ canUseWebGL: () => true }));
vi.mock('../../shared/viz3d/stackheap/StackHeapView3D', () => ({
  default: ({ camera }: { camera: { command: { kind: string } | null } }) => (
    <div data-testid="scene-3d" data-command={camera.command?.kind} />
  ),
}));
vi.mock('./hooks/useSandbox', () => ({
  useSandbox: () => ({
    sandboxRef: { current: null },
    execute: mocks.execute,
    runCheck: vi.fn(),
    reportError: vi.fn(),
    terminate: vi.fn(),
    isRunning: false,
    entries: [],
    clearEntries: vi.fn(),
    error: null,
  }),
}));

import PlaygroundApp from './PlaygroundApp';

const said = () => screen.getByTestId('step-narration');
const position = () => screen.getByText(/^Step \d+ of \d+$/).textContent;

/** Opens the Playground on the stack-and-heap lens and runs a program of four steps */
async function openAndRun(): Promise<HTMLElement> {
  window.history.replaceState(null, '', '/playground?lens=stack-heap');
  render(<PlaygroundApp />);
  await act(async () => {
    fireEvent.keyDown(window, { key: 'Enter', ctrlKey: true });
  });
  return screen.findByTestId('stack-heap-lens');
}

describe('Stepping with the focus in the lens', () => {
  beforeEach(() => {
    localStorage.clear();
    mocks.execute.mockResolvedValue({
      error: null,
      trace: traceSync('const a = [1];\nconst b = a;\nb.push(2);'),
    });
  });
  afterEach(() => {
    localStorage.clear();
    window.history.replaceState(null, '', '/');
  });

  it('steps from the drawing with every stepping key, and says each step', async () => {
    const user = userEvent.setup();
    const lens = await openAndRun();
    act(() =>
      within(lens)
        .getByRole('group', { name: /Stack and heap drawing/ })
        .focus()
    );
    await waitFor(() => expect(said()).toHaveTextContent('Step 1 of 4, line 1: the run starts.'));

    await user.keyboard('{ArrowRight}{ArrowRight}');
    expect(position()).toBe('Step 3 of 4');
    await waitFor(() =>
      expect(said()).toHaveTextContent('Step 3 of 4, line 2: b in global points to Array #o1.')
    );
    await user.keyboard('{ArrowLeft}');
    expect(position()).toBe('Step 2 of 4');
    await user.keyboard('{End}');
    expect(position()).toBe('Step 4 of 4');
    await user.keyboard('{Home}');
    expect(position()).toBe('Step 1 of 4');
  });

  it('opens the table with Space, and steps from inside it', async () => {
    const user = userEvent.setup();
    const lens = await openAndRun();
    act(() => within(lens).getByRole('button', { name: 'Table' }).focus());
    await user.keyboard(' ');
    const table = within(lens).getByRole('region', { name: 'The step as a table' });
    expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument(); // not playing

    act(() => table.focus());
    await user.keyboard('{ArrowRight}');
    expect(position()).toBe('Step 2 of 4');
    expect(table).toHaveTextContent('Array #o1');
    expect(table).toHaveFocus();
  });

  it('orbits the 3D view with Shift + arrows without stepping', async () => {
    const user = userEvent.setup();
    const lens = await openAndRun();
    const to3D = within(lens).getByRole('radio', { name: /3d/i });
    await user.click(to3D);
    const scene = await screen.findByTestId('scene-3d');

    await user.keyboard('{Shift>}{ArrowRight}{/Shift}');
    expect(scene).toHaveAttribute('data-command', 'orbit');
    expect(position()).toBe('Step 1 of 4');
    await user.keyboard('{ArrowRight}');
    expect(position()).toBe('Step 2 of 4');
  });

  it('leaves the arrows to the browser when Alt is held', async () => {
    await openAndRun();
    fireEvent.keyDown(document.body, { key: 'End' });
    // fireEvent returns false when the page prevented the default
    expect(fireEvent.keyDown(document.body, { key: 'ArrowLeft', altKey: true })).toBe(true);
    expect(position()).toBe('Step 4 of 4');
  });
});
