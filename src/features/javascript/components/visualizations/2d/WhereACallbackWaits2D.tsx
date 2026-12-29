import React from 'react';
import {
  STORY_BEATS,
  runningEntry,
  type ShotId,
  type StoryBeat,
} from '../../../utils/whereACallbackWaitsStory';
import EventLoopView2D from '../../../../../shared/components/viz/eventloop/EventLoopView2D';
import { extentOf, type DrawnRegion } from '../../../../../shared/components/viz/eventloop/layout';

interface WhereACallbackWaits2DProps {
  beat: StoryBeat;
  /** `portrait` on a phone. Default `landscape`. */
  orientation?: 'landscape' | 'portrait';
}

/** Every beat is laid out for the whole story, so no region changes size from beat to beat. */
const STORY_EXTENT = extentOf(STORY_BEATS);

/** All four regions always show, so a shot only says which of them the beat is about. */
const SHOT_REGIONS: Record<ShotId, readonly DrawnRegion[]> = {
  overview: [],
  waiting: ['waiting', 'stack'],
  'waiting-tasks': ['waiting', 'tasks'],
  'waiting-microtasks': ['waiting', 'tasks', 'microtasks'],
  'stack-queues': ['stack', 'microtasks', 'tasks'],
};

/** The 2D view of the story: the shared event loop view, with the waiting area. */
const WhereACallbackWaits2D: React.FC<WhereACallbackWaits2DProps> = ({ beat, orientation }) => (
  <EventLoopView2D
    snapshot={beat}
    focus={beat.focus}
    extent={STORY_EXTENT}
    running={runningEntry(beat)}
    emphasis={SHOT_REGIONS[beat.shot]}
    orientation={orientation}
    label={`Event loop: ${beat.title}`}
  />
);

export default WhereACallbackWaits2D;
