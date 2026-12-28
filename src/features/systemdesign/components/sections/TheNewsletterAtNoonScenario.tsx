import React, { lazy, useMemo, useRef } from 'react';
import { usePhoneScreen, useReducedMotion, useStoryViewer } from '../../../../shared/hooks';
import { useViewChoice } from '../../../../shared/hooks/useViewChoice';
import ScenarioShell from '../../../../shared/components/viz/ScenarioShell';
import View3DBoundary from '../../../../shared/components/viz/View3DBoundary';
import Viewer3DToolbar from '../../../../shared/components/viz/Viewer3DToolbar';
import ViewToggle from '../../../../shared/components/viz/ViewToggle';
import { Viewer3DHint, WheelZoomHint } from '../../../../shared/components/viz/ViewerHints';
import { useScenarioPlayback } from '../../../../shared/components/viz/useScenarioPlayback';
import TheNewsletterAtNoon2D from '../visualizations/2d/TheNewsletterAtNoon2D';
import {
  SCENARIO,
  getTranscript,
  routeFor,
  type CastId,
} from '../../utils/theNewsletterAtNoonScenario';

// three.js + R3F only download when the learner switches to 3D.
const TheNewsletterAtNoon3D = lazy(() => import('../visualizations/3d/TheNewsletterAtNoon3D'));

const VIEW_KEY = 'code-executives.the-newsletter-at-noon-scenario.view';

/** White on a 700 shade: at least 4.5:1. */
const CAST_STYLE: Record<CastId, { on: string; off: string }> = {
  you: {
    on: 'border-indigo-700 bg-indigo-700 text-white',
    off: 'border-indigo-200 bg-indigo-50 text-indigo-800',
  },
  sam: {
    on: 'border-pink-700 bg-pink-700 text-white',
    off: 'border-pink-200 bg-pink-50 text-pink-800',
  },
  cache: {
    on: 'border-cyan-700 bg-cyan-700 text-white',
    off: 'border-cyan-200 bg-cyan-50 text-cyan-800',
  },
  database: {
    on: 'border-slate-700 bg-slate-700 text-white',
    off: 'border-slate-300 bg-slate-50 text-slate-700',
  },
};

/** Only on an ending: the takeaway would give away the choice. */
const Takeaway: React.FC = () => (
  <div
    role="note"
    aria-label="What to take away"
    className="mt-4 rounded-xl border border-slate-200 bg-white p-4 text-sm leading-relaxed text-slate-700 shadow-sm"
  >
    <p className="font-semibold text-slate-900">
      First find out which machine is full. More app servers do not help if every request waits for
      the same database. Then give the database more cores, or send it fewer queries. Both work, and
      each has its own weak place.
    </p>
    <ul className="mt-3 list-disc space-y-1.5 pl-5">
      <li>
        All numbers are assumptions for this example. Your own shop has others, so measure first.
      </li>
      <li>
        The larger machine is the right choice if there is little time, if the growth fits a larger
        machine, if a stop at night does no harm, or if a cache cannot help: for writes, or when
        everyone asks for something else.
      </li>
      <li>
        Four times the cores answer four times the queries only if the processor is the limit. If
        the disk, locks or memory are the limit, more cores help little.
      </li>
      <li>
        How long the change to a larger machine takes depends on the system. Plan for a time without
        a database.
      </li>
      <li>
        A hit rate of 80% is neither typical nor measured. In this example, the cache path needs
        more than 50%.
      </li>
      <li>
        Giving up after 2 seconds is a setting. Without a limit, requests would wait longer and
        longer.
      </li>
      <li>
        Real machines often get even slower when they are overloaded. This example leaves that out.
      </li>
      <li>
        A real load balancer needs some failed checks before it notices that a server has stopped.
        Until then, some requests fail.
      </li>
    </ul>
  </div>
);

const TheNewsletterAtNoonScenario: React.FC = () => {
  const rootRef = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();
  const phone = usePhoneScreen();
  const { view, webgl, chooseView } = useViewChoice(VIEW_KEY);
  const is3D = view === '3d';
  const playback = useScenarioPlayback(routeFor);
  const { beat, route, index } = playback;
  const transcript = useMemo(() => getTranscript(route, index), [route, index]);
  const viewer = useStoryViewer({ rootRef, is3D, step: playback.go });
  const fullscreen = viewer.fullscreen.isFullscreen;
  const view2D = (
    <TheNewsletterAtNoon2D beat={beat} orientation={phone ? 'portrait' : 'landscape'} />
  );

  let size = 'mx-auto aspect-[590/418] w-full max-w-[640px]';
  // On a phone, the drawing sets the height, so its labels are as large as the width allows.
  if (phone && !is3D) size = 'w-full';
  else if (fullscreen) size = 'h-[75vh] w-full';
  else if (is3D) size = 'h-[420px] w-full sm:h-[500px]';

  return (
    <>
      <ScenarioShell
        playback={playback}
        viewer={viewer}
        rootRef={rootRef}
        title={SCENARIO.title}
        intro="A scenario with one choice point. The numbers are made up for this example, so that you can check them in your head."
        cast={SCENARIO.cast}
        castStyles={CAST_STYLE}
        transcript={transcript}
        accent="indigo"
        // Nobody types a command here.
        prompt=""
        headerAside={<ViewToggle view={view} onChange={chooseView} webgl={webgl} />}
        fullscreenButton={!is3D}
      >
        <div
          data-viz-viewer
          data-view={view}
          onWheel={viewer.onViewerWheel}
          className={`relative overflow-hidden rounded-xl border border-slate-300 bg-white shadow-lg ${size}`}
        >
          {is3D ? (
            <View3DBoundary view2D={view2D}>
              <TheNewsletterAtNoon3D beat={beat} camera={viewer.camera} instant={reducedMotion} />
            </View3DBoundary>
          ) : (
            view2D
          )}
          {is3D && <Viewer3DHint />}
          {is3D && <WheelZoomHint visible={viewer.wheelHint} />}
          <Viewer3DToolbar
            is3D={is3D}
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
      {playback.atEnding && <Takeaway />}
    </>
  );
};

export default TheNewsletterAtNoonScenario;
