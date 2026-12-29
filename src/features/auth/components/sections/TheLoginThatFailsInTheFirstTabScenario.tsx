import React, { useMemo, useRef } from 'react';
import { usePhoneScreen, useStoryViewer } from '../../../../shared/hooks';
import ScenarioShell from '../../../../shared/components/viz/ScenarioShell';
import { useScenarioPlayback } from '../../../../shared/components/viz/useScenarioPlayback';
import TheLoginThatFailsInTheFirstTab2D from '../visualizations/2d/TheLoginThatFailsInTheFirstTab2D';
import {
  SCENARIO,
  getTranscript,
  routeFor,
  type CastId,
} from '../../utils/theLoginThatFailsInTheFirstTabScenario';

/** White on a 700 shade: at least 4.5:1. */
const CAST_STYLE: Record<CastId, { on: string; off: string }> = {
  you: {
    on: 'border-orange-700 bg-orange-700 text-white',
    off: 'border-orange-200 bg-orange-50 text-orange-800',
  },
  auth: {
    on: 'border-slate-700 bg-slate-700 text-white',
    off: 'border-slate-300 bg-slate-50 text-slate-700',
  },
  api: {
    on: 'border-teal-700 bg-teal-700 text-white',
    off: 'border-teal-200 bg-teal-50 text-teal-800',
  },
  sam: {
    on: 'border-pink-700 bg-pink-700 text-white',
    off: 'border-pink-200 bg-pink-50 text-pink-800',
  },
};

/** Only on an ending: the takeaway would give away the choice. */
const Takeaway: React.FC = () => (
  <div
    role="note"
    aria-label="What to take away"
    className="mt-4 space-y-3 rounded-xl border border-slate-200 bg-white p-4 text-sm leading-relaxed text-slate-700 shadow-sm"
  >
    <p className="font-semibold text-slate-900">
      PKCE does not stop a code from leaking. It makes a leaked code useless, as long as every login
      has a new verifier that stays in the browser where the login started.
    </p>
    <p>
      The verifier can also be kept in <code>sessionStorage</code>, which is separate for each tab,
      so two tabs that you open yourself do not overwrite each other&apos;s verifier.
    </p>
    <p>
      In the first part and with the fixed verifier, the app sends no <code>state</code>. It relies
      on PKCE against forged redirects (CSRF), which is allowed if the server supports PKCE.
    </p>
    <p>
      This server is an example. How long a code is valid, whether a failed attempt uses it up, and
      whether a constant challenge is noticed depend on the server.
    </p>
  </div>
);

const TheLoginThatFailsInTheFirstTabScenario: React.FC = () => {
  const rootRef = useRef<HTMLDivElement>(null);
  const playback = useScenarioPlayback(routeFor);
  const { beat, route, index } = playback;
  const transcript = useMemo(() => getTranscript(route, index), [route, index]);
  const viewer = useStoryViewer({ rootRef, is3D: false, step: playback.go });
  const phone = usePhoneScreen();

  return (
    <>
      <ScenarioShell
        playback={playback}
        viewer={viewer}
        rootRef={rootRef}
        title={SCENARIO.title}
        intro="A scenario with one choice point. Each box shows what one party has. Long values are cut to their first four characters."
        cast={SCENARIO.cast}
        castStyles={CAST_STYLE}
        transcript={transcript}
        accent="orange"
        // HTTP requests, not shell commands.
        prompt=""
      >
        {/* No fixed height: the drawing sets it, so its labels are as large as the width allows. */}
        <div
          data-viz-viewer
          className={`relative mx-auto w-full overflow-hidden rounded-xl border border-slate-300 bg-white shadow-lg ${
            viewer.fullscreen.isFullscreen && !phone ? 'h-[75vh]' : 'max-w-[880px]'
          }`}
        >
          <TheLoginThatFailsInTheFirstTab2D
            beat={beat}
            orientation={phone ? 'portrait' : 'landscape'}
          />
        </div>
      </ScenarioShell>
      {playback.atEnding && <Takeaway />}
    </>
  );
};

export default TheLoginThatFailsInTheFirstTabScenario;
