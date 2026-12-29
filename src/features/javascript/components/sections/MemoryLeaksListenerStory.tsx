import React, { useRef } from 'react';
import { usePhoneScreen, useStoryViewer } from '../../../../shared/hooks';
import StoryCodePanel from '../../../../shared/components/viz/StoryCodePanel';
import StoryControls from '../../../../shared/components/viz/StoryControls';
import TryInPlaygroundLink from '../../../../shared/components/viz/TryInPlaygroundLink';
import { useStoryPlayback } from '../../../../shared/components/viz/useStoryPlayback';
import { STORY_PHONE_BLEED } from '../../../../shared/components/viz/storyLayout';
import StackHeapView2D from '../../../../shared/components/viz/stackheap/StackHeapView2D';
import { portraitPlan } from '../../../../shared/components/viz/stackheap/portraitGeometry';
import { HEAP_GRID, STORY_CODE, STORY_BEATS } from '../../utils/memoryLeaksListenerStory';

const CODE_LINES = STORY_CODE.split('\n');
/** The phone drawing, laid out once for all beats so it keeps one size. */
const PORTRAIT_PLAN = portraitPlan(STORY_BEATS);

/**
 * Where this story puts its code: always above the picture. Its heap is three columns, a drawing
 * 1030 units wide, so beside the code its labels would fall under 10px; the picture keeps the
 * section's full width instead. Written out whole for Tailwind.
 */
const LISTENER_LAYOUT = {
  row: 'flex min-w-0 flex-col gap-3',
  aside: 'grid min-w-0 gap-3 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]',
  viewer: 'flex min-w-0 flex-col gap-2',
} as const;

/**
 * The memory leaks story, drawn by the shared stack-and-heap 2D view. It has no 3D view: the
 * path to the panel reads left to right, so depth would carry no meaning.
 */
const MemoryLeaksListenerStory: React.FC = () => {
  const playback = useStoryPlayback(STORY_BEATS.length);
  const { index, go } = playback;
  const rootRef = useRef<HTMLDivElement>(null);

  const beat = STORY_BEATS[index];
  const phone = usePhoneScreen();

  const viewer = useStoryViewer({ rootRef, is3D: false, step: go });
  const fullscreen = viewer.fullscreen.isFullscreen;

  return (
    <div
      ref={rootRef}
      className={`relative w-full border bg-gradient-to-br from-slate-50 to-slate-200 p-4 shadow-xl sm:p-6 ${
        fullscreen
          ? 'h-full overflow-y-auto bg-white'
          : `overflow-hidden rounded-2xl ${STORY_PHONE_BLEED}`
      }`}
      onKeyDown={viewer.onKeyDown}
      tabIndex={0}
      aria-label="Memory leaks story. Use the left and right arrow keys to step."
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-1 rounded-t-2xl max-sm:rounded-none bg-gradient-to-r from-indigo-500 via-violet-500 to-indigo-500" />

      <div className="mb-4">
        <h3 className="bg-gradient-to-tr from-indigo-500 to-violet-500 bg-clip-text text-2xl font-bold tracking-tight text-transparent">
          Memory Leaks: why is the removed panel still in memory?
        </h3>
        <p className="mt-1 text-xs text-slate-600">
          An {STORY_BEATS.length}-beat story. A panel is removed from the page and stays in memory.
          Follow the references to see what holds it, and what lets it go.
        </p>
      </div>

      {/* The code is above the picture at every width: see LISTENER_LAYOUT. */}
      <div className={LISTENER_LAYOUT.row}>
        {/* Code + narration */}
        <div className={LISTENER_LAYOUT.aside}>
          <StoryCodePanel lines={CODE_LINES} activeLine={beat.line} />

          <div
            className="flex-1 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
            aria-live="polite"
          >
            <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-indigo-600">
              Beat {index + 1} / {STORY_BEATS.length}
            </div>
            <h4 className="mb-2 text-base font-bold text-slate-900">{beat.title}</h4>
            <p className="text-sm leading-relaxed text-slate-700">{beat.caption}</p>
          </div>
        </div>

        {/* Viewer */}
        <div className={LISTENER_LAYOUT.viewer}>
          <div
            data-viz-viewer
            // No fixed height, so the drawing is as large as the width allows.
            className={`relative overflow-hidden rounded-xl border border-slate-300 bg-white shadow-lg ${
              fullscreen && !phone ? 'h-[75vh]' : ''
            }`}
          >
            <StackHeapView2D
              snapshot={beat}
              focus={beat.focus}
              gcPhase={beat.gcPhase}
              grid={HEAP_GRID}
              orientation={phone ? 'portrait' : 'landscape'}
              plan={PORTRAIT_PLAN}
              label={`Stack and heap: ${beat.title}`}
            />
          </div>

          <StoryControls beats={STORY_BEATS} playback={playback} fullscreen={viewer.fullscreen} />
        </div>
      </div>

      <div className="mt-3">
        <TryInPlaygroundLink
          example="memory-leaks-listener-story"
          lens="stack-heap"
          step={beat.playgroundStep}
        >
          a small version of this program opens there, with a <code>Set</code> in place of the
          window’s list, because the Playground cannot see a real one.{' '}
          {beat.playgroundStep
            ? 'It is already run, at the step that matches this beat, and at the last step the panel is unreachable.'
            : 'Run it and watch the panel become unreachable at the end.'}{' '}
          Then delete line 6{beat.playgroundStep ? ', run it again' : ''} and see it stay.
        </TryInPlaygroundLink>
      </div>
    </div>
  );
};

export default MemoryLeaksListenerStory;
