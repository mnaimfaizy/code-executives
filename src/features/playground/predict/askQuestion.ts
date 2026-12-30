/**
 * Puts an example's questions to a run of it: reads each answer from the trace, and refuses a
 * question the trace cannot answer reliably. A test asks every question of every example, so
 * one that no longer fits its trace fails there and never reaches a learner.
 *
 * Pure data: no React, no DOM.
 */

import type { Slot, Snapshot } from '../../../shared/snapshot';
import { slotKey } from '../../../shared/snapshot';
import { MORE_SLOTS, UNINITIALISED, type Step, type Trace } from '../tracer';
import type { AskedQuestion, PredictQuestion } from './types';

export const MIN_CHOICES = 3;
export const MAX_CHOICES = 5;
/** A longer value is hard to compare with the others at a glance */
const MAX_VALUE_LENGTH = 80;

/** One run of an example, as the questions see it */
export interface AskableRun {
  code: string;
  trace: Pick<Trace, 'steps' | 'queuesApproximate'>;
  /** What the run printed, one string per Console entry */
  printed: readonly string[];
}

type Refusal = { misfit: string };
export type AskResult = AskedQuestion | Refusal;

export const isAsked = (result: AskResult): result is AskedQuestion => !('misfit' in result);

const misfit = (reason: string): Refusal => ({ misfit: reason });

/** What a slot holds, written as code. Undefined when it can't be written in full. */
function valueText(
  slot: Slot,
  snapshot: Snapshot,
  inside: readonly string[] = []
): string | undefined {
  if (slot.refId === undefined) {
    const { value } = slot;
    // The tracer cuts a long text with the same mark
    if (value === undefined || value === UNINITIALISED || value.includes(MORE_SLOTS))
      return undefined;
    return value;
  }
  const object = snapshot.objects.find(({ id }) => id === slot.refId);
  if (!object || inside.includes(object.id)) return undefined;
  const isList = object.kind === 'array';
  if (!isList && object.label !== 'Object') return undefined;
  const parts: string[] = [];
  for (const own of object.slots) {
    const text =
      own.name === MORE_SLOTS ? undefined : valueText(own, snapshot, [...inside, object.id]);
    if (text === undefined) return undefined;
    parts.push(isList ? text : `${own.name}: ${text}`);
  }
  if (isList) return `[${parts.join(', ')}]`;
  return parts.length === 0 ? '{}' : `{ ${parts.join(', ')} }`;
}

/** The frames that hold a variable of this name, the running one first */
const framesWith = (name: string, { frames }: Snapshot) =>
  [...frames].reverse().filter((frame) => frame.slots.some((slot) => slot.name === name));

/** The slot a path such as `ada.friends[0]` ends at */
function findSlot(path: string, step: Step): Slot | undefined {
  if (!/^[A-Za-z_$][\w$]*(\.[A-Za-z_$][\w$]*|\[\d+\])*$/.test(path)) return undefined;
  const [root, ...rest] = path.split(/[.[\]]+/).filter(Boolean);
  const { snapshot, focus } = step;
  let slot = framesWith(root, snapshot)[0]?.slots.find(({ name }) => name === root);
  if (!slot) {
    // A variable a closure keeps is in a scope on the heap. The one the step changed is meant.
    const changed = snapshot.objects.filter(
      (object) => object.kind === 'scope' && focus.includes(slotKey(object.id, root))
    );
    if (changed.length === 1) slot = changed[0].slots.find(({ name }) => name === root);
  }
  for (const name of rest) {
    const owner = snapshot.objects.find(({ id }) => slot?.refId === id);
    slot = owner?.slots.find((own) => own.name === name);
  }
  return slot;
}

/** The line the learner is about to see run, without the comment behind it */
function lineOf(code: string, line: number): string {
  const text = code.split('\n')[line - 1] ?? '';
  return text.replace(/\s+(\/\/|#)\s.*$/, '').trim();
}

/** The answer among the wrong choices, in an order that does not depend on which one is right */
function withChoices(asked: Omit<AskedQuestion, 'choices'>, wrong: readonly string[]): AskResult {
  const choices = [asked.answer, ...wrong];
  if (new Set(choices).size !== choices.length) return misfit('two of the choices are the same');
  if (choices.length < MIN_CHOICES || choices.length > MAX_CHOICES) {
    return misfit(`${choices.length} choices, not ${MIN_CHOICES} to ${MAX_CHOICES}`);
  }
  return { ...asked, choices: choices.sort((a, b) => a.localeCompare(b, 'en', { numeric: true })) };
}

function askPrints(
  wrong: readonly string[],
  at: number,
  { trace, printed }: AskableRun
): AskResult {
  const now = trace.steps[at].consoleLength;
  const count = now - trace.steps[at - 1].consoleLength;
  // Python's steps don't record printing, so there this is always 0
  if (count !== 1) return misfit(`the step prints ${count} entries, not one`);
  const answer = printed[now - 1];
  if (!answer) return misfit('what the step prints is empty or missing');
  return withChoices(
    {
      kind: 'prints',
      at,
      prompt: 'What does the Console print next?',
      answer,
      outcome: `The Console prints \`${answer}\`.`,
    },
    wrong
  );
}

function askCallback(at: number, { trace }: AskableRun): AskResult {
  if (trace.queuesApproximate) return misfit('the queues of this run are approximate');
  const before = trace.steps[at - 1];
  const { entryId } = trace.steps[at];
  if (entryId === undefined) return misfit('no callback starts at this step');
  if (before.queuesTruncated) return misfit('some waiting callbacks were not recorded');
  const { microtasks = [], tasks = [], timers = [] } = before.snapshot;
  const next = microtasks[0] ?? tasks[0];
  // A callback that joins its queue between the two steps is never drawn as waiting
  if (next?.id !== entryId) return misfit('the callback that runs is not drawn first in its queue');
  const labels = [...microtasks, ...tasks, ...timers].map(({ label }) => label);
  return withChoices(
    {
      kind: 'callback',
      at,
      prompt: 'Which callback runs next?',
      answer: next.label,
      outcome:
        next.source === 'await'
          ? `\`${next.label}\` runs next: it continues after its \`await\`.`
          : `\`${next.label}\` runs next.`,
    },
    labels.filter((_, index) => index !== labels.indexOf(next.label))
  );
}

function askHolds(
  name: string,
  wrong: readonly string[],
  at: number,
  { code, trace }: AskableRun
): AskResult {
  const before = trace.steps[at - 1];
  const step = trace.steps[at];
  if (step.kind === 'call') return misfit('the step starts a call, so its line has not finished');
  const slot = findSlot(name, step);
  if (!slot) return misfit(`the step has no ${name}`);
  const answer = valueText(slot, step.snapshot);
  if (answer === undefined || answer.length > MAX_VALUE_LENGTH) {
    return misfit(`what ${name} holds can't be written in full`);
  }
  // Python records a step before its line runs, so there the line in question is on the step before
  const line = before.lineIsNext ? before.line : step.line;
  // In a recursion every call has the variable: say whose is meant
  const root = name.split(/[.[]/)[0];
  const owner = framesWith(root, step.snapshot)[0];
  const shared = Math.max(
    framesWith(root, before.snapshot).length,
    framesWith(root, step.snapshot).length
  );
  const what = owner && shared > 1 ? `\`${name}\` in \`${owner.name}\`` : `\`${name}\``;
  return withChoices(
    {
      kind: 'holds',
      at,
      prompt: `Line ${line} is next: \`${lineOf(code, line)}\`. What does ${what} hold after it?`,
      answer,
      outcome: `After line ${line}, ${what} holds \`${answer}\`.`,
    },
    wrong
  );
}

/** One question put to one run: ready to ask, or why the run can't answer it */
export function askQuestion(question: PredictQuestion, run: AskableRun): AskResult {
  const at = question.step - 1;
  if (at < 1 || at >= run.trace.steps.length)
    return misfit('the run has no such step to stop before');
  switch (question.kind) {
    case 'prints':
      return askPrints(question.wrong, at, run);
    case 'callback':
      return askCallback(at, run);
    case 'holds':
      return askHolds(question.name, question.wrong, at, run);
  }
}

/** The questions a run can answer, in the order the learner meets them */
export function askQuestions(
  questions: readonly PredictQuestion[],
  run: AskableRun
): AskedQuestion[] {
  return questions
    .map((question) => askQuestion(question, run))
    .filter(isAsked)
    .sort((a, b) => a.at - b.at);
}
