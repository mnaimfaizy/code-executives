import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import BranchPointers3D from './BranchPointers3D';
import { STORY_BEATS, type StoryBeat } from '../../../utils/branchPointersStory';
import type { CameraState } from '../../../../../shared/components/viz/viewerCamera';
import { runFrames, stubWebGL } from '../../../../../test/webgl';

const CAMERA: CameraState = { preset: 'iso', hold: false, pan: false, command: null };

describe.each([
  ['a wide viewer', { width: 800, height: 500 }],
  ['a phone', { width: 374, height: 420 }],
])('BranchPointers3D on %s', (_, size) => {
  beforeEach(() => stubWebGL(size));
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('labels every commit and every ref of every beat, each with the word for its state', async () => {
    const errors = vi.spyOn(console, 'error');
    const view = (beat: StoryBeat) => <BranchPointers3D beat={beat} camera={CAMERA} instant />;
    const { container, rerender } = render(view(STORY_BEATS[0]));
    const label = (attr: string, id: string) => container.querySelector(`[data-${attr}="${id}"]`);

    for (const beat of STORY_BEATS) {
      rerender(view(beat));
      await waitFor(() => {
        for (const c of beat.commits) expect(label('commit', c.id)).toHaveTextContent(c.id);
        for (const r of beat.refs) expect(label('ref', r.id)).toBeInTheDocument();
      });
      await runFrames(1);
      for (const c of beat.commits) {
        const text = label('commit', c.id)?.textContent ?? '';
        expect(text.includes('reflog only')).toBe(c.state === 'reflog-only');
        expect(text.includes('unreachable')).toBe(c.state === 'unreachable');
        expect(text.includes('deleted by gc')).toBe(c.state === 'collected');
      }
    }
    expect(errors).not.toHaveBeenCalled();
  });
});
