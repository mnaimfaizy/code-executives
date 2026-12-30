import React, { useMemo, useRef } from 'react';
import { usePhoneScreen, useStoryViewer } from '../../../../shared/hooks';
import ScenarioShell from '../../../../shared/components/viz/ScenarioShell';
import { useScenarioPlayback } from '../../../../shared/components/viz/useScenarioPlayback';
import TheFixThatDisappeared2D from '../visualizations/2d/TheFixThatDisappeared2D';
import { SCENARIO, getTranscript, routeFor } from '../../utils/theFixThatDisappearedScenario';

const CAST_STYLE = {
  you: {
    on: 'border-orange-500 bg-orange-500 text-white',
    off: 'border-orange-200 bg-orange-50 text-orange-700',
  },
};

/**
 * Full screen is wide and low: the drawing stays low enough to be seen with its controls. The
 * title, the cast strip and the controls get the other 260px.
 */
const FULLSCREEN_WIDTH = 'max-w-[calc((100vh-260px)*660/256)]';

const TheFixThatDisappearedScenario: React.FC = () => {
  const rootRef = useRef<HTMLDivElement>(null);
  const playback = useScenarioPlayback(routeFor);
  const { beat, route, index } = playback;
  const transcript = useMemo(() => getTranscript(route, index), [route, index]);
  const viewer = useStoryViewer({ rootRef, is3D: false, step: playback.go });
  const phone = usePhoneScreen();

  return (
    <ScenarioShell
      playback={playback}
      viewer={viewer}
      rootRef={rootRef}
      title={SCENARIO.title}
      intro={
        <>
          A scenario with one choice point. Ids are from a real run. Yours would be different,
          because an id depends on the author and the time. In a terminal, Git also shows labels
          such as <code>(HEAD -&gt; main)</code>.
        </>
      }
      cast={SCENARIO.cast}
      castStyles={CAST_STYLE}
      transcript={transcript}
      accent="orange"
    >
      {/* No fixed height: the drawing sets it, so its labels are as large as the width allows. */}
      <div
        data-viz-viewer
        className={`relative mx-auto w-full overflow-hidden rounded-xl border border-slate-300 bg-white shadow-lg ${
          viewer.fullscreen.isFullscreen && !phone ? FULLSCREEN_WIDTH : 'max-w-[880px]'
        }`}
      >
        <TheFixThatDisappeared2D beat={beat} orientation={phone ? 'portrait' : 'landscape'} />
      </div>
    </ScenarioShell>
  );
};

export default TheFixThatDisappearedScenario;
