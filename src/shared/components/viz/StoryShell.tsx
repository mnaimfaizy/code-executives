import React, { useRef } from 'react';
import { usePhoneScreen, useReducedMotion, useStoryViewer } from '../../hooks';
import { useViewChoice, type ViewChoice } from '../../hooks/useViewChoice';
import StoryCodePanel from './StoryCodePanel';
import StoryControls from './StoryControls';
import { useStoryPlayback } from './useStoryPlayback';
import { STORY_PHONE_BLEED, STORY_SPLIT } from './storyLayout';
import StoryCaption from './StoryCaption';
import View3DBoundary from './View3DBoundary';
import ViewToggle from './ViewToggle';
import Viewer3DToolbar from './Viewer3DToolbar';
import { Viewer3DHint, WheelZoomHint } from './ViewerHints';
import type { CameraState } from './viewerCamera';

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
  /** The same beats in 3D, for a story that has it. 2D stays the default. */
  view3D?: {
    /** Where the learner's choice of view is remembered. */
    storageKey: string;
    /** The renderer, loaded with `React.lazy`. `instant` is reduced motion. */
    draw: (beat: Beat, camera: CameraState, instant: boolean) => React.ReactNode;
    /** Stands over the scene on the left: at the top, or above the hint at the bottom. */
    overlay?: (beat: Beat) => React.ReactNode;
    overlayAt?: 'top' | 'bottom';
  };
  /** Below the drawing: the takeaway, notes and links. */
  children: React.ReactNode;
}

/** Without a `choice` the story has no 3D view, and no switch. */
function Shell<Beat extends ShellBeat>({
  name,
  title,
  intro,
  beats,
  code,
  codeLabel,
  excerpt,
  draw,
  view3D,
  children,
  choice,
}: StoryShellProps<Beat> & { choice?: ViewChoice }) {
  const playback = useStoryPlayback(beats.length);
  const { index, go } = playback;
  const rootRef = useRef<HTMLDivElement>(null);
  const phone = usePhoneScreen();
  const reducedMotion = useReducedMotion();
  const is3D = view3D !== undefined && choice?.view === '3d';
  const viewer = useStoryViewer({ rootRef, is3D, step: go });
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

  const view2D = draw(beat, phone ? 'portrait' : 'landscape');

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

      {/* In full screen the switch gets no row of its own: the controls would end below the screen */}
      <div
        className={`mb-4 flex items-end justify-between gap-3 ${
          fullscreen ? 'max-sm:flex-wrap' : 'flex-wrap'
        }`}
      >
        <div className="max-w-full">
          <h3 className="bg-gradient-to-tr from-indigo-500 to-violet-500 bg-clip-text text-2xl font-bold tracking-tight text-transparent">
            {title}
          </h3>
          <p className="mt-1 text-xs text-slate-600">
            <StoryCaption text={intro} />
          </p>
        </div>
        {choice && (
          <ViewToggle view={choice.view} onChange={choice.chooseView} webgl={choice.webgl} />
        )}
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

        {/* Viewer: 2D has no fixed height, so the drawing is as large as the width allows. */}
        <div className={STORY_SPLIT.viewer}>
          <div
            data-viz-viewer
            data-view={is3D ? '3d' : '2d'}
            onWheel={viewer.onViewerWheel}
            className={`relative overflow-hidden rounded-xl border border-slate-300 bg-white shadow-lg ${
              fullscreen && (is3D || !phone) ? 'h-[75vh]' : is3D ? 'h-[420px] sm:h-[500px]' : ''
            }`}
          >
            {is3D ? (
              <>
                <View3DBoundary view2D={view2D}>
                  {view3D.draw(beat, viewer.camera, reducedMotion)}
                </View3DBoundary>
                {view3D.overlay && (
                  <div
                    className={`pointer-events-none absolute left-2 z-10 ${
                      view3D.overlayAt === 'bottom' ? 'bottom-7' : 'top-2'
                    }`}
                  >
                    {view3D.overlay(beat)}
                  </div>
                )}
                <Viewer3DHint />
                <WheelZoomHint visible={viewer.wheelHint} />
                <Viewer3DToolbar
                  is3D
                  preset={viewer.camera.preset}
                  hold={viewer.camera.hold}
                  pan={viewer.camera.pan}
                  command={viewer.command}
                  setPreset={viewer.setPreset}
                  toggleHold={viewer.toggleHold}
                  togglePan={viewer.togglePan}
                  reset={viewer.reset}
                  fullscreen={viewer.fullscreen}
                />
              </>
            ) : (
              view2D
            )}
          </div>

          <StoryControls
            beats={strip}
            playback={playback}
            fullscreen={is3D ? undefined : viewer.fullscreen}
          />
        </div>
      </div>

      <div className="mt-4 space-y-3 text-sm leading-relaxed text-slate-700">{children}</div>
    </div>
  );
}

function ShellWithViews<Beat extends ShellBeat>({
  storageKey,
  ...props
}: StoryShellProps<Beat> & { storageKey: string }) {
  return <Shell {...props} choice={useViewChoice(storageKey)} />;
}

/**
 * The frame of a story: its title, its program or the running part of it, the narration, the
 * drawing and the controls. The story passes in its beats and its drawing, and with `view3D` a
 * second view of the same beats.
 */
function StoryShell<Beat extends ShellBeat>(props: StoryShellProps<Beat>) {
  return props.view3D ? (
    <ShellWithViews {...props} storageKey={props.view3D.storageKey} />
  ) : (
    <Shell {...props} />
  );
}

export default StoryShell;
