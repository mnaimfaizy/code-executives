/**
 * PredictPanel — Predict mode's part of the Trace pane, over the step controls: the switch, the
 * question that waits before the next step, and what became of the one just answered.
 */

import React, { useEffect, useId, useRef, useState } from 'react';
import { Check, Eye, X } from 'lucide-react';
import type { Predict } from '../../predict/usePredict';
import type { AskedQuestion } from '../../predict/types';
import CodeText from './CodeText';

interface PredictPanelProps {
  predict: Predict;
  /** The question to answer before the next step. Null while the learner is not at one. */
  open: AskedQuestion | null;
  /** Index of the step shown */
  index: number;
  /** The next run records steps. Without them there is nothing to ask about. */
  traced: boolean;
  /** A run is going, so the switch can't start another */
  busy: boolean;
  onToggle: (on: boolean) => void;
  /** null is "Show me" */
  onAnswer: (choice: string | null) => void;
  /** Counts up each time the learner is to be brought here */
  focusRequest: number;
}

const countOf = (count: number, one: string): string => `${count} ${count === 1 ? one : `${one}s`}`;

/** Space presses a button here; it does not reach the Playground, where it plays the steps */
const keepSpace = (event: React.KeyboardEvent): void => {
  if (event.key === ' ') event.stopPropagation();
};

/** The question, its choices as radio buttons, and the way past it */
const Question: React.FC<{
  question: AskedQuestion;
  heading: string;
  /** For the group around it, which goes by the question */
  titleId: string;
  onAnswer: (choice: string | null) => void;
}> = ({ question, heading, titleId, onAnswer }) => {
  const [picked, setPicked] = useState<string | null>(null);
  const name = useId();
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (picked !== null) onAnswer(picked);
      }}
    >
      {/* No fieldset: the group around this form has the same name, which would be read twice */}
      <p id={titleId} className="mb-1 text-xs leading-relaxed">
        <span className="mr-1.5" style={{ color: 'var(--pg-text-secondary)' }}>
          {heading}
        </span>
        <span className="font-semibold">
          <CodeText text={question.prompt} />
        </span>
      </p>
      {question.choices.map((choice) => (
        <label
          key={choice}
          className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-xs hover:bg-white/5"
          style={{ fontFamily: 'var(--pg-font-mono)' }}
        >
          <input
            type="radio"
            name={name}
            value={choice}
            checked={picked === choice}
            onChange={() => setPicked(choice)}
            className="shrink-0 accent-blue-500"
          />
          <span className="min-w-0 break-words whitespace-pre-wrap">{choice}</span>
        </label>
      ))}
      <div className="mt-1.5 flex items-center gap-2">
        <button
          type="submit"
          disabled={picked === null}
          onKeyDown={keepSpace}
          className="rounded-md px-3 py-1 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-50"
          style={{ background: 'var(--pg-accent-blue)', color: 'var(--pg-bg-primary)' }}
        >
          Answer
        </button>
        <button
          type="button"
          onClick={() => onAnswer(null)}
          onKeyDown={keepSpace}
          className="rounded-md px-3 py-1 text-xs hover:bg-white/5"
          style={{ color: 'var(--pg-text-primary)', border: '1px solid var(--pg-border)' }}
        >
          Show me
        </button>
      </div>
    </form>
  );
};

/** What the step shows, beside what the learner said. Right and wrong differ in words and mark. */
const Outcome: React.FC<{ question: AskedQuestion; picked: string | null; titleId: string }> = ({
  question,
  picked,
  titleId,
}) => {
  const right = picked === question.answer;
  const Icon = picked === null ? Eye : right ? Check : X;
  const verdict = picked === null ? '' : right ? 'Right. ' : `Not \`${picked}\`. `;
  return (
    <p className="flex items-start gap-2 text-xs leading-relaxed">
      <Icon
        aria-hidden
        className="mt-0.5 h-4 w-4 shrink-0"
        style={{
          color:
            picked === null
              ? 'var(--pg-text-secondary)'
              : right
                ? 'var(--pg-accent-green)'
                : 'var(--pg-accent-amber)',
        }}
      />
      <span id={titleId} className="min-w-0 break-words">
        <CodeText text={verdict + question.outcome} />
      </span>
    </p>
  );
};

const PredictPanel: React.FC<PredictPanelProps> = ({
  predict,
  open,
  index,
  traced,
  busy,
  onToggle,
  onAnswer,
  focusRequest,
}) => {
  const bodyRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const { questionCount, on, edited, active, total, answered } = predict;

  useEffect(() => {
    if (focusRequest > 0) bodyRef.current?.focus();
  }, [focusRequest]);

  if (questionCount === 0) return null;

  const outcome = open ? undefined : answered.find(({ question }) => question.at === index);
  const left = total - answered.length;
  // A run that asks but has no steps yet has no total either
  const showBody = active && total > 0;

  return (
    <div className="px-3 py-1.5" style={{ borderBottom: '1px solid var(--pg-border)' }}>
      <div className="flex flex-wrap items-center gap-x-3">
        <label className="flex cursor-pointer select-none items-center gap-1.5 py-1 text-xs font-medium">
          <input
            type="checkbox"
            role="switch"
            checked={on && !edited}
            disabled={busy || edited}
            onChange={(event) => onToggle(event.target.checked)}
            className="accent-blue-500"
          />
          Predict
        </label>
        <span className="text-xs" style={{ color: 'var(--pg-text-secondary)' }}>
          {edited
            ? 'Off for code you changed: the questions are about the example as it was.'
            : on && !traced && !active
              ? 'Trace is off, so nothing is asked. Turn Trace on, then run.'
              : `Stops before ${countOf(questionCount, 'step')} and asks what happens.`}
        </span>
      </div>
      {showBody && (
        // It holds the focus from the question to its outcome, so the learner's place is kept
        <div
          ref={bodyRef}
          tabIndex={-1}
          role="group"
          aria-labelledby={titleId}
          className="py-1 max-md:max-h-[45dvh] max-md:overflow-y-auto"
        >
          {open ? (
            <Question
              key={open.at}
              question={open}
              heading={`Question ${answered.length + 1} of ${total}`}
              titleId={titleId}
              onAnswer={onAnswer}
            />
          ) : outcome ? (
            <Outcome {...outcome} titleId={titleId} />
          ) : (
            <p id={titleId} className="text-xs" style={{ color: 'var(--pg-text-secondary)' }}>
              {left > 0
                ? `Step on: ${countOf(left, 'question')} to come.`
                : 'No more questions in this run.'}
            </p>
          )}
        </div>
      )}
    </div>
  );
};

export default PredictPanel;
