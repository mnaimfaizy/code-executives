/**
 * Predict mode (ADR 0008): an example's questions about its own trace. An author picks the
 * moment and the kind of question; the answer is read from the run.
 *
 * Pure data: no React, no DOM.
 */

interface QuestionAt {
  /**
   * The step that holds the answer, counted from 1 as the step controls count. The question is
   * asked on the step before it.
   */
  step: number;
}

export type PredictQuestion =
  /** What does the Console print next? The step prints one entry. */
  | (QuestionAt & { kind: 'prints'; wrong: readonly string[] })
  /** Which callback runs next? The choices are the callbacks waiting at that moment. */
  | (QuestionAt & { kind: 'callback' })
  /** What does this variable hold after the next line? */
  | (QuestionAt & {
      kind: 'holds';
      /** A variable of a frame, or a path from one: `count`, `ada.friends[0]` */
      name: string;
      /** Written as the answer is: `[1, 2]`, `{ name: 'Bob' }`, `null` */
      wrong: readonly string[];
    });

/** A question that fits its run, ready to be put to the learner. `backticks` mark code. */
export interface AskedQuestion {
  kind: PredictQuestion['kind'];
  /** Index of the step that holds the answer: it stays closed until the question is answered */
  at: number;
  prompt: string;
  /** Three to five, the answer among them, in an order that says nothing about it */
  choices: readonly string[];
  answer: string;
  /** What the step shows, as a sentence */
  outcome: string;
}
