/**
 * The narration of a step: one line that says what the step changed, for a screen reader.
 *
 * It is generated from the trace and claims nothing the trace does not hold: no cause, no
 * purpose, no lesson. A trace is never presented as a story (ADR 0004), so it is not a caption
 * and is not drawn.
 *
 * Pure data: no React, no DOM.
 */

import {
  slotKey,
  type HeapObject,
  type QueueEntry,
  type Snapshot,
  type StackFrame,
} from '../../../../shared/snapshot';
import {
  QUEUE_REGIONS,
  type QueueRegion,
} from '../../../../shared/components/viz/eventloop/layout';
import { MORE_SLOTS, type Step } from '../../tracer';
import { objectName, slotName, slotValue } from '../visualizations/stepWords';

/** Changes a line names before it says "and N more changes", so that it stays one line. */
export const MAX_NARRATED = 4;

const REGION_NAMES: Record<QueueRegion, string> = {
  microtasks: 'microtask queue',
  tasks: 'task queue',
  timers: 'timers',
};

const EMPTY: Snapshot = { frames: [], objects: [] };

function findEntry(
  id: string,
  snapshot: Snapshot
): { entry: QueueEntry; region: QueueRegion } | undefined {
  for (const region of QUEUE_REGIONS) {
    const entry = snapshot[region]?.find((e) => e.id === id);
    if (entry) return { entry, region };
  }
  return undefined;
}

/** What happened to an entry of a queue. */
function moved(id: string, before: Snapshot, now: Snapshot): string | undefined {
  const was = findEntry(id, before);
  const is = findEntry(id, now);
  if (!is) return was && `${was.entry.label} leaves the ${REGION_NAMES[was.region]}`;
  if (is.region === was?.region) return undefined;
  const { label, delay } = is.entry;
  if (is.region !== 'timers') return `${label} joins the ${REGION_NAMES[is.region]}`;
  return `a timer${delay === undefined ? '' : ` of ${delay} ms`} is set for ${label}`;
}

/** Everything one step changed, in the order a line says it. */
function changesOf(step: Step, previous: Step | undefined): string[] {
  const now = step.snapshot;
  const before = previous?.snapshot ?? EMPTY;
  const changes: string[] = [];
  const say = (change: string | undefined): void => {
    if (change) changes.push(change);
  };
  /** The same frame on both steps. Python numbers its frames by depth, so the name counts too. */
  const has = (frames: readonly StackFrame[], frame: StackFrame): boolean =>
    frames.some((f) => f.id === frame.id && f.name === frame.name);

  if (!previous) say('the run starts');

  // Frames that left. One whose return was the step before has been said already.
  const returned = previous?.kind === 'return' ? before.frames.at(-1) : undefined;
  const scriptEnds = step.kind === 'return' && now.frames.length === 0;
  for (const frame of [...before.frames].reverse()) {
    if (!has(now.frames, frame) && frame !== returned && !scriptEnds) {
      say(`${frame.name} leaves the call stack`);
    }
  }

  // The callback the event loop started, then the frames that joined
  const started = step.entryId === undefined ? undefined : findEntry(step.entryId, before);
  const continues = started?.entry.source === 'await';
  if (started && continues) {
    say(`${started.entry.label} continues after its await`);
  } else if (started) {
    // A timer that fired and ran within one step was a task in between.
    const role = started.region === 'microtasks' ? 'microtask' : 'task';
    say(`the ${role} ${started.entry.label} starts`);
  }
  for (const frame of now.frames) {
    if (previous && !continues && !has(before.frames, frame)) say(`${frame.name} is called`);
  }

  // Variables and properties. An object made in this step is named by what points at it first.
  const isNew = (object: HeapObject): boolean =>
    step.focus.includes(object.id) && !before.objects.some((o) => o.id === object.id);
  const fresh = new Map(now.objects.filter(isNew).map((o) => [o.id, o]));
  const slotChanges: string[] = [];
  for (const owner of [...now.frames, ...now.objects]) {
    for (const slot of owner.slots) {
      if (!step.focus.includes(slotKey(owner.id, slot.name))) continue;
      const of = 'kind' in owner ? objectName(owner) : owner.name;
      if (slot.name === MORE_SLOTS) {
        slotChanges.push(`${of} has ${(slot.value ?? '').replace('+', '')} than a step records`);
        continue;
      }
      const target = slot.refId === undefined ? undefined : fresh.get(slot.refId);
      const holds = target
        ? `points to ${target.kind === 'scope' ? '' : 'new '}${objectName(target)}`
        : slotValue(slot, now);
      if (target) fresh.delete(target.id);
      slotChanges.push(
        `${slotName(owner, slot)} in ${of} ${slot.refId === undefined ? 'is ' : ''}${holds}`
      );
    }
  }
  changes.push(...slotChanges);
  for (const object of fresh.values()) {
    // The global scope, which outlives the script: said below, as the script's end
    if (scriptEnds && before.frames.some((f) => f.id === object.id)) continue;
    // A scope is what a function's variables become once its frame is gone and something holds them
    say(
      object.kind === 'scope'
        ? `${objectName(object)} stays on the heap`
        : `new ${objectName(object)}`
    );
  }
  for (const object of now.objects) {
    if (step.focus.includes(object.id) && !isNew(object)) say(`${objectName(object)} lost a slot`);
  }

  for (const id of step.focus) if (id !== step.entryId) say(moved(id, before, now));

  if (step.consoleLength > (previous?.consoleLength ?? 0)) say('the Console gets a new line');
  if (scriptEnds) say('the script ends and the call stack is empty');
  else if (step.kind === 'return') say(`${now.frames.at(-1)?.name} returns`);

  return changes;
}

/**
 * The narration of the step at `index`: where it is in the run, its line, and what it changed.
 * Python's tracer looks when a line is about to run, so there the line is the next one and the
 * changes are those of the line before it.
 */
export function narrateStep(steps: readonly Step[], index: number): string {
  const step = steps[index];
  if (!step) return '';
  const changes = changesOf(step, steps[index - 1]);
  const said = changes.slice(0, MAX_NARRATED);
  const rest = changes.length - said.length;
  if (rest > 0) said.push(`and ${rest} more ${rest === 1 ? 'change' : 'changes'}`);
  const line = step.lineIsNext ? `about to run line ${step.line}` : `line ${step.line}`;
  return `Step ${index + 1} of ${steps.length}, ${line}: ${said.join('; ') || 'no change to show'}.`;
}
