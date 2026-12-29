import React, { useMemo, useRef } from 'react';
import { usePhoneScreen, useStoryViewer } from '../../../../shared/hooks';
import ScenarioShell from '../../../../shared/components/viz/ScenarioShell';
import StoryCaption from '../../../../shared/components/viz/StoryCaption';
import StoryCodePanel from '../../../../shared/components/viz/StoryCodePanel';
import { useScenarioPlayback } from '../../../../shared/components/viz/useScenarioPlayback';
import FrozenPage2D from '../visualizations/2d/FrozenPage2D';
import {
  CODE_NOTE,
  PAUSE_LINE,
  SCENARIO,
  codeFor,
  getTranscript,
  isFocused,
  routeFor,
  type CastId,
  type ScenarioBeat,
} from '../../utils/frozenPageScenario';

const CAST_STYLE: Record<CastId, { on: string; off: string }> = {
  you: {
    on: 'border-indigo-600 bg-indigo-600 text-white',
    off: 'border-indigo-200 bg-indigo-50 text-indigo-700',
  },
  alex: {
    on: 'border-pink-700 bg-pink-700 text-white',
    off: 'border-pink-200 bg-pink-50 text-pink-700',
  },
};

/**
 * Full screen is wide and low: the picture stays low enough to be seen with its controls. The
 * title, the cast strip, "Has run" and the controls take 252px, so the picture leaves them 260px.
 * On a screen under 720px high that would draw its labels below 10px, so there it scrolls instead.
 */
const FULLSCREEN_WIDTH =
  'max-w-[calc(75vh*818/496)] [@media(min-height:720px)]:max-w-[calc(min(75vh,100vh-260px)*818/496)]';

/** The version of the code this beat runs, with what the variable on its first line holds now. */
const Code: React.FC<{ beat: ScenarioBeat }> = ({ beat }) => {
  const { version, line } = beat.code;
  const lines = useMemo(() => codeFor(version).split('\n'), [version]);
  const now = (
    <span
      data-testid="cancelled-now"
      className={`ml-3 self-center whitespace-nowrap rounded border px-1.5 text-[12px] leading-5 ${
        isFocused(beat, 'cancelled')
          ? 'border-amber-400 bg-amber-400/20 font-bold text-amber-100'
          : 'border-slate-500 text-slate-300'
      }`}
    >
      now: {String(beat.cancelled)}
    </span>
  );
  return (
    <div>
      <div
        className={`rounded-xl ${isFocused(beat, 'code') ? 'ring-2 ring-amber-600 ring-offset-2' : ''}`}
      >
        <StoryCodePanel
          lines={lines}
          activeLine={line}
          markedLine={isFocused(beat, 'code.pause') ? PAUSE_LINE : undefined}
          notes={{ 1: now }}
        />
      </div>
      {/* Keeps its line when it is empty, so nothing below moves from beat to beat. */}
      <p className="mt-2 min-h-5 text-sm font-semibold text-slate-700" data-testid="idle-note">
        {line === undefined && 'No code is running.'}
      </p>
      <p className="text-sm text-slate-700">
        <StoryCaption text={CODE_NOTE} />
      </p>
    </div>
  );
};

/** What has run since the last click on Search, in order. */
const HasRun: React.FC<{ beat: ScenarioBeat }> = ({ beat }) => (
  <p
    className={`rounded-lg border bg-white px-3 py-2 text-sm text-slate-700 ${
      isFocused(beat, 'ran') ? 'border-amber-600 ring-1 ring-amber-600' : 'border-slate-200'
    }`}
    data-testid="has-run"
  >
    <span className="font-semibold text-slate-900">Has run:</span>{' '}
    {beat.ran.length > 0 ? beat.ran.map((item) => item.label).join(', then ') : 'nothing yet'}
  </p>
);

/** A search that cannot be stopped, and the two ways to split it. 2D only, so there is no toggle. */
const FrozenPageScenario: React.FC = () => {
  const playback = useScenarioPlayback(routeFor);
  const rootRef = useRef<HTMLDivElement>(null);
  const phone = usePhoneScreen();
  const viewer = useStoryViewer({ rootRef, is3D: false, step: playback.go });
  const { beat, route, index } = playback;
  const transcript = useMemo(() => getTranscript(route, index), [route, index]);

  return (
    <ScenarioShell
      playback={playback}
      viewer={viewer}
      rootRef={rootRef}
      title={SCENARIO.title}
      intro="A scenario with one choice point. One browser tab is drawn at a time, and its name tag says whose it is. All times come from one run on one fast computer."
      cast={SCENARIO.cast}
      castStyles={CAST_STYLE}
      transcript={transcript}
      accent="indigo"
      code={<Code beat={beat} />}
    >
      <div
        data-viz-viewer
        data-view="2d"
        className={`relative w-full overflow-hidden rounded-xl border border-slate-300 bg-white shadow-lg xl:p-2 ${
          viewer.fullscreen.isFullscreen && !phone ? `mx-auto ${FULLSCREEN_WIDTH}` : ''
        }`}
      >
        <FrozenPage2D beat={beat} orientation={phone ? 'portrait' : 'landscape'} />
      </div>
      <HasRun beat={beat} />
    </ScenarioShell>
  );
};

export default FrozenPageScenario;
