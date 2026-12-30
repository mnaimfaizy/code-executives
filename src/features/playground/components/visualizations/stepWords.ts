/**
 * How the Playground names what a step holds, wherever it does so in words: the narration of a
 * step and the table of its drawing. The names are the ones the drawing shows.
 *
 * Pure data: no React, no DOM.
 */

import type { HeapObject, Slot, Snapshot, StackFrame } from '../../../../shared/snapshot';
import { UNINITIALISED } from '../../tracer';

/** An object as its box is headed: `Array #o1`. */
export const objectName = (object: Pick<HeapObject, 'id' | 'label'>): string =>
  `${object.label} #${object.id}`;

/** A slot as its owner's box writes it: an array's are `[0]`, `[1]`. */
export const slotName = (owner: StackFrame | HeapObject, slot: Slot): string =>
  'kind' in owner && owner.kind === 'array' && /^\d+$/.test(slot.name)
    ? `[${slot.name}]`
    : slot.name;

/** The entity a reference points at, by name. Undefined when the snapshot does not hold it. */
export function targetName(refId: string, snapshot: Snapshot): string | undefined {
  const object = snapshot.objects.find((o) => o.id === refId);
  if (object) return objectName(object);
  const frame = snapshot.frames.find((f) => f.id === refId);
  return frame && `frame ${frame.name}`;
}

/** What a slot holds, in words. A drawing says the same with a value or an arrow. */
export function slotValue(slot: Slot, snapshot: Snapshot): string {
  if (slot.refId !== undefined) {
    return `points to ${targetName(slot.refId, snapshot) ?? 'something not shown'}`;
  }
  return slot.value === UNINITIALISED ? 'not initialised yet' : (slot.value ?? '');
}
