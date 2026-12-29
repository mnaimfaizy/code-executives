import React, { useRef } from 'react';
import { usePhoneScreen, useStoryViewer } from '../../../../shared/hooks';
import StoryCodePanel from '../../../../shared/components/viz/StoryCodePanel';
import StoryControls from '../../../../shared/components/viz/StoryControls';
import TryInPlaygroundLink from '../../../../shared/components/viz/TryInPlaygroundLink';
import { useStoryPlayback } from '../../../../shared/components/viz/useStoryPlayback';
import { STORY_PHONE_BLEED, STORY_SPLIT } from '../../../../shared/components/viz/storyLayout';
import StackHeapView2D from '../../../../shared/components/viz/stackheap/StackHeapView2D';
import { portraitPlan } from '../../../../shared/components/viz/stackheap/portraitGeometry';
import { STORY_CODE, STORY_BEATS } from '../../utils/callStackRecursionStory';

const CODE_LINES = STORY_CODE.split('\n');
/** The phone drawing, laid out once for all beats so it keeps one size. */
const PORTRAIT_PLAN = portraitPlan(STORY_BEATS);

/**
 * The call stack recursion story, drawn by the shared stack-and-heap 2D view. It has no 3D
 * view: a stack of frames only goes up, so depth would carry no meaning.
 */
const CallStackRecursionStory: React.FC = () => {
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
      aria-label="Call stack recursion story. Use the left and right arrow keys to step."
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-1 rounded-t-2xl max-sm:rounded-none bg-gradient-to-r from-indigo-500 via-violet-500 to-indigo-500" />

      <div className="mb-4">
        <h3 className="bg-gradient-to-tr from-indigo-500 to-violet-500 bg-clip-text text-2xl font-bold tracking-tight text-transparent">
          Recursion: what happens to each call while it waits?
        </h3>
        <p className="mt-1 text-xs text-slate-600">
          An {STORY_BEATS.length}-beat story. The same recursive function is called twice: once it
          reaches its base case and every frame returns, once it never does and the stack runs out.
        </p>
      </div>

      {/* The code is above the picture until the page is wide enough for both: see storyLayout. */}
      <div className={STORY_SPLIT.row}>
        {/* Code + narration */}
        <div className={STORY_SPLIT.aside}>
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
        <div className={STORY_SPLIT.viewer}>
          <div
            data-viz-viewer
            // Below xl: no fixed height, so the drawing is as large as the width allows.
            className={`relative overflow-hidden rounded-xl border border-slate-300 bg-white shadow-lg ${
              fullscreen && !phone ? 'h-[75vh]' : 'xl:h-[500px]'
            }`}
          >
            <StackHeapView2D
              snapshot={beat}
              focus={beat.focus}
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
          example="call-stack-recursion-story"
          lens="stack-heap"
          step={beat.playgroundStep}
        >
          the first half of this program opens there with the Stack &amp; Heap lens
          {beat.playgroundStep
            ? ', already run, at the step that matches this beat. Step through it'
            : '. Run it'}{' '}
          and watch <code>rest</code> fill in as the frames pop. Then change{' '}
          <code>factorial(3)</code> to <code>factorial(0)</code>: with Trace on, the run stops at
          its step limit; with Trace off, it runs until the engine reports the overflow.
        </TryInPlaygroundLink>
      </div>
    </div>
  );
};

export default CallStackRecursionStory;
