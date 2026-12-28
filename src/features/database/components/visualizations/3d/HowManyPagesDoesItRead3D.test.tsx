import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import HowManyPagesDoesItRead3D from './HowManyPagesDoesItRead3D';
import { STORY_BEATS } from '../../../utils/howManyPagesDoesItReadStory';
import type { CameraState } from '../../../../../shared/components/viz/viewerCamera';
import { stubWebGL } from '../../../../../test/webgl';
import { labelsOf } from './howManyPagesDoesItReadLayout';

/*
 * The real Canvas, the real drei `Html` and the real three renderer, over a WebGL context that
 * does nothing (`src/test/webgl.ts`).
 */

const CAMERA: CameraState = { preset: 'iso', hold: false, pan: false, command: null };

describe('HowManyPagesDoesItRead3D', () => {
  beforeEach(() => stubWebGL());
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('mounts every beat with the labels of the layout', async () => {
    const view = (i: number) => (
      <HowManyPagesDoesItRead3D beat={STORY_BEATS[i]} camera={CAMERA} instant />
    );
    const { container, rerender } = render(view(0));
    for (let i = 0; i < STORY_BEATS.length; i++) {
      rerender(view(i));
      const wanted = Object.fromEntries(
        labelsOf(STORY_BEATS[i]).map(({ id, lines }) => [id, lines.map((l) => l.text).join('')])
      );
      await waitFor(() => {
        const cards = [...container.querySelectorAll<HTMLElement>('[data-page-label]')];
        expect(
          Object.fromEntries(cards.map((card) => [card.dataset.pageLabel, card.textContent])),
          STORY_BEATS[i].id
        ).toEqual(wanted);
      });
    }
  });
});
