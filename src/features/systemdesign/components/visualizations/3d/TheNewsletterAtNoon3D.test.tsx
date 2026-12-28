import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import TheNewsletterAtNoon3D from './TheNewsletterAtNoon3D';
import { routeFor, type ScenarioBeat } from '../../../utils/theNewsletterAtNoonScenario';
import { tierLabels } from './theNewsletterAtNoonLayout';
import type { CameraState } from '../../../../../shared/components/viz/viewerCamera';
import { runFrames, stubWebGL } from '../../../../../test/webgl';

const CAMERA: CameraState = { preset: 'iso', hold: false, pan: false, command: null };

describe('TheNewsletterAtNoon3D', () => {
  beforeEach(() => stubWebGL());
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it.each(['scale-up', 'scale-out'])(
    'labels the machines and shows the numbers of every beat on the way to %s',
    async (pick) => {
      const errors = vi.spyOn(console, 'error');
      const beats = routeFor([pick]);
      const view = (beat: ScenarioBeat) => (
        <TheNewsletterAtNoon3D beat={beat} camera={CAMERA} instant />
      );
      const { container, rerender } = render(view(beats[0]));
      for (const beat of beats) {
        rerender(view(beat));
        const labels = tierLabels(beat, beat.shot);
        await waitFor(() => {
          const drawn = [...container.querySelectorAll('[data-tier]')];
          expect(drawn).toHaveLength(labels.length);
          for (const { tier, lines } of labels)
            expect(container.querySelector(`[data-tier="${tier}"]`)).toHaveTextContent(
              lines.join('')
            );
        });
        const numbers = container.querySelector('[data-numbers]')!;
        expect(numbers).toHaveTextContent(
          `in ${beat.second.in} · answered ${beat.second.answered}`
        );
        expect(numbers).toHaveTextContent(`errors ${beat.second.errors}`);
        await runFrames(1);
      }
      expect(errors).not.toHaveBeenCalled();
    }
  );
});
