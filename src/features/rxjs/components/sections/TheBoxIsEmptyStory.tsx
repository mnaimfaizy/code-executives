import React, { useRef } from 'react';
import { usePhoneScreen, useStoryViewer } from '../../../../shared/hooks';
import StoryCaption from '../../../../shared/components/viz/StoryCaption';
import StoryCodePanel from '../../../../shared/components/viz/StoryCodePanel';
import StoryConsole from '../../../../shared/components/viz/StoryConsole';
import StoryControls from '../../../../shared/components/viz/StoryControls';
import { useStoryPlayback } from '../../../../shared/components/viz/useStoryPlayback';
import { STORY_PHONE_BLEED, STORY_SPLIT } from '../../../../shared/components/viz/storyLayout';
import { STORY_BEATS, STORY_CODE, consoleAt, lineNote } from '../../utils/theBoxIsEmptyStory';
import TheBoxIsEmpty2D from '../visualizations/2d/TheBoxIsEmpty2D';

const CODE_LINES = STORY_CODE.split('\n');

/** Why an answer still comes after the search box is cleared. 2D only, so there is no toggle. */
const TheBoxIsEmptyStory: React.FC = () => {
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
      aria-label="The box is empty story. Use the left and right arrow keys to step."
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-1 rounded-t-2xl max-sm:rounded-none bg-gradient-to-r from-purple-600 via-pink-400 to-purple-600" />

      <div className="mb-4">
        <h3 className="text-2xl font-bold tracking-tight text-purple-800">
          The box is empty. Why does an answer still come?
        </h3>
        <p className="mt-1 max-w-3xl text-sm text-slate-700">
          <StoryCaption text="Someone types into a search box and then clears it. Each line shows one step of the chain, with the time from left to right. A search here takes 300 ms. It is only a timer, and no request is sent. Watch which texts reach `switchMap`." />
        </p>
      </div>

      {/* The code is above the picture until the page is wide enough for both: see storyLayout. */}
      <div className={STORY_SPLIT.row}>
        <div className={STORY_SPLIT.aside}>
          <div className="min-w-0">
            <StoryCodePanel lines={CODE_LINES} activeLine={beat.line} />
            {/* Keeps its line when it is empty, so nothing below moves from beat to beat. */}
            <p className="mt-2 min-h-5 text-sm text-slate-700" data-testid="line-note">
              {lineNote(beat)}
            </p>
          </div>

          <div className="flex min-w-0 flex-col gap-3">
            <div
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
              aria-live="polite"
            >
              <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-purple-700">
                Beat {index + 1} / {STORY_BEATS.length}
              </div>
              <h4 className="mb-2 text-base font-bold text-slate-900">{beat.title}</h4>
              <p className="text-sm leading-relaxed text-slate-700">
                <StoryCaption text={beat.caption} />
              </p>
            </div>
            <StoryConsole {...consoleAt(index)} />
          </div>
        </div>

        <div className={STORY_SPLIT.viewer}>
          <div
            data-viz-viewer
            data-view="2d"
            // No fixed height: the width sizes the drawing. In full screen the height decides.
            className={`relative overflow-hidden rounded-xl border border-slate-300 bg-white shadow-lg ${
              fullscreen.isFullscreen && !phone ? 'h-[75vh]' : 'w-full'
            }`}
          >
            <TheBoxIsEmpty2D beat={beat} orientation={phone ? 'phone' : 'desktop'} />
          </div>

          <StoryControls
            beats={STORY_BEATS}
            playback={playback}
            fullscreen={fullscreen}
            accent="purple"
          />
        </div>
      </div>
    </div>
  );
};

export default TheBoxIsEmptyStory;
