import React, { useRef } from 'react';
import { usePhoneScreen, useStoryViewer } from '../../../../shared/hooks';
import StoryCaption from '../../../../shared/components/viz/StoryCaption';
import StoryCodePanel from '../../../../shared/components/viz/StoryCodePanel';
import StoryConsole from '../../../../shared/components/viz/StoryConsole';
import StoryControls from '../../../../shared/components/viz/StoryControls';
import { useStoryPlayback } from '../../../../shared/components/viz/useStoryPlayback';
import { STORY_PHONE_BLEED, STORY_SPLIT } from '../../../../shared/components/viz/storyLayout';
import TheTimerIsAlreadyDue2D from '../visualizations/2d/TheTimerIsAlreadyDue2D';
import {
  STORY_BEATS,
  STORY_CODE,
  consoleAt,
  idleNote,
} from '../../utils/theTimerIsAlreadyDueStory';

const CODE_LINES = STORY_CODE.split('\n');

/** Why `setImmediate` runs before a timer that is already due. 2D only, so there is no toggle. */
const TheTimerIsAlreadyDueStory: React.FC = () => {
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
      aria-label="The timer is already due story. Use the left and right arrow keys to step."
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-1 rounded-t-2xl max-sm:rounded-none bg-gradient-to-r from-green-500 via-emerald-500 to-green-500" />

      <div className="mb-4">
        <h3 className="text-2xl font-bold tracking-tight text-green-700">
          The timer is already due. Why does <code>setImmediate</code> still run first?
        </h3>
        <p className="mt-1 max-w-3xl text-sm text-slate-700">
          One program, run once in Node.js. The three columns are phases of the event loop, from
          left to right. After timers, the next round begins. Watch where each callback waits, and
          where the loop is.
        </p>
      </div>

      {/* The code is above the picture until the page is wide enough for both: see storyLayout. */}
      <div className={STORY_SPLIT.row}>
        <div className={STORY_SPLIT.aside}>
          <div className="min-w-0">
            <StoryCodePanel lines={CODE_LINES} activeLine={beat.line} />
            {/* Keeps its line when it is empty, so nothing below moves from beat to beat. */}
            <p className="mt-2 min-h-5 text-sm text-slate-700" data-testid="idle-note">
              {idleNote(beat)}
            </p>
          </div>

          <div className="flex min-w-0 flex-col gap-3">
            <div
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
              aria-live="polite"
            >
              <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-green-700">
                Beat {index + 1} / {STORY_BEATS.length}
              </div>
              <h4 className="mb-2 text-base font-bold text-slate-900">{beat.title}</h4>
              <p className="text-sm leading-relaxed text-slate-700">
                <StoryCaption text={beat.caption} />
              </p>
            </div>
            <StoryConsole {...consoleAt(beat)} />
          </div>
        </div>

        <div className={STORY_SPLIT.viewer}>
          <div
            data-viz-viewer
            data-view="2d"
            // No fixed height: the drawing is as large as the width allows. In full screen it would
            // be higher than the screen, so there the height decides.
            className={`relative overflow-hidden rounded-xl border border-slate-300 bg-white shadow-lg ${
              fullscreen.isFullscreen && !phone ? 'h-[75vh]' : ''
            }`}
          >
            <TheTimerIsAlreadyDue2D beat={beat} orientation={phone ? 'portrait' : 'landscape'} />
          </div>

          <StoryControls beats={STORY_BEATS} playback={playback} fullscreen={fullscreen} />
        </div>
      </div>
    </div>
  );
};

export default TheTimerIsAlreadyDueStory;
