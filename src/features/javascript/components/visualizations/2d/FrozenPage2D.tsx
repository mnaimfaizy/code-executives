import React from 'react';
import EventLoopView2D from '../../../../../shared/components/viz/eventloop/EventLoopView2D';
import { extentOf, type DrawnRegion } from '../../../../../shared/components/viz/eventloop/layout';
import {
  SCENARIO_PATHS,
  runningEntry,
  type ScenarioBeat,
  type ShotId,
} from '../../../utils/frozenPageScenario';
import FrozenPagePicture from './FrozenPagePicture';
import { PICTURE_GAP, pageGeometry, type Orientation } from './frozenPageGeometry';

interface FrozenPage2DProps {
  beat: ScenarioBeat;
  /** `portrait` on a phone. Default `landscape`. */
  orientation?: Orientation;
}

/** Laid out for every path, so no region changes size, whatever the learner picks. */
const SCENARIO_EXTENT = extentOf(SCENARIO_PATHS.flatMap((p) => p.beats));

/** Everything always shows, so a shot only says which parts of the picture the beat is about. */
const SHOTS: Record<ShotId, { page?: true; regions: readonly DrawnRegion[] }> = {
  overview: { regions: [] },
  page: { page: true, regions: [] },
  'page-stack': { page: true, regions: ['stack'] },
  'page-timers': { page: true, regions: ['timers'] },
  'stack-tasks': { regions: ['stack', 'tasks'] },
  queues: { regions: ['microtasks', 'tasks'] },
  'timers-tasks': { regions: ['stack', 'tasks', 'timers'] },
};

/**
 * One browser tab: what its owner sees, above the event loop that decides what they see. The page
 * comes first, because it is what the cast looks at.
 */
const FrozenPage2D: React.FC<FrozenPage2DProps> = ({ beat, orientation = 'landscape' }) => {
  const shot = SHOTS[beat.shot];
  return (
    <>
      <FrozenPagePicture
        page={beat.page}
        focus={beat.focus}
        emphasised={shot.page ?? false}
        orientation={orientation}
      />
      {/* A percentage, because the gap is in the drawings' own units */}
      <div style={{ paddingTop: `${(100 * PICTURE_GAP) / pageGeometry(orientation).width}%` }}>
        <EventLoopView2D
          snapshot={beat}
          focus={beat.focus}
          extent={SCENARIO_EXTENT}
          running={runningEntry(beat)}
          emphasis={shot.regions}
          orientation={orientation}
          label={`Event loop: ${beat.title}`}
        />
      </div>
    </>
  );
};

export default FrozenPage2D;
