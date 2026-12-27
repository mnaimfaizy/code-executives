import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { stubWebGL } from '../../../../../test/webgl';
import { pythonSupported, runPython } from '../../../instrumentation/pythonForTests';
import { examples } from '../../../utils/examples';

vi.mock('../../../../../shared/utils/webgl', () => ({ canUseWebGL: () => true }));

import StackHeapLens from './StackHeapLens';

/*
 * A Python program, traced by a real Python and drawn by the real lens: the same views as for
 * JavaScript, so what is pinned here is that Python's steps hold what they need. The 3D view runs
 * over a WebGL context that does nothing (`src/test/webgl.ts`).
 */
describe.skipIf(!pythonSupported)('StackHeapLens, for the Python aliasing example', () => {
  const example = examples.find(({ id }) => id === 'python-aliasing')!;
  const steps = pythonSupported ? runPython(example.code).steps : [];
  const end = steps.length - 1;
  const chooseView = (view: string) =>
    window.localStorage.setItem('code-executives.playground.stack-heap.view', view);

  beforeEach(() => window.localStorage.clear());
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('draws one list with two arrows, and the copy apart, in 2D', () => {
    const { container } = render(<StackHeapLens steps={steps} index={end} />);
    const arrows = [...container.querySelectorAll('[data-viz-ref]')];
    const [shopping, sameList, copied] = ['shopping', 'same_list', 'copied'].map((name) =>
      arrows.find((arrow) => arrow.getAttribute('data-viz-ref') === `frame-0.${name}`)
    );
    expect(arrows).toHaveLength(3);
    for (const arrow of [shopping, sameList, copied]) expect(arrow).toBeInTheDocument();

    const lists = [...container.querySelectorAll('[data-viz-entity="array"]')];
    expect(lists.map((list) => list.textContent)).toEqual([
      "list  #o1[0]: 'milk'[1]: 'eggs'[2]: 'bread'",
      "list  #o2[0]: 'milk'[1]: 'eggs'",
    ]);
    expect(container.querySelectorAll('[data-viz-unreachable]')).toHaveLength(0);
    expect(screen.getByRole('img')).toHaveAccessibleName(/Heap: 2 objects\./);
    expect(screen.getByTestId('stack-heap-lens-notes')).toHaveTextContent('');
  });

  it('draws the call that changes the list with a third name for it', () => {
    const inCall = steps.findIndex((step) => step.snapshot.frames.length === 2);
    const { container } = render(<StackHeapLens steps={steps} index={inCall} />);
    expect(container.querySelector('[data-viz-ref="frame-1.items"]')).toBeInTheDocument();
    expect(steps[inCall].snapshot.frames[1].slots[0]).toEqual({ name: 'items', refId: 'o1' });
  });

  it('draws the same step in 3D', async () => {
    stubWebGL();
    chooseView('3d');
    const { container } = render(<StackHeapLens steps={steps} index={end} />);
    await waitFor(
      () => {
        expect(container.querySelector('[data-viz-viewer]')).toHaveAttribute('data-view', '3d');
        expect(container.querySelector('canvas')).toBeInTheDocument();
        expect(container.textContent).toMatch(/'bread'/);
      },
      { timeout: 10_000 }
    );
    expect(container.textContent).toContain('#o1');
    expect(container.textContent).toContain('#o2');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  }, 15_000);
});
