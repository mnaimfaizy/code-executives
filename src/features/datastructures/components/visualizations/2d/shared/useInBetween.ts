import { useEffect, useState } from 'react';

/** How long a state between two beats stays up: long enough to follow one move. */
export const IN_BETWEEN_MS = 600;

/**
 * True for a moment after the story steps forward to a beat that happens in two moves, so the
 * view can draw the state after the first one. Never true with reduced motion, on a step back
 * or on a jump: those show the beat itself at once.
 */
export function useInBetween(
  index: number,
  hasInBetween: (index: number) => boolean,
  reducedMotion: boolean
): boolean {
  const [shown, setShown] = useState({ index, between: false });
  if (shown.index !== index)
    setShown({
      index,
      between: !reducedMotion && index === shown.index + 1 && hasInBetween(index),
    });
  const { between } = shown;
  useEffect(() => {
    if (!between) return;
    const timer = window.setTimeout(() => setShown({ index, between: false }), IN_BETWEEN_MS);
    return () => window.clearTimeout(timer);
  }, [between, index]);
  return between && !reducedMotion && shown.index === index;
}
