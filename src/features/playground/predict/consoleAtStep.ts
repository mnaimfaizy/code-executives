import type { ConsoleEntry } from '../types';
import type { Step } from '../tracer';

interface PredictRunState {
  /** The run is still going: its steps are not here yet, only what it has printed */
  running: boolean;
  steps: readonly Step[];
  index: number;
  /** Every question of the run is answered */
  done: boolean;
}

/**
 * What the Console shows while a run asks questions, so that it never prints an answer first: the
 * entries printed up to the current step. Python's steps don't record printing, so there the
 * Console waits until the last question is answered.
 *
 * `entries` holds this run's alone: the Console is cleared when such a run starts.
 */
export function consoleAtStep(
  entries: ConsoleEntry[],
  { running, steps, index, done }: PredictRunState
): ConsoleEntry[] {
  if (running) return [];
  const step = steps[index];
  // A run that recorded no steps says why in the Console
  if (!step) return entries;
  if (step.lineIsNext) return done ? entries : [];
  // What comes after the last step belongs to the end of the run: an uncaught error, a note
  if (index === steps.length - 1) return entries;
  return entries.slice(0, step.consoleLength);
}
