import { useEffect, useState } from 'react';
import {
  STORY_BEATS,
  momentsAt,
  pageBeforeOf,
  type PageRow,
  type StoryBeat,
} from '../../utils/whichRowIsWhichStory';

/** Slow at both ends. */
const ease = (t: number) => t * t * (3 - 2 * t);

export interface RowInMotion {
  row: PageRow;
  /** Where it stands: between two places while it moves. */
  place: number;
  /** From 0 to 1 while React moves this row, else 0 or 1. */
  way: number;
  /** 1 when the name can be read; less while React writes a new one. */
  nameOpacity: number;
}

/** The rows on the page after some of the beat's changes, as both views draw them. */
export function rowsAt(beat: StoryBeat, passed: number): RowInMotion[] {
  const before = pageBeforeOf(beat);
  return beat.page.map((row) => {
    const at = beat.operations.findIndex(({ li }) => li === row.id);
    if (at < 0) return { row, place: row.place, way: 0, nameOpacity: 1 };
    const old = before.find(({ id }) => id === row.id)!;
    const done = Math.min(1, Math.max(0, passed - at));
    if (beat.operations[at].kind === 'move')
      return {
        row: done === 0 ? old : row,
        place: old.place + (row.place - old.place) * ease(done),
        way: done,
        nameOpacity: 1,
      };
    return {
      row: done < 0.5 ? old : row,
      place: row.place,
      way: 0,
      nameOpacity: Math.abs(1 - 2 * done),
    };
  });
}

/** One change to the page: long enough to follow a row to its new place. */
export const MOMENT_MS = 700;

/**
 * How many of a beat's moments have passed, as a number that runs from 0 to all of them after a
 * step forward: 1.5 is the middle of the second one. With reduced motion, on a step back and on
 * a jump, all of them have passed at once.
 */
function useMoments(index: number, reducedMotion: boolean): number {
  const total = momentsAt(index);
  const [shown, setShown] = useState({ index, passed: total });
  if (shown.index !== index)
    setShown({ index, passed: !reducedMotion && index === shown.index + 1 ? 0 : total });
  const passed = reducedMotion || shown.index !== index ? total : shown.passed;
  const running = passed < total;

  useEffect(() => {
    if (!running) return;
    let start: number | undefined;
    let frame = requestAnimationFrame(function step(now) {
      start ??= now;
      const next = Math.min(total, (now - start) / MOMENT_MS);
      setShown({ index, passed: next });
      if (next < total) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [running, index, total]);

  return passed;
}

export interface StoryMotion {
  /** The beat to draw: between the parts, first the end of part 1. */
  shown: StoryBeat;
  /** How many of its changes to the page have happened. */
  passed: number;
  /** How much of the list is there: it goes to 0 and comes back between the parts. */
  presence: number;
}

/** What a view draws right now for a beat. */
export function useStoryMotion(beat: StoryBeat, reducedMotion: boolean): StoryMotion {
  const index = STORY_BEATS.findIndex(({ id }) => id === beat.id);
  const passed = useMoments(index, reducedMotion);
  const before = STORY_BEATS[index - 1];
  // Between the parts, the old list leaves before the new one comes, so nothing travels back
  if (before !== undefined && before.part !== beat.part) {
    const shown = passed < 0.5 ? before : beat;
    return { shown, passed: shown.operations.length, presence: Math.abs(1 - 2 * passed) };
  }
  const changes = momentsAt(index) > 0 ? passed : beat.operations.length;
  return { shown: beat, passed: changes, presence: 1 };
}
