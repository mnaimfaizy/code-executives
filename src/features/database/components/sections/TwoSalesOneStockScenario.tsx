import React, { useMemo, useRef } from 'react';
import { usePhoneScreen, useStoryViewer } from '../../../../shared/hooks';
import ScenarioShell from '../../../../shared/components/viz/ScenarioShell';
import { useScenarioPlayback } from '../../../../shared/components/viz/useScenarioPlayback';
import TwoSalesOneStock2D from '../visualizations/2d/TwoSalesOneStock2D';
import {
  SCENARIO,
  getTranscript,
  routeFor,
  type CastId,
} from '../../utils/twoSalesOneStockScenario';

const CAST_STYLE: Record<CastId, { on: string; off: string }> = {
  w1: {
    on: 'border-indigo-600 bg-indigo-600 text-white',
    off: 'border-indigo-200 bg-indigo-50 text-indigo-700',
  },
  w2: {
    on: 'border-violet-600 bg-violet-600 text-white',
    off: 'border-violet-200 bg-violet-50 text-violet-700',
  },
  db: {
    on: 'border-emerald-700 bg-emerald-700 text-white',
    off: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  },
};

/** The Two Sales, One Stock scenario: a lost update, and two ways to prevent it. 2D only. */
const TwoSalesOneStockScenario: React.FC = () => {
  const playback = useScenarioPlayback(routeFor);
  const { beat, route, index } = playback;
  const rootRef = useRef<HTMLDivElement>(null);
  const viewer = useStoryViewer({ rootRef, is3D: false, step: playback.go });
  const fullscreen = viewer.fullscreen.isFullscreen;
  const phone = usePhoneScreen();
  const transcript = useMemo(() => getTranscript(route, index), [route, index]);

  return (
    <>
      <ScenarioShell
        playback={playback}
        viewer={viewer}
        rootRef={rootRef}
        title={SCENARIO.title}
        intro="A scenario with two choice points. Each worker is a process of the shop’s application. The replies are from a real run of PostgreSQL 18.1."
        cast={SCENARIO.cast}
        castStyles={CAST_STYLE}
        transcript={transcript}
        accent="indigo"
        prompt=""
      >
        <div
          data-viz-viewer
          // On a phone: no fixed ratio, so the box follows the portrait drawing
          className={`relative overflow-hidden rounded-xl border border-slate-300 bg-white shadow-lg ${
            phone
              ? 'w-full'
              : fullscreen
                ? 'h-[60vh]'
                : 'mx-auto aspect-[590/228] w-full max-w-[880px]'
          }`}
        >
          <TwoSalesOneStock2D beat={beat} orientation={phone ? 'portrait' : 'landscape'} />
        </div>
      </ScenarioShell>

      {/* Only on an ending: it names both fixes, which would give away both choices */}
      {playback.atEnding && (
        <div
          role="note"
          aria-label="What to take away"
          className="mt-4 space-y-3 text-sm leading-relaxed text-slate-700"
        >
          <p className="rounded-lg border-l-4 border-indigo-500 bg-white p-3 text-slate-900 shadow-sm">
            A transaction alone does not protect a number that you read, change in your application
            and write back. Either lock the row before you read it, or use a stricter level and
            repeat the whole transaction after an error.
          </p>
          <p>
            There is a third way: let the database calculate.{' '}
            <code>UPDATE stock SET qty = qty - 2 WHERE item = &apos;lamp&apos;</code> also has to
            wait, but then it subtracts 2 from the stock that it finds, 7. In our run at the default
            level, the stock ended at 5. This works when the statement itself can calculate the new
            value.
          </p>
          <p>
            This is how PostgreSQL behaves. A level with the same name can behave differently in
            another database. In a published test of MySQL 5.6, an old version, Repeatable Read did
            not prevent a lost update. It is MySQL’s default level. We have not tested a current
            version.
          </p>
        </div>
      )}
    </>
  );
};

export default TwoSalesOneStockScenario;
