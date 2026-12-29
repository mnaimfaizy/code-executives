import React, { useRef } from 'react';
import { usePhoneScreen, useStoryViewer } from '../../../../shared/hooks';
import PracticeInPlaygroundLink from '../../../../shared/components/practice/PracticeInPlaygroundLink';
import StoryCaption from '../../../../shared/components/viz/StoryCaption';
import StoryCodePanel from '../../../../shared/components/viz/StoryCodePanel';
import StoryControls from '../../../../shared/components/viz/StoryControls';
import TryInPlaygroundLink from '../../../../shared/components/viz/TryInPlaygroundLink';
import { useStoryPlayback } from '../../../../shared/components/viz/useStoryPlayback';
import { STORY_PHONE_BLEED, STORY_SPLIT } from '../../../../shared/components/viz/storyLayout';
import { exerciseCards } from '../../../playground/exercises/catalog';
import OnlyOneLoop2D from '../visualizations/2d/OnlyOneLoop2D';
import { STORY_BEATS, STORY_CODE } from '../../utils/onlyOneLoopStory';

const CODE_LINES = STORY_CODE.split('\n');

/** The Only One Loop story: a loop with `includes` inside, against the same loop with a Set. */
const OnlyOneLoopStory: React.FC = () => {
  const playback = useStoryPlayback(STORY_BEATS.length);
  const { index, go } = playback;
  const rootRef = useRef<HTMLDivElement>(null);
  const phone = usePhoneScreen();
  const viewer = useStoryViewer({ rootRef, is3D: false, step: go });
  const fullscreen = viewer.fullscreen.isFullscreen;
  const beat = STORY_BEATS[index];
  const exercise = exerciseCards().find((card) => card.id === 'contains-duplicate');

  return (
    <div
      ref={rootRef}
      className={`relative w-full border bg-gradient-to-br from-slate-50 to-emerald-50 p-4 shadow-xl sm:p-6 ${
        fullscreen
          ? 'h-full overflow-y-auto bg-white'
          : `overflow-hidden rounded-2xl ${STORY_PHONE_BLEED}`
      }`}
      onKeyDown={viewer.onKeyDown}
      tabIndex={0}
      aria-label="Only one loop story. Use the left and right arrow keys to step."
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-1 rounded-t-2xl max-sm:rounded-none bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-500" />

      <div className="mb-4">
        <h2 className="text-2xl font-bold tracking-tight text-slate-800">
          Only one loop. Why does it get so slow?
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Both functions check whether a name is on a list twice. Each square is one comparison or
          one lookup that ran. The page counts, it doesn’t measure time. A comparison and a lookup
          are different kinds of work, so compare how the two numbers grow, not the numbers
          themselves.
        </p>
      </div>

      {/* The code is above the picture until the page is wide enough for both: see storyLayout. */}
      <div className={STORY_SPLIT.row}>
        <div className={STORY_SPLIT.aside}>
          <div className="min-w-0 space-y-2">
            <StoryCodePanel lines={CODE_LINES} activeLine={beat.line} />
            {beat.lineNote && (
              <p className="text-sm text-slate-700" data-testid="line-note">
                {beat.lineNote}
              </p>
            )}
          </div>

          <div
            className="flex-1 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
            aria-live="polite"
          >
            <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
              Beat {index + 1} / {STORY_BEATS.length}
            </div>
            <h3 className="mb-2 text-base font-bold text-slate-900">{beat.title}</h3>
            <p className="text-sm leading-relaxed text-slate-700" data-testid="story-caption">
              <StoryCaption text={beat.caption} />
            </p>
          </div>
        </div>

        <div className={STORY_SPLIT.viewer}>
          <div
            data-viz-viewer
            data-view="2d"
            className={`relative overflow-hidden rounded-xl border border-slate-300 bg-white shadow-lg ${
              fullscreen && !phone ? 'h-[75vh]' : ''
            }`}
          >
            <OnlyOneLoop2D beat={beat} orientation={phone ? 'portrait' : 'landscape'} />
          </div>

          <StoryControls
            beats={STORY_BEATS}
            playback={playback}
            fullscreen={viewer.fullscreen}
            accent="emerald"
          />
        </div>
      </div>

      <div className="mt-4 space-y-3 text-sm leading-relaxed text-slate-700">
        <p className="rounded-lg border-l-4 border-emerald-600 bg-white p-3 text-slate-900">
          <StoryCaption text="Count the work, not the `for` loops. `includes` goes through the list, so one loop with `includes` inside is O(n²) in the worst case. The same loop with a Set is O(n) on average." />
        </p>
        <p>
          A lookup in a Set is fast on average, not always. The language only promises that it
          doesn’t slow down in step with the size of the Set.
        </p>
        <TryInPlaygroundLink example="only-one-loop-story" lens="stack-heap">
          there, the loop inside <StoryCaption text="`includes`" /> is written out. Add more names
          to the list and watch the two counts. It works with up to 34 names.
        </TryInPlaygroundLink>
        {exercise && (
          <p>
            Now you: <PracticeInPlaygroundLink title={exercise.title} href={exercise.href} />
          </p>
        )}
      </div>
    </div>
  );
};

export default OnlyOneLoopStory;
