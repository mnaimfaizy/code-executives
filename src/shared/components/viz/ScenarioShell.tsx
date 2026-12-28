import React, { type RefObject } from 'react';
import type { StoryViewer } from '../../hooks';
import {
  ScenarioCast,
  ScenarioPanels,
  type CastStyles,
  type ScenarioMember,
  type TranscriptEntry,
} from './ScenarioPanels';
import StoryControls, { type Accent } from './StoryControls';
import { STORY_PHONE_BLEED } from './storyLayout';
import type { ScenarioPlayback, ScenarioStep } from './useScenarioPlayback';

export interface ScenarioShellProps {
  /** From `useScenarioPlayback`. */
  playback: ScenarioPlayback<ScenarioStep>;
  /** From `useStoryViewer`, with the same `rootRef` and `step: playback.go`. */
  viewer: StoryViewer;
  rootRef: RefObject<HTMLDivElement | null>;
  title: string;
  intro: React.ReactNode;
  cast: readonly ScenarioMember[];
  castStyles: CastStyles;
  /** The entries up to and including the current beat's. */
  transcript: TranscriptEntry[];
  /** The module's colour. */
  accent: Accent;
  /** Right of the title, for example a 2D and 3D switch. */
  headerAside?: React.ReactNode;
  /** Turn off where the picture has a full-screen button of its own, as in 3D. */
  fullscreenButton?: boolean;
  /** Stands before each command: `$` for a shell, empty for SQL. */
  prompt?: string;
  /** Option buttons as high as their text, not at least 44px. */
  compactOptions?: boolean;
  /** The picture, between the cast strip and the controls, and anything that belongs to it. */
  children: React.ReactNode;
}

/** Written out whole: Tailwind cannot see built class names. */
const THEME: Record<Accent, { frame: string; bar: string; title: string }> = {
  indigo: {
    frame: 'border-slate-300 bg-gradient-to-br from-slate-50 to-slate-200',
    bar: 'from-indigo-500 via-violet-500 to-indigo-500',
    title: 'from-indigo-500 to-violet-500',
  },
  orange: {
    frame: 'border-orange-200 bg-gradient-to-br from-orange-50 via-red-50 to-pink-50',
    bar: 'from-orange-500 via-red-500 to-pink-500',
    title: 'from-orange-500 to-red-500',
  },
  purple: {
    frame: 'border-slate-300 bg-gradient-to-br from-slate-50 to-slate-200',
    bar: 'from-purple-600 via-pink-400 to-purple-600',
    title: 'from-purple-600 to-pink-500',
  },
};

/**
 * The section around a scenario's picture: title, cast strip, controls, arrow keys, transcript,
 * caption, choice and outcome (docs/adr/0003). The scenario owns its beats and its picture.
 */
const ScenarioShell: React.FC<ScenarioShellProps> = ({
  playback,
  viewer,
  rootRef,
  title,
  intro,
  cast,
  castStyles,
  transcript,
  accent,
  headerAside,
  fullscreenButton = true,
  prompt,
  compactOptions,
  children,
}) => {
  const theme = THEME[accent];
  return (
    <div
      ref={rootRef}
      className={`relative w-full border ${theme.frame} p-4 shadow-xl sm:p-6 ${
        viewer.fullscreen.isFullscreen
          ? 'h-full overflow-y-auto bg-white'
          : `overflow-hidden rounded-2xl ${STORY_PHONE_BLEED}`
      }`}
      onKeyDown={viewer.onKeyDown}
      tabIndex={0}
      aria-label={`${title} scenario. Use the left and right arrow keys to step.`}
    >
      <div
        className={`pointer-events-none absolute inset-x-0 top-0 h-1 rounded-t-2xl max-sm:rounded-none bg-gradient-to-r ${theme.bar}`}
      />

      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3
            className={`bg-gradient-to-tr ${theme.title} bg-clip-text text-2xl font-bold tracking-tight text-transparent`}
          >
            {title}
          </h3>
          <p className="mt-1 text-xs text-slate-600">{intro}</p>
        </div>
        {headerAside}
      </div>

      <div className="flex min-w-0 flex-col gap-3">
        {/* Shown under the picture */}
        <ScenarioPanels
          playback={playback}
          transcript={transcript}
          cast={cast}
          accent={accent}
          prompt={prompt}
          compactOptions={compactOptions}
        />

        <div className="order-1 flex min-w-0 flex-col gap-2">
          <ScenarioCast cast={cast} beat={playback.beat} styles={castStyles} />
          {children}
          <StoryControls
            beats={playback.route}
            playback={playback}
            playDisabled={playback.atChoice}
            fullscreen={fullscreenButton ? viewer.fullscreen : undefined}
            accent={accent}
          />
        </div>
      </div>
    </div>
  );
};

export default ScenarioShell;
