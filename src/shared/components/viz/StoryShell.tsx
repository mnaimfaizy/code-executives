import React, { useRef } from 'react';
import { usePhoneScreen, useStoryViewer } from '../../hooks';
import StoryCodePanel from './StoryCodePanel';
import StoryControls from './StoryControls';
import { useStoryPlayback } from './useStoryPlayback';
import { STORY_PHONE_BLEED, STORY_SPLIT } from './storyLayout';
import StoryCaption from './StoryCaption';

/** What the shell needs of a beat; the drawing gets the whole one. */
interface ShellBeat {
  id: string;
  title: string;
  caption: string;
  line: number;
  call?: string;
}

export interface StoryShellProps<Beat extends ShellBeat> {
  /** The story's name for screen readers, for example `Which links change`. */
  name: string;
  title: string;
  /** One or two sentences under the title. Code in them stands in backticks. */
  intro: string;
  beats: readonly Beat[];
  /** The whole program, or the program of a beat for a story that compares two. */
  code: string | ((beat: Beat) => string);
  /** Stands above the code: which program this is. */
  codeLabel?: (beat: Beat) => string;
  /** For a long program: the code panel shows one part of it at a time. */
  excerpt?: {
    /** First and last line, both 1-based and included. */
    of: (beat: Beat) => { from: number; to: number };
    /** Lines of the longest part: the panel keeps this height. */
    lines: number;
    /** What stands above the code on a beat that is not inside a call. */
    noCall: string;
  };
  draw: (beat: Beat, orientation: 'landscape' | 'portrait') => React.ReactNode;
  /** Below the drawing: the takeaway, notes and links. */
  children: React.ReactNode;
}

/**
 * The frame of a 2D story: its title, the running part of its program, the narration, the drawing
 * and the controls. The story passes in its beats and its drawing.
 */
function StoryShell<Beat extends ShellBeat>({
  name,
  title,
  intro,
  beats,
  code,
  codeLabel,
  excerpt,
  draw,
  children,
}: StoryShellProps<Beat>) {
  const playback = useStoryPlayback(beats.length);
  const { index, go } = playback;
  const rootRef = useRef<HTMLDivElement>(null);
  const phone = usePhoneScreen();
  const viewer = useStoryViewer({ rootRef, is3D: false, step: go });
  const fullscreen = viewer.fullscreen.isFullscreen;

  const beat = beats[index];
  const lines = (typeof code === 'string' ? code : code(beat)).split('\n');
  const { from, to } = excerpt?.of(beat) ?? { from: 1, to: lines.length };
  // Every part of the program that some other beat shows, once
  const otherParts = excerpt && [
    ...new Map(
      beats
        .map((b) => excerpt.of(b))
        .filter((part) => part.from !== from)
        .map((part) => [part.from, lines.slice(part.from - 1, part.to)])
    ).values(),
  ];
  // The beat strip's tooltips are plain text
  const strip = beats.map((b) => ({ id: b.id, title: b.title.replaceAll('`', '') }));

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
      aria-label={`${name} story. Use the left and right arrow keys to step.`}
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-1 rounded-t-2xl max-sm:rounded-none bg-gradient-to-r from-indigo-500 via-violet-500 to-indigo-500" />

      <div className="mb-4">
        <h3 className="bg-gradient-to-tr from-indigo-500 to-violet-500 bg-clip-text text-2xl font-bold tracking-tight text-transparent">
          {title}
        </h3>
        <p className="mt-1 text-xs text-slate-600">
          <StoryCaption text={intro} />
        </p>
      </div>

      <div className={STORY_SPLIT.row}>
        {/* Code + narration */}
        <div className={STORY_SPLIT.aside}>
          <div className="flex min-w-0 flex-col gap-1">
            {codeLabel && (
              <p className="text-xs" data-testid="code-label">
                <code className="font-mono font-semibold text-slate-900">{codeLabel(beat)}</code>
              </p>
            )}
            {excerpt && (
              <p
                className="flex justify-between gap-3 text-xs text-slate-600"
                data-testid="excerpt"
              >
                {beat.call ? (
                  <code className="font-mono font-semibold text-slate-900">{beat.call}</code>
                ) : (
                  <span className="font-semibold text-slate-900">{excerpt.noCall}</span>
                )}
                <span>
                  lines {from} to {to} of {lines.length}
                </span>
              </p>
            )}
            <StoryCodePanel
              lines={lines.slice(from - 1, to)}
              firstLine={from}
              minLines={excerpt?.lines}
              otherParts={otherParts}
              activeLine={beat.line}
            />
          </div>

          <div
            className="flex-1 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
            aria-live="polite"
          >
            <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-indigo-600">
              Beat {index + 1} / {beats.length}
            </div>
            <h4 className="mb-2 text-base font-bold text-slate-900">
              <StoryCaption text={beat.title} />
            </h4>
            <p className="text-sm leading-relaxed text-slate-700" data-testid="story-caption">
              <StoryCaption text={beat.caption} />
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
            {draw(beat, phone ? 'portrait' : 'landscape')}
          </div>

          <StoryControls beats={strip} playback={playback} fullscreen={viewer.fullscreen} />
        </div>
      </div>

      <div className="mt-4 space-y-3 text-sm leading-relaxed text-slate-700">{children}</div>
    </div>
  );
}

export default StoryShell;
