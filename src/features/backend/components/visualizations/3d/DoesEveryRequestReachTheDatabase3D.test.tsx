import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, waitFor } from '@testing-library/react';
import DoesEveryRequestReachTheDatabase3D from './DoesEveryRequestReachTheDatabase3D';
import { STORY_BEATS } from '../../../utils/doesEveryRequestReachTheDatabaseStory';
import type { CameraState } from '../../../../../shared/components/viz/viewerCamera';
import { stubWebGL } from '../../../../../test/webgl';
import { stepMs } from '../doesEveryRequestReachTheDatabaseMotion';
import { counterText, linkLabelsOf, tierLabelsOf } from './doesEveryRequestReachTheDatabaseLayout';

/*
 * The real Canvas, the real drei `Html` and the real three renderer, over a WebGL context that
 * does nothing (`src/test/webgl.ts`).
 */

const CAMERA: CameraState = { preset: 'iso', hold: false, pan: false, command: null };

describe('DoesEveryRequestReachTheDatabase3D', () => {
  beforeEach(() => stubWebGL());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const view = (i: number, instant: boolean) => (
    <DoesEveryRequestReachTheDatabase3D beat={STORY_BEATS[i]} camera={CAMERA} instant={instant} />
  );
  const cardsIn = (container: HTMLElement) =>
    Object.fromEntries(
      [...container.querySelectorAll<HTMLElement>('[data-label]')].map((card) => [
        card.dataset.label,
        card.textContent,
      ])
    );
  const wanted = (i: number) =>
    Object.fromEntries(
      [...tierLabelsOf(STORY_BEATS[i]), ...linkLabelsOf(STORY_BEATS[i])].map(({ id, lines }) => [
        id,
        lines.map(({ text }) => text).join(''),
      ])
    );

  it('mounts every beat with the labels and the counter of the layout', async () => {
    const { container, rerender, getByTestId } = render(view(0, true));
    for (let i = 0; i < STORY_BEATS.length; i++) {
      rerender(view(i, true));
      await waitFor(() => expect(cardsIn(container), STORY_BEATS[i].id).toEqual(wanted(i)));
      expect(getByTestId('counter')).toHaveTextContent(counterText(STORY_BEATS[i]));
    }
  });

  it('marks the counter on the beats that are about it, as the 2D drawing does', () => {
    const { container, rerender } = render(view(0, true));
    const marked = STORY_BEATS.filter((_, i) => {
      rerender(view(i, true));
      return container.querySelector('[data-testid="counter"] [data-marked="true"]');
    });
    expect(marked.map(({ id }) => id)).toEqual(['database-read', 'hit', 'refill']);
  });

  it('lets the hops appear in order, and counts a read with its hop', async () => {
    const last = STORY_BEATS.length - 1;
    const { container, rerender, getByTestId } = render(view(last - 1, false));
    await waitFor(() => expect(cardsIn(container)).toEqual(wanted(last - 1)));
    vi.useFakeTimers();
    rerender(view(last, false));
    expect(getByTestId('counter')).toHaveTextContent('database reads: 1 · time: 25 s');
    for (let i = 0; i < 4; i++) act(() => vi.advanceTimersByTime(stepMs(9) + 1));
    expect(getByTestId('counter')).toHaveTextContent('database reads: 2 · time: 25 s');
    for (let i = 0; i < 4; i++) act(() => vi.advanceTimersByTime(stepMs(9) + 1));
    vi.useRealTimers();
    await waitFor(() => expect(cardsIn(container)).toEqual(wanted(last)));
  });
});
