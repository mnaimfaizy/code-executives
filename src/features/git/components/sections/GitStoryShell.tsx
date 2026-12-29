import React, { useRef } from 'react';
import { usePhoneScreen, useStoryViewer } from '../../../../shared/hooks';
import StoryCaption from '../../../../shared/components/viz/StoryCaption';
import StoryCodePanel from '../../../../shared/components/viz/StoryCodePanel';
import StoryControls from '../../../../shared/components/viz/StoryControls';
import StoryOutputPanel from '../../../../shared/components/viz/StoryOutputPanel';
import { STORY_PHONE_BLEED, STORY_SPLIT } from '../../../../shared/components/viz/storyLayout';
import { useStoryPlayback } from '../../../../shared/components/viz/useStoryPlayback';

export interface ShellBeat {
  id: string;
  title: string;
  /** `code` in backticks is drawn as code. */
  caption: string;
  line: number;
}

export interface GitStoryShellProps<B extends ShellBeat> {
  title: string;
  intro: React.ReactNode;
  /** Small print below the intro. */
  note?: React.ReactNode;
  code: string;
  beats: readonly B[];
  /** What a beat's command printed, if the story shows it. */
  outputOf: (beat: B) => string | undefined;
  outputTitle: string;
  renderView: (beat: B, orientation: 'landscape' | 'portrait') => React.ReactNode;
}

/**
 * The section around a Git story that has a 2D view only: code, output, caption, picture and
 * controls. The picture has no fixed height, so its labels are as large as the width allows.
 */
function GitStoryShell<B extends ShellBeat>({
  title,
  intro,
  note,
  code,
  beats,
  outputOf,
  outputTitle,
  renderView,
}: GitStoryShellProps<B>) {
  const rootRef = useRef<HTMLDivElement>(null);
  const playback = useStoryPlayback(beats.length);
  const phone = usePhoneScreen();
  const viewer = useStoryViewer({ rootRef, is3D: false, step: playback.go });
  const fullscreen = viewer.fullscreen.isFullscreen;
  const beat = beats[playback.index];

  return (
    <div
      ref={rootRef}
      className={`relative w-full border border-orange-200 bg-gradient-to-br from-orange-50 via-red-50 to-pink-50 p-4 shadow-xl sm:p-6 ${
        fullscreen
          ? 'h-full overflow-y-auto bg-white'
          : `overflow-hidden rounded-2xl ${STORY_PHONE_BLEED}`
      }`}
      onKeyDown={viewer.onKeyDown}
      tabIndex={0}
      aria-label={`Story: ${title} Use the left and right arrow keys to step.`}
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-1 rounded-t-2xl max-sm:rounded-none bg-gradient-to-r from-orange-500 via-red-500 to-pink-500" />

      <div className="mb-4">
        <h3 className="bg-gradient-to-tr from-orange-500 to-red-500 bg-clip-text text-2xl font-bold tracking-tight text-transparent">
          {title}
        </h3>
        <p className="mt-1 text-sm text-slate-700">{intro}</p>
        {note && <p className="mt-1 text-xs text-slate-600">{note}</p>}
      </div>

      {/* The code is above the picture until the page is wide enough for both: see storyLayout. */}
      <div className={STORY_SPLIT.row}>
        <div className={STORY_SPLIT.aside}>
          <div className="flex min-w-0 flex-col gap-3">
            <StoryCodePanel lines={code.split('\n')} activeLine={beat.line} />
            <StoryOutputPanel
              title={outputTitle}
              outputs={beats.map(outputOf)}
              index={playback.index}
            />
          </div>

          <div
            className="flex-1 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
            aria-live="polite"
          >
            <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-orange-700">
              Beat {playback.index + 1} / {beats.length}
            </div>
            <h4 className="mb-2 text-base font-bold text-slate-900">{beat.title}</h4>
            <p className="text-sm leading-relaxed text-slate-700">
              <StoryCaption text={beat.caption} />
            </p>
          </div>
        </div>

        <div className={STORY_SPLIT.viewer}>
          <div
            data-viz-viewer
            className={`relative overflow-hidden rounded-xl border border-slate-300 bg-white shadow-lg ${
              fullscreen && !phone ? 'h-[75vh]' : 'h-auto'
            }`}
          >
            {renderView(beat, phone ? 'portrait' : 'landscape')}
          </div>

          <StoryControls
            beats={beats}
            playback={playback}
            fullscreen={viewer.fullscreen}
            accent="orange"
          />
        </div>
      </div>
    </div>
  );
}

export default GitStoryShell;
