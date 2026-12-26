import React from 'react';
import type { StoryBeat } from '../../../utils/stackHeapStory';
import StackHeapView2D from '../../../../../shared/components/viz/stackheap/StackHeapView2D';
import type { PortraitPlan } from '../../../../../shared/components/viz/stackheap/portraitGeometry';

interface StackHeap2DProps {
  beat: StoryBeat;
  /** On a phone: the story's portrait layout. Absent: the landscape drawing. */
  portraitPlan?: PortraitPlan;
}

/** The Stack ↔ Heap story's 2D view: the shared stack-and-heap view, drawing one beat. */
const StackHeap2D: React.FC<StackHeap2DProps> = ({ beat, portraitPlan }) => (
  <StackHeapView2D
    snapshot={beat}
    focus={beat.focus}
    gcPhase={beat.gcPhase}
    orientation={portraitPlan ? 'portrait' : 'landscape'}
    plan={portraitPlan}
    label={`Stack and heap: ${beat.title}`}
  />
);

export default StackHeap2D;
