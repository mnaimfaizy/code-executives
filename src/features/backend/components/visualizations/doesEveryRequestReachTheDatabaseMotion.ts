import { useEffect, useState } from 'react';
import {
  STORY_BEATS,
  beatAfter,
  type StoryBeat,
} from '../../utils/doesEveryRequestReachTheDatabaseStory';

/** All hops of a beat have appeared after this time, also the nine of the last beat. */
const ALL_MS = 1800;
/** Two or three hops do not wait that long for each other. */
const LONGEST_STEP_MS = 500;

/** From one hop to the next. */
export const stepMs = (hops: number): number =>
  Math.min(LONGEST_STEP_MS, ALL_MS / Math.max(1, hops - 1));

export interface StoryMotion {
  /** What the boxes hold right now. */
  state: StoryBeat;
  /** How many hops of the beat have appeared. */
  shown: number;
}

/**
 * What a view draws right now for a beat. After a step forward, the hops appear one after the
 * other, and a box changes with the hop that changes it. With reduced motion, on a step back and
 * on a jump, all of them are there at once.
 */
export function useStoryMotion(beat: StoryBeat, reducedMotion: boolean): StoryMotion {
  const index = STORY_BEATS.findIndex(({ id }) => id === beat.id);
  const total = beat.hops.length;
  const [seen, setSeen] = useState({ index, shown: total });
  if (seen.index !== index)
    setSeen({ index, shown: index === seen.index + 1 ? Math.min(1, total) : total });
  const shown = reducedMotion || seen.index !== index ? total : seen.shown;

  useEffect(() => {
    if (shown >= total) return;
    const timer = window.setTimeout(() => setSeen({ index, shown: shown + 1 }), stepMs(total));
    return () => window.clearTimeout(timer);
  }, [index, shown, total]);

  return { state: beatAfter(index, shown), shown };
}
