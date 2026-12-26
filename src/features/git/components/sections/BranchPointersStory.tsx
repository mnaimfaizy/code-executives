import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import {
  Box,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Square,
} from 'lucide-react';
import { ErrorBoundary } from '../../../../shared/components/feedback';
import { usePhoneScreen, useReducedMotion, useStoryViewer } from '../../../../shared/hooks';
import Viewer3DToolbar from '../../../../shared/components/viz/Viewer3DToolbar';
import { Viewer3DHint, WheelZoomHint } from '../../../../shared/components/viz/ViewerHints';
import { STORY_PHONE_BLEED, STORY_SPLIT } from '../../../../shared/components/viz/storyLayout';
import BranchPointers2D from '../visualizations/2d/BranchPointers2D';
import { STORY_CODE, STORY_BEATS } from '../../utils/branchPointersStory';
import { canUseWebGL } from '../../../../shared/utils/webgl';

// three.js + R3F only download when the learner switches to 3D.
const BranchPointers3D = lazy(() => import('../visualizations/3d/BranchPointers3D'));

type View = '2d' | '3d';
type Speed = 'slow' | 'normal' | 'fast';

const SPEED_MS: Record<Speed, number> = { slow: 6000, normal: 4000, fast: 2500 };
const VIEW_KEY = 'code-executives.branch-pointers-story.view';
const CODE_LINES = STORY_CODE.split('\n');

const readStoredView = (): View | null => {
  try {
    const v = window.localStorage.getItem(VIEW_KEY);
    return v === '2d' || v === '3d' ? v : null;
  } catch {
    return null;
  }
};

const BranchPointersStory: React.FC = () => {
  const reducedMotion = useReducedMotion();
  const [webgl] = useState(canUseWebGL);
  const [chosenView, setChosenView] = useState<View | null>(readStoredView);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<Speed>('normal');
  const rootRef = useRef<HTMLDivElement>(null);

  const view: View = webgl && chosenView === '3d' ? '3d' : '2d';
  const beat = STORY_BEATS[index];
  const last = STORY_BEATS.length - 1;

  const chooseView = (v: View) => {
    setChosenView(v);
    try {
      window.localStorage.setItem(VIEW_KEY, v);
    } catch {
      // Storage unavailable (private mode): the choice just isn't remembered.
    }
  };

  const go = useCallback(
    (delta: number) => setIndex((i) => Math.min(last, Math.max(0, i + delta))),
    [last]
  );

  useEffect(() => {
    if (!playing) return;
    if (index >= last) {
      setPlaying(false);
      return;
    }
    const t = window.setTimeout(() => go(1), SPEED_MS[speed]);
    return () => window.clearTimeout(t);
  }, [playing, index, last, speed, go]);

  const phone = usePhoneScreen();
  const is3D = view === '3d';

  const viewer = useStoryViewer({ rootRef, is3D, step: go });
  const fullscreen = viewer.fullscreen.isFullscreen;

  const view2D = <BranchPointers2D beat={beat} orientation={phone ? 'portrait' : 'landscape'} />;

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
      aria-label="Branch pointers story. Use the left and right arrow keys to step."
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-1 rounded-t-2xl max-sm:rounded-none bg-gradient-to-r from-orange-500 via-red-500 to-pink-500" />

      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="bg-gradient-to-tr from-orange-500 to-red-500 bg-clip-text text-2xl font-bold tracking-tight text-transparent">
            What is a branch, really?
          </h3>
          <p className="mt-1 text-xs text-slate-600">
            A {STORY_BEATS.length}-beat story. Commits never move; branches and HEAD are small files
            that point at them.
          </p>
        </div>

        <div
          role="radiogroup"
          aria-label="Visualization mode"
          className="flex rounded-lg border border-slate-300 bg-white p-0.5 shadow-sm"
        >
          {(['2d', '3d'] as const).map((v) => {
            const disabled = v === '3d' && !webgl;
            return (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={view === v}
                disabled={disabled}
                title={
                  disabled ? '3D needs WebGL, which is unavailable in this browser' : undefined
                }
                onClick={() => chooseView(v)}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  view === v
                    ? 'bg-orange-600 text-white'
                    : 'text-slate-600 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40'
                }`}
              >
                {v === '2d' ? <Square className="h-3.5 w-3.5" /> : <Box className="h-3.5 w-3.5" />}
                {v.toUpperCase()}
              </button>
            );
          })}
        </div>
      </div>

      {/* The code is above the picture until the page is wide enough for both: see storyLayout. */}
      <div className={STORY_SPLIT.row}>
        {/* Code + narration */}
        <div className={STORY_SPLIT.aside}>
          <div className="overflow-x-auto rounded-xl border border-slate-700 bg-slate-900 py-3 shadow">
            <pre className="text-[12.5px] leading-6" aria-label="Story code">
              {CODE_LINES.map((text, i) => {
                const active = i + 1 === beat.line;
                return (
                  <div
                    key={i}
                    className={`flex pr-4 ${active ? 'bg-amber-400/20' : ''}`}
                    aria-current={active ? 'step' : undefined}
                  >
                    <span
                      className={`w-9 shrink-0 select-none border-l-2 pr-3 text-right ${
                        active
                          ? 'border-amber-400 text-amber-300'
                          : 'border-transparent text-slate-500'
                      }`}
                    >
                      {i + 1}
                    </span>
                    <code className={active ? 'text-amber-100' : 'text-slate-300'}>
                      {text || ' '}
                    </code>
                  </div>
                );
              })}
            </pre>
          </div>

          <div
            className="flex-1 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
            aria-live="polite"
          >
            <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-orange-600">
              Beat {index + 1} / {STORY_BEATS.length}
            </div>
            <h4 className="mb-2 text-base font-bold text-slate-900">{beat.title}</h4>
            <p className="text-sm leading-relaxed text-slate-700">{beat.caption}</p>
          </div>
        </div>

        {/* Viewer */}
        <div className={STORY_SPLIT.viewer}>
          <div
            data-viz-viewer
            onWheel={viewer.onViewerWheel}
            // 2D on a phone: no fixed height, so the portrait drawing takes the full width.
            className={`relative overflow-hidden rounded-xl border border-slate-300 bg-white shadow-lg ${
              phone && !is3D ? 'h-auto' : fullscreen ? 'h-[75vh]' : 'h-[420px] sm:h-[500px]'
            }`}
          >
            {view === '3d' ? (
              <ErrorBoundary
                fallback={
                  <div className="relative h-full">
                    {view2D}
                    <div className="absolute left-3 top-3 rounded bg-rose-50 px-2 py-1 text-xs text-rose-700">
                      3D failed to start — showing 2D.
                    </div>
                  </div>
                }
              >
                <Suspense
                  fallback={
                    <div className="relative h-full">
                      {view2D}
                      <div className="absolute inset-0 flex items-center justify-center bg-white/60 text-sm font-medium text-slate-600 backdrop-blur-[1px]">
                        Loading 3D…
                      </div>
                    </div>
                  }
                >
                  <BranchPointers3D beat={beat} camera={viewer.camera} instant={reducedMotion} />
                </Suspense>
              </ErrorBoundary>
            ) : (
              view2D
            )}
            {view === '3d' && <Viewer3DHint />}
            {view === '3d' && <WheelZoomHint visible={viewer.wheelHint} />}
            <Viewer3DToolbar
              is3D={view === '3d'}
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
          </div>

          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-sm">
            <ControlButton
              label="Restart"
              onClick={() => {
                setPlaying(false);
                setIndex(0);
              }}
            >
              <RotateCcw className="h-4 w-4" />
            </ControlButton>
            <ControlButton label="Previous beat" onClick={() => go(-1)} disabled={index === 0}>
              <ChevronLeft className="h-4 w-4" />
            </ControlButton>
            <ControlButton
              label={playing ? 'Pause' : 'Play'}
              onClick={() => {
                if (!playing && index === last) setIndex(0);
                setPlaying((p) => !p);
              }}
              primary
            >
              {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </ControlButton>
            <ControlButton label="Next beat" onClick={() => go(1)} disabled={index === last}>
              <ChevronRight className="h-4 w-4" />
            </ControlButton>

            <div className="mx-1 flex gap-1" aria-hidden>
              {STORY_BEATS.map((s, i) => (
                <button
                  key={s.id}
                  type="button"
                  tabIndex={-1}
                  title={s.title}
                  onClick={() => setIndex(i)}
                  className={`h-2 w-2 rounded-full transition-colors sm:w-4 ${
                    i === index ? 'bg-orange-600' : i < index ? 'bg-orange-300' : 'bg-slate-300'
                  }`}
                />
              ))}
            </div>

            <label className="ml-auto flex items-center gap-1.5 text-xs text-slate-600">
              Speed
              <select
                value={speed}
                onChange={(e) => setSpeed(e.target.value as Speed)}
                className="rounded border border-slate-300 bg-white px-1.5 py-1 text-xs"
              >
                <option value="slow">Slow</option>
                <option value="normal">Normal</option>
                <option value="fast">Fast</option>
              </select>
            </label>
            {view === '2d' && viewer.fullscreen.supported && (
              <ControlButton
                label={viewer.fullscreen.isFullscreen ? 'Exit full screen' : 'Full screen'}
                onClick={viewer.fullscreen.toggle}
              >
                {viewer.fullscreen.isFullscreen ? (
                  <Minimize2 className="h-4 w-4" />
                ) : (
                  <Maximize2 className="h-4 w-4" />
                )}
              </ControlButton>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

const ControlButton: React.FC<{
  label: string;
  onClick: () => void;
  disabled?: boolean;
  primary?: boolean;
  children: React.ReactNode;
}> = ({ label, onClick, disabled, primary, children }) => (
  <button
    type="button"
    aria-label={label}
    title={label}
    onClick={onClick}
    disabled={disabled}
    className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
      primary ? 'bg-orange-600 text-white hover:bg-orange-700' : 'text-slate-700 hover:bg-slate-100'
    }`}
  >
    {children}
  </button>
);

export default BranchPointersStory;
