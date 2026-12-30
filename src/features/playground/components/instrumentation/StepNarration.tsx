/**
 * StepNarration — Says each step to a screen reader: one line in a live region that is not
 * drawn (narrateStep.ts writes the line).
 */

import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Step } from '../../tracer';
import { narrateStep } from './narrateStep';

interface StepNarrationProps {
  /** Every step of the trace; empty without one */
  steps: readonly Step[];
  /** Index into `steps` of the step shown */
  index: number;
  /** While the steps play nothing is said: they pass faster than a line can be read out */
  isPlaying: boolean;
  /** Said after the step's line: the question that waits before the next step (Predict mode) */
  note?: string;
}

/** A key held down passes many steps. Only one that stays this long is said. */
export const NARRATION_DELAY_MS = 150;

/** The lens in full screen, if one is. */
const fullscreenLens = (): Element | null => {
  const element = document.fullscreenElement ?? null;
  return element?.closest('[data-theme="playground"]') ? element : null;
};

const StepNarration: React.FC<StepNarrationProps> = ({ steps, index, isPlaying, note }) => {
  const line = useMemo(
    () => [narrateStep(steps, index), note].filter(Boolean).join(' '),
    [steps, index, note]
  );
  const [said, setSaid] = useState('');
  const [host, setHost] = useState(fullscreenLens);

  useEffect(() => {
    if (isPlaying) return;
    const timer = setTimeout(() => setSaid(line), NARRATION_DELAY_MS);
    return () => clearTimeout(timer);
  }, [line, isPlaying]);

  // What is outside a full-screen element is hidden from a screen reader too, so while a lens
  // is in full screen the region is inside it.
  useEffect(() => {
    const sync = (): void => setHost(fullscreenLens());
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);

  const region = (
    <p className="sr-only" aria-live="polite" aria-atomic="true" data-testid="step-narration">
      {said}
    </p>
  );
  return host ? createPortal(region, host) : region;
};

export default StepNarration;
