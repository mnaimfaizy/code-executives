import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import EventLoopView3D from './EventLoopView3D';
import type { Snapshot } from '../../snapshot';
import type { CameraState } from '../../components/viz/viewerCamera';
import { stubWebGL } from '../../../test/webgl';

/*
 * The real Canvas, the real drei `Html` and the real three renderer, over a WebGL context that
 * does nothing (`src/test/webgl.ts`).
 */

const CAMERA: CameraState = { preset: 'iso', hold: false, pan: false, command: null };

const SNAPSHOT: Snapshot = {
  frames: [{ id: 'main', name: 'main()', slots: [] }],
  objects: [],
  microtasks: [{ id: 'onResolved', label: 'onResolved', source: 'promise' }],
  tasks: [],
  timers: [],
};

const REGIONS = ['stack', 'microtasks', 'tasks', 'timers'];
const UNMOUNT_WHILE_RENDERING = /synchronously unmount a root/;

describe('EventLoopView3D', () => {
  let errors: MockInstance<typeof console.error>;

  beforeEach(() => {
    errors = vi.spyOn(console, 'error');
    stubWebGL();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const view = (snapshot: Snapshot) => (
    <EventLoopView3D
      snapshot={snapshot}
      focus={[]}
      label="3D view of the event loop"
      camera={CAMERA}
      instant
    />
  );
  const unmountErrors = () =>
    errors.mock.calls.filter(([message]) => UNMOUNT_WHILE_RENDERING.test(String(message)));
  /** Long enough for an unmount React had to put off to run, and empty a label again. */
  const settle = () => new Promise((resolve) => setTimeout(resolve, 100));

  /*
   * The bug this pins: the scene's first caption, "CALL STACK", was mounted and then left
   * empty for good, because drei moved every label to the event target during the commit that
   * mounted the scene. With no `portal` on the captions this test fails on that caption, and
   * re-rendering the caption does not fill it again.
   */
  it('shows every region caption on first load, and never moves a label', async () => {
    const { container } = render(view(SNAPSHOT));
    const caption = (region: string) =>
      container.querySelector(`[data-viz-region="${region}"]`)?.textContent ?? '';

    await waitFor(() => expect(caption('timers')).toContain('TIMERS'));
    await settle();

    expect(REGIONS.map(caption)).toEqual([
      expect.stringContaining('CALL STACK'),
      expect.stringContaining('MICROTASK QUEUE'),
      expect.stringContaining('TASK QUEUE'),
      expect.stringContaining('TIMERS'),
    ]);
    expect(container.querySelector('[data-viz-entry="onResolved"]')).toHaveTextContent(
      'onResolved'
    );
    // Every label hangs from the Canvas's outer element: where LabelFramer looks for them.
    const host = screen.getByRole('img', { name: '3D view of the event loop' });
    const labels = container.querySelectorAll('[data-viz-region], [data-viz-label]');
    expect(labels.length).toBeGreaterThanOrEqual(6);
    for (const label of labels) {
      expect(label.closest('[style*="translate3d"]')?.parentElement).toBe(host);
    }
    expect(unmountErrors()).toEqual([]);
  });

  it('draws the next snapshot without unmounting a label while React renders', async () => {
    const { container, rerender } = render(view(SNAPSHOT));
    await waitFor(() =>
      expect(container.querySelector('[data-viz-entry="onResolved"]')).toBeInTheDocument()
    );

    rerender(
      view({ ...SNAPSHOT, tasks: [{ id: 'onTimeout', label: 'onTimeout', source: 'timeout' }] })
    );
    await waitFor(() =>
      expect(container.querySelector('[data-viz-entry="onTimeout"]')).toHaveTextContent('onTimeout')
    );
    await settle();

    expect(container.querySelector('[data-viz-region="stack"]')).toHaveTextContent('CALL STACK');
    expect(unmountErrors()).toEqual([]);
  });
});
