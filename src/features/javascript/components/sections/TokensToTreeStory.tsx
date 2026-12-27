import React, { useRef } from 'react';
import { usePhoneScreen, useStoryViewer } from '../../../../shared/hooks';
import StoryCodePanel from '../../../../shared/components/viz/StoryCodePanel';
import StoryControls from '../../../../shared/components/viz/StoryControls';
import { useStoryPlayback } from '../../../../shared/components/viz/useStoryPlayback';
import { STORY_PHONE_BLEED, STORY_SPLIT } from '../../../../shared/components/viz/storyLayout';
import TokensToTree2D from '../visualizations/2d/TokensToTree2D';
import { STORY_BEATS, STORY_CODE, plainText } from '../../utils/tokensToTreeStory';

const CODE_LINES = STORY_CODE.split('\n');
/** The beat strip's tooltips are plain text. */
const BEAT_STRIP = STORY_BEATS.map(({ id, title }) => ({ id, title: plainText(title) }));

/**
 * A title or caption with its `code` set in monospace: in this story a bare `*`, `)` or `2` in a
 * sentence would read as punctuation.
 */
const WithCode: React.FC<{ text: string }> = ({ text }) => (
  <>
    {text.split('`').map((part, i) =>
      i % 2 ? (
        <code key={i} className="rounded bg-slate-100 px-1 font-mono text-[0.92em] text-slate-900">
          {part}
        </code>
      ) : (
        part
      )
    )}
  </>
);

/** The From Tokens to a Tree story: one beat model and a 2D view. The spec asks for no 3D. */
const TokensToTreeStory: React.FC = () => {
  const playback = useStoryPlayback(STORY_BEATS.length);
  const { index, go } = playback;
  const rootRef = useRef<HTMLDivElement>(null);
  const phone = usePhoneScreen();
  const viewer = useStoryViewer({ rootRef, is3D: false, step: go });
  const fullscreen = viewer.fullscreen.isFullscreen;
  const beat = STORY_BEATS[index];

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
      aria-label="From tokens to a tree story. Use the left and right arrow keys to step."
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-1 rounded-t-2xl max-sm:rounded-none bg-gradient-to-r from-indigo-500 via-violet-500 to-indigo-500" />

      <div className="mb-4">
        <h3 className="bg-gradient-to-tr from-indigo-500 to-violet-500 bg-clip-text text-2xl font-bold tracking-tight text-transparent">
          From Tokens to a Tree: which operator goes first?
        </h3>
        <p className="mt-1 text-xs text-slate-600">
          A {STORY_BEATS.length}-beat story. Two lines with the same names and operators, and the
          trees a parser builds from them. This code is only parsed, not run.
        </p>
      </div>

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
            <h4 className="mb-2 text-base font-bold text-slate-900">
              <WithCode text={beat.title} />
            </h4>
            <p className="text-sm leading-relaxed text-slate-700" data-testid="story-caption">
              <WithCode text={beat.caption} />
            </p>
          </div>
        </div>

        {/* Viewer: no fixed height, so the drawing is as large as the width allows. */}
        <div className={STORY_SPLIT.viewer}>
          <div
            data-viz-viewer
            data-view="2d"
            className={`relative overflow-hidden rounded-xl border border-slate-300 bg-white shadow-lg ${
              fullscreen && !phone ? 'h-[75vh]' : ''
            }`}
          >
            <TokensToTree2D beat={beat} orientation={phone ? 'portrait' : 'landscape'} />
          </div>

          <StoryControls beats={BEAT_STRIP} playback={playback} fullscreen={viewer.fullscreen} />
        </div>
      </div>
    </div>
  );
};

export default TokensToTreeStory;
