import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import ShipAFeature3D from './ShipAFeature3D';
import {
  GRAPH_REGIONS,
  allPickSets,
  routeFor,
  type ScenarioBeat,
} from '../../../utils/shipAFeatureScenario';
import type { CameraState } from '../../../../../shared/components/viz/viewerCamera';
import { runFrames, stubWebGL } from '../../../../../test/webgl';

const CAMERA: CameraState = { preset: 'iso', hold: false, pan: false, command: null };

describe.each([
  ['a wide viewer', { width: 800, height: 500 }],
  ['a phone', { width: 374, height: 660 }],
])('ShipAFeature3D on %s', (_, size) => {
  beforeEach(() => stubWebGL(size));
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it.each(allPickSets().map((picks) => [picks.join(' > '), picks] as const))(
    'labels every commit and every ref of every beat on the route "%s"',
    async (_route, picks) => {
      const errors = vi.spyOn(console, 'error');
      const beats = routeFor([...picks]);
      const view = (beat: ScenarioBeat) => <ShipAFeature3D beat={beat} camera={CAMERA} instant />;
      const { container, rerender } = render(view(beats[0]));
      const label = (attr: string, id: string) => container.querySelector(`[data-${attr}="${id}"]`);

      for (const beat of beats) {
        rerender(view(beat));
        const commits = GRAPH_REGIONS.flatMap((r) => beat.regions[r].commits);
        const refs = GRAPH_REGIONS.flatMap((r) => beat.regions[r].refs);
        await waitFor(() => {
          for (const c of commits) expect(label('commit', c.id)).toHaveTextContent(c.sha);
          for (const r of refs) expect(label('ref', r.id)).toHaveTextContent(r.name);
        });
        await runFrames(1);
        for (const c of commits) {
          const text = label('commit', c.id)?.textContent ?? '';
          expect(text.includes('reflog only')).toBe(c.state === 'reflog-only');
          expect(text.includes('unreachable')).toBe(c.state === 'unreachable');
        }
      }
      expect(errors).not.toHaveBeenCalled();
    }
  );
});
