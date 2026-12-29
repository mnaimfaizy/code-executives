import React, { Suspense, lazy, useMemo, useRef, useState } from 'react';
import { Box, Square } from 'lucide-react';
import { ErrorBoundary } from '../../../../shared/components/feedback';
import { usePhoneScreen, useReducedMotion, useStoryViewer } from '../../../../shared/hooks';
import ScenarioShell from '../../../../shared/components/viz/ScenarioShell';
import { useScenarioPlayback } from '../../../../shared/components/viz/useScenarioPlayback';
import Viewer3DToolbar from '../../../../shared/components/viz/Viewer3DToolbar';
import { Viewer3DHint, WheelZoomHint } from '../../../../shared/components/viz/ViewerHints';
import ShipAFeature2D from '../visualizations/2d/ShipAFeature2D';
import { SCENARIO, getTranscript, routeFor, type CastId } from '../../utils/shipAFeatureScenario';
import { canUseWebGL } from '../../../../shared/utils/webgl';

// three.js + R3F only download when the learner switches to 3D.
const ShipAFeature3D = lazy(() => import('../visualizations/3d/ShipAFeature3D'));

type View = '2d' | '3d';

const VIEW_KEY = 'code-executives.ship-a-feature-scenario.view';

const readStoredView = (): View | null => {
  try {
    const v = window.localStorage.getItem(VIEW_KEY);
    return v === '2d' || v === '3d' ? v : null;
  } catch {
    return null;
  }
};

const CAST_STYLE: Record<CastId, { on: string; off: string }> = {
  you: {
    on: 'border-orange-500 bg-orange-500 text-white',
    off: 'border-orange-200 bg-orange-50 text-orange-700',
  },
  sam: {
    on: 'border-pink-500 bg-pink-500 text-white',
    off: 'border-pink-200 bg-pink-50 text-pink-700',
  },
  origin: {
    on: 'border-slate-600 bg-slate-600 text-white',
    off: 'border-slate-300 bg-slate-50 text-slate-700',
  },
  ci: {
    on: 'border-emerald-600 bg-emerald-600 text-white',
    off: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  },
};

const ShipAFeatureScenario: React.FC = () => {
  const reducedMotion = useReducedMotion();
  const [webgl] = useState(canUseWebGL);
  const [chosenView, setChosenView] = useState<View | null>(readStoredView);
  const playback = useScenarioPlayback(routeFor);
  const rootRef = useRef<HTMLDivElement>(null);

  const view: View = webgl && chosenView === '3d' ? '3d' : '2d';
  const { beat, route, index } = playback;
  const transcript = useMemo(() => getTranscript(route, index), [route, index]);

  const chooseView = (v: View) => {
    setChosenView(v);
    try {
      window.localStorage.setItem(VIEW_KEY, v);
    } catch {
      // Storage unavailable (private mode): the choice just isn't remembered.
    }
  };

  const viewer = useStoryViewer({ rootRef, is3D: view === '3d', step: playback.go });
  const fullscreen = viewer.fullscreen.isFullscreen;
  const phone = usePhoneScreen();
  const view2D = <ShipAFeature2D beat={beat} orientation={phone ? 'portrait' : 'landscape'} />;

  const viewSwitch = (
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
            title={disabled ? '3D needs WebGL, which is unavailable in this browser' : undefined}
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
  );

  return (
    <ScenarioShell
      playback={playback}
      viewer={viewer}
      rootRef={rootRef}
      title={SCENARIO.title}
      intro="A scenario with one choice point. Each cast member is drawn as their own copy of the repository."
      cast={SCENARIO.cast}
      castStyles={CAST_STYLE}
      transcript={transcript}
      accent="orange"
      headerAside={viewSwitch}
      fullscreenButton={view === '2d'}
      compactOptions
    >
      <div
        data-viz-viewer
        onWheel={viewer.onViewerWheel}
        // 2D on a phone: no fixed height or ratio, so the box follows the portrait drawing.
        className={`relative overflow-hidden rounded-xl border border-slate-300 bg-white shadow-lg ${
          phone && view === '2d'
            ? 'w-full'
            : fullscreen
              ? 'h-[75vh]'
              : phone
                ? // 3D stacks the platforms in one column here, so its box is a tall one.
                  'h-[660px] w-full'
                : 'mx-auto aspect-[660/496] w-full max-w-[880px]'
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
              <ShipAFeature3D beat={beat} camera={viewer.camera} instant={reducedMotion} />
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
    </ScenarioShell>
  );
};

export default ShipAFeatureScenario;
