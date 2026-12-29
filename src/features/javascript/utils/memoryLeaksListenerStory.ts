/**
 * Memory leaks story: one beat model, rendered by the shared 2D (SVG) view only.
 * Spec: docs/stories/javascript/memory-leaks-listener.md
 *
 * A panel is removed from the page and stays in memory, because the window's list of listeners
 * holds `fit`, whose scope holds the panel. When `fit` leaves the list, the panel is freed
 * together with `grow`, a listener on the panel itself that nobody removed.
 * Every beat is a full snapshot.
 */

import type {
  HeapGrid,
  HeapObject as SharedHeapObject,
  HeapState,
  Placed,
  Reference,
  Slot,
  Snapshot,
  StackFrame,
} from '../../../shared/snapshot';
import { getReferences } from '../../../shared/snapshot';

// The snapshot shape and its reference helpers are shared with Playground traces (ADR 0004).
export type { Reference, Slot, StackFrame } from '../../../shared/snapshot';
export { getReachable, getReferences, slotKey } from '../../../shared/snapshot';

/** Four of the shared stack-and-heap views' shots. */
export type ShotId = 'overview' | 'heap' | 'bridge' | 'gc';

/** `function` is a listener, `scope` the variables of `showPanel` once its frame is gone. */
export type HeapObjectKind = 'object' | 'function' | 'scope';

/** A story authors every object's cell, so here it is required. */
export type HeapObject = Placed<SharedHeapObject<HeapObjectKind>>;

export type GcPhase = 'mark' | 'sweep';

export type ObjectId = 'window' | 'body' | 'fit' | 'scope' | 'panel' | 'grow';

/** A snapshot plus what the author wrote. */
export interface StoryBeat extends Snapshot<HeapObject> {
  id: string;
  title: string;
  caption: string;
  /** 1-based line in STORY_CODE. */
  line: number;
  shot: ShotId;
  /** Slot keys (`owner.slot`), object ids and frame ids to spotlight on this beat. */
  focus: string[];
  /**
   * The step of a traced run of PLAYGROUND_CODE, counted from 1, that shows this beat's moment:
   * where the story's Playground link opens. Absent on the beats that have no counterpart in that
   * program.
   */
  playgroundStep?: number;
  gcPhase?: GcPhase;
}

/** The heap floor the view lays out for on every beat, so the drawing never changes size. */
export const HEAP_GRID: HeapGrid = { cols: 3, rows: 2 };

export const STORY_CODE = `function showPanel() {
  const panel = document.createElement('div');
  const fit = () => {
    if (panel.isConnected) panel.textContent = innerWidth;
    else window.removeEventListener('resize', fit);
  };
  window.addEventListener('resize', fit);
  panel.addEventListener('click', function grow() { panel.classList.add('big'); });
  document.body.append(panel);
}

showPanel();
document.body.lastChild.remove(); // suppose a collection starts here
window.dispatchEvent(new Event('resize')); // as if resized; suppose another starts here`;

/**
 * The program the story's Playground link opens, with a `Set` in place of the window's list of
 * listeners. The tracer cannot read a real list, so a trace of STORY_CODE would draw the leaked
 * panel as unreachable.
 */
export const PLAYGROUND_CODE = `const listeners = new Set(); // stands in for the window's list of listeners

function showPanel() {
  const panel = { name: 'panel', open: true };
  const fit = () => {
    if (!panel.open) listeners.delete(fit);
  };
  listeners.add(fit);
  return panel;
}

let panel = showPanel();
panel.open = false;
panel = null; // only the listener leads to the panel now
for (const listener of listeners) listener();
console.log(listeners.size);`;

const value = (name: string, text: string): Slot => ({ name, value: text });
const ref = (name: string, refId: string): Slot => ({ name, refId });

/** What the program cannot read as a property is in double brackets, as in the tracer. */
const LISTENERS = '[[listeners]]';
const SCOPE = '[[scope]]';

/** A root: the path to everything that is kept starts at its `window` slot. */
const globalFrame: StackFrame = {
  id: 'global',
  name: 'global',
  slots: [ref('window', 'window'), value('showPanel', 'ƒ')],
};

const showPanelFrame: StackFrame = {
  id: 'showPanel',
  name: 'showPanel()',
  slots: [ref('panel', 'panel'), ref('fit', 'fit')],
};

/** The window calls `fit`. A running function still uses the scope it was made in. */
const fitFrame: StackFrame = { id: 'fitCall', name: 'fit()', slots: [ref(SCOPE, 'scope')] };

interface HeapOptions {
  /** `fit` is in the window's list of listeners. */
  windowHoldsFit: boolean;
  /** The panel is the body's last child. */
  inPage: boolean;
  /** `grow` exists and is in the panel's list of listeners. */
  grow?: boolean;
  /** `showPanel` has returned, so its variables are a scope on the heap and not a frame. */
  returned?: boolean;
  /** State of `window` and `body`. */
  page?: HeapState;
  /** State of `fit`, `scope`, `panel` and `grow`. */
  group?: HeapState;
}

/** The heap of one beat. Every object has one fixed cell. */
const heap = ({
  windowHoldsFit,
  inPage,
  grow = true,
  returned = true,
  page = 'live',
  group = 'live',
}: HeapOptions): HeapObject[] => {
  const variables = ref(SCOPE, returned ? 'scope' : showPanelFrame.id);
  const objects: HeapObject[] = [
    {
      id: 'window',
      label: 'window',
      kind: 'object',
      slots: [
        ref('document.body', 'body'),
        windowHoldsFit ? ref(LISTENERS, 'fit') : value(LISTENERS, 'empty'),
      ],
      cell: { col: 0, row: 0 },
      state: page,
    },
    {
      id: 'body',
      label: 'body',
      kind: 'object',
      slots: [inPage ? ref('lastChild', 'panel') : value('lastChild', 'null')],
      cell: { col: 0, row: 1 },
      state: page,
    },
    {
      id: 'fit',
      label: 'ƒ fit',
      kind: 'function',
      slots: [variables],
      cell: { col: 1, row: 0 },
      state: group,
    },
  ];
  if (returned) {
    objects.push({
      id: 'scope',
      label: 'scope',
      kind: 'scope',
      slots: [ref('panel', 'panel'), ref('fit', 'fit')],
      cell: { col: 2, row: 0 },
      state: group,
    });
  }
  objects.push({
    id: 'panel',
    label: 'div',
    kind: 'object',
    slots: [
      value('isConnected', String(inPage)),
      grow ? ref(LISTENERS, 'grow') : value(LISTENERS, 'empty'),
    ],
    cell: { col: 1, row: 1 },
    state: group,
  });
  if (grow) {
    objects.push({
      id: 'grow',
      label: 'ƒ grow',
      kind: 'function',
      slots: [variables],
      cell: { col: 2, row: 1 },
      state: group,
    });
  }
  return objects;
};

export const STORY_BEATS: StoryBeat[] = [
  {
    id: 'listen-on-window',
    title: 'The window holds a function',
    caption:
      'showPanel has made a div and a function, fit. addEventListener puts fit in the list of listeners that belongs to the window, so the window now holds a reference to it. fit uses panel, so it holds a reference to the variables of showPanel.',
    line: 7,
    playgroundStep: 6,
    shot: 'overview',
    frames: [globalFrame, showPanelFrame],
    objects: heap({ windowHoldsFit: true, inPage: false, grow: false, returned: false }),
    focus: ['window.[[listeners]]', 'fit', 'fit.[[scope]]'],
  },
  {
    id: 'listen-on-panel',
    title: 'The panel holds one too',
    caption:
      'The panel gets a listener of its own, grow. This one is in the panel’s list, not the window’s. grow also uses panel, so the two can reach each other. Two listeners that use the same panel: remember which list each one is in.',
    line: 8,
    shot: 'heap',
    frames: [globalFrame, showPanelFrame],
    objects: heap({ windowHoldsFit: true, inPage: false, returned: false }),
    focus: ['panel.[[listeners]]', 'grow', 'grow.[[scope]]'],
  },
  {
    id: 'panel-in-page',
    title: 'The panel joins the page',
    caption:
      'append puts the panel in the document: the body now refers to it as its last child. The program can reach the panel in several ways: from the variable panel, from the page, and through the listener on the window.',
    line: 9,
    shot: 'heap',
    frames: [globalFrame, showPanelFrame],
    objects: heap({ windowHoldsFit: true, inPage: true, returned: false }),
    focus: ['body.lastChild', 'panel', 'panel.isConnected'],
  },
  {
    id: 'scope-stays',
    title: 'The frame goes, its variables stay',
    caption:
      'showPanel has returned and its frame is gone. Its variables are not: fit and grow still refer to them, so they live on, drawn here as a scope on the heap. A function together with the variables it can still use is a closure.',
    line: 12,
    playgroundStep: 8,
    shot: 'bridge',
    frames: [globalFrame],
    objects: heap({ windowHoldsFit: true, inPage: true }),
    focus: ['scope', 'fit.[[scope]]', 'grow.[[scope]]'],
  },
  {
    id: 'panel-removed',
    title: 'Removed from the page',
    caption:
      'remove() takes the panel out of the document. The body no longer refers to it, and nobody can see it. It is now a detached node. remove() changed the page and nothing else: the window’s list of listeners is as it was. Is the panel garbage?',
    line: 13,
    playgroundStep: 10,
    shot: 'heap',
    frames: [globalFrame],
    objects: heap({ windowHoldsFit: true, inPage: false }),
    focus: ['body.lastChild', 'panel', 'panel.isConnected'],
  },
  {
    id: 'still-reached',
    title: 'The collector still reaches it',
    caption:
      'No. Suppose a collection starts here. From the global frame it reaches the window, then fit, then the scope, then the panel. Everything is marked, so nothing is freed. The program is finished with the panel, but one forgotten listener keeps it. That is a memory leak.',
    line: 13,
    playgroundStep: 10,
    shot: 'gc',
    frames: [globalFrame],
    objects: heap({ windowHoldsFit: true, inPage: false, page: 'marked', group: 'marked' }),
    focus: ['global.window', 'window.[[listeners]]', 'fit.[[scope]]', 'scope.panel', 'panel'],
    gcPhase: 'mark',
  },
  {
    id: 'listener-runs',
    title: 'The listener still runs',
    caption:
      'The window is resized, so it calls fit, and fit reads the removed panel. The collector was right to keep it: code that can still run can still use it. This time fit finds that the panel is no longer connected to the page.',
    line: 4,
    playgroundStep: 13,
    shot: 'overview',
    frames: [globalFrame, fitFrame],
    objects: heap({ windowHoldsFit: true, inPage: false }),
    focus: ['fitCall', 'fitCall.[[scope]]', 'scope.panel', 'panel.isConnected'],
  },
  {
    id: 'listener-removed',
    title: 'removeEventListener cuts one reference',
    caption:
      'So fit takes itself off the window’s list. It passes the same function that was added; a new function with the same code would match nothing. One reference is gone. Nothing has been freed, and fit is still running, so its scope is still in use.',
    line: 5,
    playgroundStep: 14,
    shot: 'overview',
    frames: [globalFrame, fitFrame],
    objects: heap({ windowHoldsFit: false, inPage: false }),
    focus: ['window.[[listeners]]', 'fit'],
  },
  {
    id: 'no-path-left',
    title: 'One listener was never removed',
    caption:
      'fit has returned. Look at grow: nobody removed it. It is still in the panel’s list, and through its scope it still refers to the panel. All four objects have a reference arriving. Will grow keep the panel alive, as fit did?',
    line: 14,
    playgroundStep: 16,
    shot: 'heap',
    frames: [globalFrame],
    objects: heap({ windowHoldsFit: false, inPage: false }),
    focus: ['panel.[[listeners]]', 'grow', 'grow.[[scope]]', 'scope.panel'],
  },
  {
    id: 'not-reached',
    title: 'The search ends at the window',
    caption:
      'Suppose another collection starts here. It reaches the window and the body, and there the references end. Four objects get no mark. grow is held only by the panel, and the panel only by objects that nothing outside the group refers to.',
    line: 14,
    playgroundStep: 16,
    shot: 'gc',
    frames: [globalFrame],
    objects: heap({ windowHoldsFit: false, inPage: false, page: 'marked', group: 'unmarked' }),
    focus: ['global.window', 'window', 'window.document.body', 'body'],
    gcPhase: 'mark',
  },
  {
    id: 'all-freed',
    title: 'The panel is freed at last',
    caption:
      'No. The panel, its scope and both functions are reclaimed together, grow included. A listener is a leak when something that lives longer holds it, as the window held fit. When this happens is up to the engine: a program can drop the last path, not start the collection.',
    line: 14,
    playgroundStep: 16,
    shot: 'gc',
    frames: [globalFrame],
    objects: heap({ windowHoldsFit: false, inPage: false, page: 'marked', group: 'collected' }),
    focus: ['panel', 'fit', 'scope', 'grow'],
    gcPhase: 'sweep',
  },
];

export const isFocused = (beat: StoryBeat, key: string) => beat.focus.includes(key);

/** The ids of the objects in one state on a beat, in heap order. */
export const withState = (beat: StoryBeat, state: HeapState): string[] =>
  beat.objects.filter((object) => object.state === state).map((object) => object.id);

/** The references arriving at an entity on a snapshot. */
export const incoming = (snapshot: Snapshot, id: string): Reference[] =>
  getReferences(snapshot).filter((reference) => reference.to === id);
