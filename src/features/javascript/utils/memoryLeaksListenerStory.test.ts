import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Snapshot } from '../../../shared/snapshot';
import { traceSync } from '../../playground/tracer/trace';
import {
  getReachable,
  getReferences,
  HEAP_GRID,
  incoming,
  isFocused,
  PLAYGROUND_CODE,
  slotKey,
  STORY_BEATS,
  STORY_CODE,
  withState,
} from './memoryLeaksListenerStory';
import type { StoryBeat } from './memoryLeaksListenerStory';

// docs/stories/javascript/memory-leaks-listener.md: the beats, and the claims proved below.

const beat = (id: string) => STORY_BEATS.find((b) => b.id === id)!;
const codeLines = STORY_CODE.split('\n');
const words = (text: string) => text.trim().split(/\s+/).length;
const sorted = (ids: Iterable<string>) => [...ids].sort();
const refIds = (b: StoryBeat) => getReferences(b).map((ref) => ref.id);

/** What the window alone keeps alive once `showPanel` has returned. */
const GROUP = ['fit', 'grow', 'panel', 'scope'];
const PAGE = ['body', 'window'];
const WINDOW_LIST = 'window.[[listeners]]';
const PANEL_LIST = 'panel.[[listeners]]';

/** The same snapshot with one slot's reference taken out. */
const without = (b: StoryBeat, key: string): Snapshot => ({
  ...b,
  objects: b.objects.map((o) => ({
    ...o,
    slots: o.slots.map((s) =>
      slotKey(o.id, s.name) === key ? { name: s.name, value: 'empty' } : s
    ),
  })),
});

describe('memory leaks story model', () => {
  it('tells the approved 11 beats, in order', () => {
    expect(STORY_BEATS.map((b) => b.id)).toEqual([
      'listen-on-window',
      'listen-on-panel',
      'panel-in-page',
      'scope-stays',
      'panel-removed',
      'still-reached',
      'listener-runs',
      'listener-removed',
      'no-path-left',
      'not-reached',
      'all-freed',
    ]);
    expect(new Set(STORY_BEATS.map((b) => b.id)).size).toBe(11);
  });

  it.each(STORY_BEATS)('$id is internally consistent', (b) => {
    expect(codeLines.length).toBeLessThanOrEqual(20);
    expect(codeLines[b.line - 1]?.trim()).toBeTruthy();
    expect(words(b.title)).toBeLessThanOrEqual(8);
    expect(words(b.caption)).toBeLessThanOrEqual(60);
    expect(b.title + b.caption).not.toContain('`');

    const owners = [...b.frames, ...b.objects];
    const ids = owners.map((owner) => owner.id);
    expect(new Set(ids).size).toBe(ids.length);
    // A target is a heap object, or the frame whose variables a function uses.
    for (const ref of getReferences(b)) expect(ids).toContain(ref.to);

    const keys = [...ids, ...owners.flatMap((o) => o.slots.map((s) => slotKey(o.id, s.name)))];
    expect(b.focus.length).toBeGreaterThan(0);
    for (const key of b.focus) {
      expect(keys).toContain(key);
      expect(isFocused(b, key)).toBe(true);
    }

    const cells = b.objects.map((o) => `${o.cell.col},${o.cell.row}`);
    expect(new Set(cells).size).toBe(cells.length);
    for (const { cell } of b.objects) {
      expect(cell.col).toBeLessThan(HEAP_GRID.cols);
      expect(cell.row).toBeLessThan(HEAP_GRID.rows);
    }
    // The path starts at the global frame, so no other root is recorded.
    expect(b.roots).toBeUndefined();
  });

  it('keeps each object in one cell, with one label and kind', () => {
    const last = STORY_BEATS[STORY_BEATS.length - 1];
    expect(sorted(last.objects.map((o) => o.id))).toEqual(sorted([...PAGE, ...GROUP]));
    for (const b of STORY_BEATS) {
      for (const { id, label, kind, cell } of b.objects) {
        expect(last.objects.find((o) => o.id === id)).toMatchObject({ label, kind, cell });
      }
    }
  });

  it('marks and collects only while a collection runs', () => {
    for (const b of STORY_BEATS) {
      expect(withState(b, 'live').length === b.objects.length).toBe(b.gcPhase === undefined);
    }
  });

  it('turns the variables of showPanel from a frame into a scope when it returns', () => {
    const running = beat('panel-in-page');
    const returned = beat('scope-stays');
    const frame = running.frames.find((f) => f.id === 'showPanel')!;
    expect(incoming(running, 'showPanel').map((r) => r.fromOwner)).toEqual(['fit', 'grow']);
    expect(returned.frames.map((f) => f.id)).toEqual(['global']);
    expect(returned.objects.find((o) => o.id === 'scope')!.slots).toEqual(frame.slots);
    expect(sorted(incoming(returned, 'scope').map((r) => r.fromOwner))).toEqual(['fit', 'grow']);
  });
});

describe('what the story claims', () => {
  it('1. the removed panel is reachable, though neither the page nor a frame refers to it', () => {
    const b = beat('still-reached');
    const holders = GROUP.flatMap((id) => incoming(b, id));
    expect(holders.some((ref) => ref.fromKind === 'frame')).toBe(false);
    expect(incoming(b, 'panel').map((ref) => ref.fromOwner)).not.toContain('body');
    expect(getReachable(b)).toContain('panel');
  });

  it('2. the listener on the window is the only cause', () => {
    const cut = without(beat('still-reached'), WINDOW_LIST);
    expect(sorted(getReachable(cut))).toEqual(PAGE);
  });

  it('3. removing the listener takes away one reference and nothing else', () => {
    const running = beat('listener-runs');
    const removed = beat('listener-removed');
    expect(refIds(running).filter((id) => !refIds(removed).includes(id))).toEqual([WINDOW_LIST]);
    expect(refIds(removed).filter((id) => !refIds(running).includes(id))).toEqual([]);
    expect(removed.frames).toEqual(running.frames);
    expect(withState(removed, 'live')).toEqual(withState(running, 'live'));
  });

  it('4. the scope is in use until fit returns', () => {
    const running = beat('listener-removed');
    const fromFrames = incoming(running, 'scope').filter((ref) => ref.fromKind === 'frame');
    expect(fromFrames.map((ref) => ref.fromOwner)).toEqual(['fitCall']);
    expect(getReachable(running)).toContain('scope');
    expect(getReachable(beat('no-path-left'))).not.toContain('scope');
  });

  it('5. the listener on the panel is never removed, and is freed with it', () => {
    const swept = beat('all-freed');
    for (const b of STORY_BEATS) {
      const held = b !== STORY_BEATS[0] && b !== swept;
      expect(refIds(b).includes(PANEL_LIST), b.id).toBe(held);
    }
    // Its slot still says so on the last beat: a collected object's slots are not references.
    const slots = swept.objects.find((o) => o.id === 'panel')!.slots;
    expect(slots).toContainEqual({ name: '[[listeners]]', refId: 'grow' });

    const after = beat('no-path-left');
    for (const id of GROUP) {
      expect(incoming(after, id).length, id).toBeGreaterThan(0);
      expect(getReachable(after), id).not.toContain(id);
    }
    expect(sorted(withState(swept, 'collected'))).toEqual(GROUP);
  });

  it('6. marks equal reachability, and the sweep frees exactly what has no mark', () => {
    for (const id of ['still-reached', 'not-reached']) {
      const b = beat(id);
      expect(sorted(withState(b, 'marked'))).toEqual(sorted(getReachable(b)));
      expect(withState(b, 'marked').length + withState(b, 'unmarked').length).toBe(
        b.objects.length
      );
    }
    expect(withState(beat('still-reached'), 'unmarked')).toEqual([]);
    expect(withState(beat('all-freed'), 'collected')).toEqual(
      withState(beat('not-reached'), 'unmarked')
    );
    expect(withState(beat('all-freed'), 'marked')).toEqual(
      withState(beat('not-reached'), 'marked')
    );
  });
});

describe('running the story code in a document', () => {
  const childrenBefore = [...document.body.childNodes];
  const added: EventListener[] = [];

  afterEach(() => {
    vi.restoreAllMocks();
    for (const listener of added.splice(0)) window.removeEventListener('resize', listener);
    document.body.replaceChildren(...childrenBefore);
  });

  it('adds fit once, removes the same function once, and leaves the panel detached', () => {
    const add = vi.spyOn(window, 'addEventListener');
    const remove = vi.spyOn(window, 'removeEventListener');
    const append = vi.spyOn(document.body, 'append');

    new Function(STORY_CODE)();

    const resizeCalls = (spy: { mock: { calls: unknown[][] } }) =>
      spy.mock.calls.filter(([type]) => type === 'resize').map(([, listener]) => listener);
    added.push(...(resizeCalls(add) as EventListener[]));
    expect(added).toHaveLength(1);
    expect(added[0]).toHaveProperty('name', 'fit');
    expect(resizeCalls(remove)).toEqual(added);
    expect(resizeCalls(remove)[0]).toBe(added[0]);

    expect(append).toHaveBeenCalledTimes(1);
    const panel = append.mock.calls[0][0] as HTMLElement;
    expect(panel.tagName).toBe('DIV');
    expect(panel.isConnected).toBe(false);
    expect([...document.body.childNodes]).toEqual(childrenBefore);
  });
});

describe('the program the Playground link opens', () => {
  /** Whether the panel, `fit` and the scope are reachable: one answer, or the test fails. */
  const groupReachable = (snapshot: Snapshot): boolean => {
    const group = snapshot.objects.filter(
      (o) =>
        o.kind === 'function' ||
        o.kind === 'scope' ||
        o.slots.some((s) => s.name === 'name' && s.value?.includes('panel'))
    );
    expect(group.map((o) => o.kind).sort()).toEqual(['function', 'object', 'scope']);
    const reachable = getReachable(snapshot);
    const answers = new Set(group.map((o) => reachable.has(o.id)));
    expect(answers.size).toBe(1);
    return answers.has(true);
  };
  const lines = PLAYGROUND_CODE.split('\n');
  const dropLine = lines.findIndex((line) => line.startsWith('panel = null')) + 1;

  it('has, at the step each beat links to, the same calls running and the same path to the panel', () => {
    const { steps } = traceSync(PLAYGROUND_CODE);
    // The body, `grow` and the page are not in this program: these two beats link to no step
    const noCounterpart = ['listen-on-panel', 'panel-in-page'];
    let from = 1;
    for (const b of STORY_BEATS) {
      if (noCounterpart.includes(b.id)) {
        expect(b.playgroundStep, `beat ${b.id}`).toBeUndefined();
        continue;
      }
      expect(b.playgroundStep, `beat ${b.id}`).toBeGreaterThanOrEqual(from);
      from = b.playgroundStep!;
      const { snapshot } = steps[from - 1];
      const list = snapshot.objects.find((o) => o.label === 'Set')!;
      const holds = list.slots.some((slot) => slot.refId !== undefined);
      expect(
        { frames: snapshot.frames.map((f) => f.name), windowHoldsFit: holds },
        `beat ${b.id}`
      ).toEqual({
        frames: b.frames.map((f) => f.name),
        windowHoldsFit: refIds(b).some((id) => id.startsWith(WINDOW_LIST)),
      });
      // Once showPanel has returned, the panel lives as long as something leads to it
      if (b.frames.some((f) => f.name === 'showPanel()')) continue;
      expect(groupReachable(snapshot), `beat ${b.id}`).toBe(getReachable(b).has('panel'));
    }
  });

  it('prints that no listener is left', () => {
    const print = vi.fn();
    new Function('console', PLAYGROUND_CODE)({ log: print });
    expect(print.mock.calls).toEqual([[0]]);
  });

  it('keeps the panel through the Set alone, then loses it', () => {
    const { steps, outcome, error } = traceSync(PLAYGROUND_CODE);
    expect(error).toBeUndefined();
    expect(outcome).toBe('completed');

    const dropped = steps.find((s) => s.line === dropLine && s.kind === 'statement')!.snapshot;
    expect(groupReachable(dropped)).toBe(true);
    const set = dropped.objects.find((o) => o.label === 'Set')!;
    // Without what the Set holds, nothing leads to the group.
    const emptied: Snapshot = {
      ...dropped,
      objects: dropped.objects.map((o) => (o === set ? { ...o, slots: [] } : o)),
    };
    expect(groupReachable(emptied)).toBe(false);

    expect(groupReachable(steps[steps.length - 1].snapshot)).toBe(false);
  });

  it('keeps the panel to the end when line 6, the one that deletes the listener, is gone', () => {
    expect(lines[5]).toContain('listeners.delete(fit)');
    const leaking = lines.filter((_, index) => index !== 5).join('\n');
    const { steps, outcome } = traceSync(leaking);
    expect(outcome).toBe('completed');
    const after = steps.slice(steps.findIndex((s) => s.line === dropLine - 1));
    expect(after.length).toBeGreaterThan(1);
    for (const step of after) expect(groupReachable(step.snapshot)).toBe(true);
  });
});
