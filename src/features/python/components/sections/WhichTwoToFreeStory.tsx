import React, { useRef } from 'react';
import { usePhoneScreen, useStoryViewer } from '../../../../shared/hooks';
import StoryCaption from '../../../../shared/components/viz/StoryCaption';
import StoryCodePanel from '../../../../shared/components/viz/StoryCodePanel';
import StoryConsole from '../../../../shared/components/viz/StoryConsole';
import StoryControls from '../../../../shared/components/viz/StoryControls';
import { useStoryPlayback } from '../../../../shared/components/viz/useStoryPlayback';
import { STORY_PHONE_BLEED, STORY_SPLIT } from '../../../../shared/components/viz/storyLayout';
import StackHeapView2D from '../../../../shared/components/viz/stackheap/StackHeapView2D';
import { portraitPlan } from '../../../../shared/components/viz/stackheap/portraitGeometry';
import {
  STORY_BEATS,
  STORY_CODE,
  badgesOf,
  consoleAt,
  lineNote,
  type StoryBeat,
} from '../../utils/whichTwoToFreeStory';

const CODE_LINES = STORY_CODE.split('\n');
/** One upright drawing for every screen, laid out once for all beats so it keeps one size. */
const PLAN = portraitPlan(STORY_BEATS);
/** 13 units are 10px on a phone 360px wide. */
const MIN_TEXT = 13;

/** What the drawing shows, in words. */
function describe(beat: StoryBeat): string {
  const badges = badgesOf(beat);
  const pages = beat.objects.map(({ id, slots }) => {
    const { count, working, tag } = badges.get(id)!;
    const link = slots.find((s) => s.name === 'link')?.refId;
    return [
      `${id} links to ${link ?? 'no page'}`,
      `count ${count}`,
      ...(working === undefined ? [] : [`working number ${working}`]),
      ...(tag ? [tag] : []),
    ].join(', ');
  });
  return [`Stack and heap: ${beat.title}`, ...pages].join('. ');
}

/** How Python's cycle collector finds what nothing uses any more. 2D only, so there is no toggle. */
const WhichTwoToFreeStory: React.FC = () => {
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
      aria-label="Which two to free story. Use the left and right arrow keys to step."
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-1 rounded-t-2xl max-sm:rounded-none bg-gradient-to-r from-blue-600 via-yellow-400 to-blue-600" />

      <div className="mb-4">
        <h3 className="text-2xl font-bold tracking-tight text-blue-800">
          Four objects have the same count. How does Python know which two to free?
        </h3>
        <p className="mt-1 max-w-3xl text-sm text-slate-700">
          Four pages, some of them linked. Each box shows how many references lead to the page.
          Watch the counts, and then what the collector does with them.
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
              <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-blue-700">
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
            // No fixed height: the width sizes the drawing. It is higher than it is wide, so it
            // stops growing at 500px, and in full screen the height decides.
            className={`relative overflow-hidden rounded-xl border border-slate-300 bg-white shadow-lg ${
              fullscreen.isFullscreen && !phone ? 'h-[75vh]' : 'mx-auto w-full max-w-[500px]'
            }`}
          >
            <StackHeapView2D
              snapshot={beat}
              focus={beat.focus}
              orientation="portrait"
              plan={PLAN}
              // On this step the question is answered: what the frames cannot reach stands out.
              markUnreachable={beat.collector === 'keep'}
              badges={badgesOf(beat)}
              showIds={false}
              minText={MIN_TEXT}
              label={describe(beat)}
            />
          </div>

          <StoryControls beats={STORY_BEATS} playback={playback} fullscreen={fullscreen} />
        </div>
      </div>
    </div>
  );
};

export default WhichTwoToFreeStory;
