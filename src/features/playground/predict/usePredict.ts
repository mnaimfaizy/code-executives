/**
 * usePredict — Predict mode's state: the switch, the questions of the run in the Trace pane and
 * what the learner answered. Nothing is stored and nothing is counted (ADR 0008).
 */

import { useCallback, useState } from 'react';
import type { Example } from '../utils/examples';
import { askQuestions, type AskableRun } from './askQuestion';
import type { AskedQuestion } from './types';

interface PredictRun {
  exampleId: string;
  /** Null until the run has ended and its steps are there to ask about */
  asked: AskedQuestion[] | null;
  /** One for each question answered so far; null where the learner chose "Show me" */
  answers: (string | null)[];
}

/** A question the learner has answered or passed */
export interface AnsweredQuestion {
  question: AskedQuestion;
  picked: string | null;
}

export interface Predict {
  /** How many questions the loaded example has. 0 without an example. */
  questionCount: number;
  /** The switch */
  on: boolean;
  setOn: (on: boolean) => void;
  /** The learner changed the example's code, so its questions no longer fit */
  edited: boolean;
  /** The run in the Trace pane asks questions */
  active: boolean;
  /**
   * A run starts. True when it will ask questions; `on` is for the run the switch itself starts,
   * before the switch's new state is here.
   */
  begin: (traced: boolean, on?: boolean) => boolean;
  /** The run ended with steps */
  load: (run: Omit<AskableRun, 'code'>) => void;
  /** Index of the step that stays closed until the next question is answered; null without one */
  gate: number | null;
  /** The question to answer next, open or still ahead */
  next: AskedQuestion | null;
  /** One of the questions not answered yet is about the callback that runs next */
  callbackAhead: boolean;
  /** Questions of this run, and how many are answered */
  total: number;
  answered: readonly AnsweredQuestion[];
  /** Answer the next question; null is "Show me" */
  answer: (choice: string | null) => void;
}

export function usePredict(example: Example | null, code: string): Predict {
  const [on, setSwitch] = useState(false);
  const [run, setRun] = useState<PredictRun | null>(null);

  const questions = example?.questions ?? [];
  const edited = example !== null && code !== example.code;

  // An edit, or another example, ends the questions of the run for good: putting the code back
  // must not close steps the learner has since walked past.
  const stale = run !== null && (edited || run.exampleId !== example?.id);
  if (stale) setRun(null);
  const current = stale ? null : run;

  const setOn = useCallback((next: boolean): void => {
    setSwitch(next);
    if (!next) setRun(null);
  }, []);

  const begin = (traced: boolean, switchedOn = on): boolean => {
    const asks = traced && switchedOn && example !== null && !edited && questions.length > 0;
    setRun(asks ? { exampleId: example.id, asked: null, answers: [] } : null);
    return asks;
  };

  const load = useCallback(
    (ended: Omit<AskableRun, 'code'>): void => {
      if (!example?.questions) return;
      const asked = askQuestions(example.questions, { ...ended, code: example.code });
      setRun((prev) => prev && { ...prev, asked });
    },
    [example]
  );

  const answer = useCallback((choice: string | null): void => {
    setRun((prev) => prev && { ...prev, answers: [...prev.answers, choice] });
  }, []);

  const asked = current?.asked ?? [];
  const answers = current?.answers ?? [];
  const next = asked[answers.length] ?? null;

  return {
    questionCount: questions.length,
    on,
    setOn,
    edited,
    active: current !== null && (current.asked === null || asked.length > 0),
    begin,
    load,
    gate: next?.at ?? null,
    next,
    callbackAhead: asked.slice(answers.length).some(({ kind }) => kind === 'callback'),
    total: asked.length,
    answered: answers.map((picked, index) => ({ question: asked[index], picked })),
    answer,
  };
}
