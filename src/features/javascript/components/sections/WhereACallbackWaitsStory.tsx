import React, { useRef } from 'react';
import { usePhoneScreen, useStoryViewer } from '../../../../shared/hooks';
import StoryCodePanel from '../../../../shared/components/viz/StoryCodePanel';
import StoryControls from '../../../../shared/components/viz/StoryControls';
import { useStoryPlayback } from '../../../../shared/components/viz/useStoryPlayback';
import { STORY_PHONE_BLEED } from '../../../../shared/components/viz/storyLayout';
import StoryConsole from '../../../../shared/components/viz/StoryConsole';
import WhereACallbackWaits2D from '../visualizations/2d/WhereACallbackWaits2D';
import { STORY_BEATS, STORY_CODE, consoleAt, idleNote } from '../../utils/whereACallbackWaitsStory';

const CODE_LINES = STORY_CODE.split('\n');

/** The story of where a callback is before it reaches a queue. 2D only, so there is no toggle. */
const WhereACallbackWaitsStory: React.FC = () => {
  const playback = useStoryPlayback(STORY_BEATS.length);
  const { index, go } = playback;
  const rootRef = useRef<HTMLDivElement>(null);
  const phone = usePhoneScreen();
  const { fullscreen, onKeyDown } = useStoryViewer({ rootRef, is3D: false, step: go });
  const beat = STORY_BEATS[index];

  return (
    <div
      ref={rootRef}
      className={`relative w-full border bg-gradient-to-br from-slate-50 to-slate-200 p-4 shadow-xl sm:p-6 ${
        fullscreen.isFullscreen
          ? 'h-full overflow-y-auto bg-white'
          : `overflow-hidden rounded-2xl ${STORY_PHONE_BLEED}`
      }`}
      onKeyDown={onKeyDown}
      tabIndex={0}
      aria-label="Where a callback waits story. Use the left and right arrow keys to step."
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-1 rounded-t-2xl max-sm:rounded-none bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-500" />

      <div className="mb-4">
        <h3 className="text-2xl font-bold tracking-tight text-emerald-700">
          Where is a callback until it runs?
        </h3>
        <p className="mt-1 max-w-3xl text-sm text-slate-700">
          One program, run once in a browser. Its events come one at a time here. In a real page
          several can be ready together, a browser may have more than one task queue, and no fixed
          order between a timer, a response and a click is promised.
        </p>
      </div>

      <div className="flex min-w-0 flex-col gap-3">
        {/* The drawing takes the full width at every size, as the Event Loop story's does. */}
        <div
          data-viz-viewer
          data-view="2d"
          className="relative overflow-hidden rounded-xl border border-slate-300 bg-white shadow-lg xl:p-2"
        >
          <WhereACallbackWaits2D beat={beat} orientation={phone ? 'portrait' : 'landscape'} />
        </div>

        <StoryControls beats={STORY_BEATS} playback={playback} fullscreen={fullscreen} />

        {/* Narration and Console beside the code; in one column the narration stays by the viewer. */}
        <div className="flex min-w-0 flex-col gap-3 xl:grid xl:grid-cols-12 xl:items-start">
          <div
            className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-sm xl:order-2 xl:col-span-4"
            aria-live="polite"
          >
            <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
              Beat {index + 1} / {STORY_BEATS.length}
            </div>
            <h4 className="mb-2 text-base font-bold text-slate-900">{beat.title}</h4>
            <p className="text-sm leading-relaxed text-slate-700">{beat.caption}</p>
          </div>

          <div className="min-w-0 xl:order-3 xl:col-span-3">
            <StoryConsole {...consoleAt(beat)} />
          </div>

          <div className="min-w-0 xl:order-1 xl:col-span-5">
            <StoryCodePanel lines={CODE_LINES} activeLine={beat.line} />
            {/* Keeps its line when it is empty, so nothing below moves from beat to beat. */}
            <p className="mt-2 min-h-5 text-sm text-slate-700" data-testid="idle-note">
              {idleNote(beat)}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default WhereACallbackWaitsStory;
