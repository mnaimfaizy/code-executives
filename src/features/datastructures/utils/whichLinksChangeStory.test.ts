import { describe, expect, it } from 'vitest';
import { traceSync } from '../../playground/tracer/trace';
import type { Snapshot } from '../../../shared/snapshot';
import {
  EXCERPT_LINES,
  STORY_BEATS,
  STORY_CODE,
  changeText,
  changedLinks,
  columnOf,
  excerptFor,
  inOrder,
  inTree,
  isDetached,
  isInTree,
  levelOf,
  linksTo,
  rowsWait,
  successorOf,
  type Key,
  type StoryBeat,
  type TreeNode,
} from './whichLinksChangeStory';

const LINES = STORY_CODE.split('\n');
const index = (id: string) => STORY_BEATS.findIndex((beat) => beat.id === id);
const beatOf = (id: string) => STORY_BEATS[index(id)];
const words = (text: string) => text.split(/\s+/).length;
const node = (beat: StoryBeat, key: Key) => beat.nodes.find((n) => n.key === key);
/** A node without its place in the drawing: what the program itself knows. */
const slots = (beat: StoryBeat, keys: Key[]) =>
  Object.fromEntries(
    keys.map((key) => {
      const { left, right } = node(beat, key)!;
      return [key, { left, right }];
    })
  );

describe('the Which Links Change? beats', () => {
  it('are eleven, with unique ids, short titles and captions, and lines in the program', () => {
    expect(STORY_BEATS).toHaveLength(11);
    expect(new Set(STORY_BEATS.map((beat) => beat.id)).size).toBe(11);
    for (const beat of STORY_BEATS) {
      expect(words(beat.title), beat.id).toBeLessThanOrEqual(8);
      expect(words(beat.caption), beat.id).toBeLessThanOrEqual(60);
      expect(LINES[beat.line - 1]?.trim(), beat.id).toBeTruthy();
      // Backticks come in pairs, or the caption would show one
      expect((beat.title + beat.caption).split('`').length % 2, beat.id).toBe(1);
    }
  });

  it('link, point and focus only on what the beat holds', () => {
    for (const beat of STORY_BEATS) {
      const keys = beat.nodes.map((n) => n.key);
      expect(new Set(keys).size, beat.id).toBe(keys.length);
      expect(keys).toContain(beat.root);
      for (const { left, right } of beat.nodes)
        for (const to of [left, right]) if (to !== null) expect(keys, beat.id).toContain(to);
      for (const to of Object.values(beat.variables))
        if (to !== null) expect(keys, beat.id).toContain(to);
      const focusable = [
        'root',
        ...keys.flatMap((key) => [`${key}`, `${key}.left`, `${key}.right`]),
        ...Object.keys(beat.variables),
      ];
      for (const key of beat.focus) expect(focusable, beat.id).toContain(key);
    }
  });

  it('show each line inside its excerpt, and name a call that is in the program', () => {
    expect(EXCERPT_LINES).toBe(17);
    const shown = new Set<number>();
    for (const beat of STORY_BEATS) {
      const { from, to } = excerptFor(beat);
      expect(beat.line).toBeGreaterThanOrEqual(from);
      expect(beat.line).toBeLessThanOrEqual(to);
      for (let line = from; line <= to; line++) shown.add(line);
      if (beat.call) expect(LINES).toContain(`${beat.call};`);
    }
    // Only `let root = null;` and the blank lines between the functions are never shown
    const hidden = LINES.filter((text, i) => text && !shown.has(i + 1));
    expect(hidden).toEqual(['let root = null;']);
  });

  it('use one apostrophe, not a straight quote', () => {
    for (const { title, caption } of STORY_BEATS) expect(title + caption).not.toContain("'");
  });
});

/** The program's variables and tree on one step of a trace, as a beat holds them. */
function fromTrace(snapshot: Snapshot, names: string[]) {
  const objects = new Map(snapshot.objects.map((object) => [object.id, object]));
  const keyOf = (refId: string | undefined): Key | null =>
    refId === undefined
      ? null
      : (Number(objects.get(refId)!.slots.find((s) => s.name === 'key')!.value) as Key);
  const top = snapshot.frames[snapshot.frames.length - 1];
  const slotIn = (owner: { slots: Snapshot['frames'][number]['slots'] }, name: string) =>
    owner.slots.find((slot) => slot.name === name);
  const rootSlot = snapshot.frames.flatMap((f) => f.slots).find((slot) => slot.name === 'root');
  return {
    root: keyOf(rootSlot?.refId),
    variables: Object.fromEntries(names.map((name) => [name, keyOf(slotIn(top, name)?.refId)])),
    nodes: Object.fromEntries(
      snapshot.objects
        .filter((object) => slotIn(object, 'key'))
        .map((object) => [
          keyOf(object.id)!,
          {
            left: keyOf(slotIn(object, 'left')?.refId),
            right: keyOf(slotIn(object, 'right')?.refId),
          },
        ])
    ),
  };
}

/**
 * A trace has no step for the check that ends a loop. The state after it is the one after the
 * last line of the loop's body.
 */
const LOOP_ENDS: Record<number, number> = { 5: 7, 33: 35 };

describe('the program and the beats', () => {
  const trace = traceSync(STORY_CODE);

  it('runs to its end in the site’s tracer', () => {
    expect(trace.outcome).toBe('completed');
    expect(trace.error).toBeUndefined();
  });

  it('holds every beat, in order, on the same line, with the same links and variables', () => {
    let from = 0;
    for (const beat of STORY_BEATS) {
      const names = Object.keys(beat.variables);
      const keys = beat.nodes.map((n) => n.key);
      const at = trace.steps.findIndex((step, i) => {
        if (i < from || step.line !== (LOOP_ENDS[beat.line] ?? beat.line)) return false;
        const real = fromTrace(step.snapshot, names);
        return (
          real.root === beat.root &&
          JSON.stringify(real.variables) === JSON.stringify(beat.variables) &&
          keys.every(
            (key) => JSON.stringify(real.nodes[key]) === JSON.stringify(slots(beat, [key])[key])
          )
        );
      });
      expect(at, beat.id).toBeGreaterThanOrEqual(from);
      from = at + 1;
    }
  });

  it('leaves the tree of beats 1, 3, 4, 5 and 11 after each call', () => {
    const calls = ['insert(55);', 'remove(10);', 'remove(20);', 'remove(40);'];
    const trees = [
      'starting-tree',
      'insert-one-link',
      'delete-no-children',
      'delete-one-child',
      'root-to-successor',
    ];
    const after = (count: number) => {
      const lines = LINES.filter((line) => !calls.slice(count).includes(line));
      const root = new Function(`${lines.join('\n')}\nreturn root;`)();
      const found: Record<string, Pick<TreeNode, 'left' | 'right'>> = {};
      type Live = { key: Key; left: Live | null; right: Live | null };
      const visit = (n: Live | null) => {
        if (!n) return;
        found[n.key] = { left: n.left?.key ?? null, right: n.right?.key ?? null };
        visit(n.left);
        visit(n.right);
      };
      visit(root);
      return found;
    };
    trees.forEach((id, count) => {
      const beat = beatOf(id);
      expect(after(count), id).toEqual(slots(beat, inTree(beat)));
    });
  });
});

describe('what the beats say about links', () => {
  it('changes one link on each beat that changes any', () => {
    const texts = STORY_BEATS.map((_, i) => changeText(i));
    expect(texts).toEqual([
      undefined,
      undefined,
      '50.right: null → 55',
      '20.left: 10 → null',
      '40.left: 20 → 30',
      undefined,
      undefined,
      '60.left: 50 → 55',
      '50.right: 55 → 60',
      '50.left: null → 30',
      'root: 40 → 50',
    ]);
    STORY_BEATS.forEach((_, i) => expect(changedLinks(i)).toHaveLength(texts[i] ? 1 : 0));
  });

  it('keeps the keys in order on every beat, without 50 while nothing links to it', () => {
    for (const beat of STORY_BEATS) {
      const keys = inOrder(beat);
      expect(keys, beat.id).toEqual([...keys].sort((a, b) => a - b));
      expect([...inTree(beat)].sort((a, b) => a - b)).toEqual(keys);
    }
    for (const id of ['successor-leaves', 'right-side-linked', 'left-side-linked']) {
      expect(inOrder(beatOf(id))).not.toContain(50);
      expect(isDetached(beatOf(id), 50)).toBe(true);
      expect(linksTo(beatOf(id), 50)).toEqual([]);
      expect(beatOf(id).variables.successor).toBe(50);
    }
    expect(inOrder(beatOf('root-to-successor'))).toEqual([30, 50, 55, 60, 70]);
  });

  it('puts each node in the row its links give, except while 40 is being deleted', () => {
    const waiting = STORY_BEATS.filter(rowsWait).map((beat) => beat.id);
    expect(waiting).toEqual(['successor-leaves', 'right-side-linked', 'left-side-linked']);
    const rows = (beat: StoryBeat) => beat.nodes.map(({ key, row }) => [key, row]);
    for (const id of waiting) expect(rows(beatOf(id))).toEqual(rows(beatOf('find-successor')));
    for (const beat of STORY_BEATS.filter((b) => !rowsWait(b)))
      for (const n of beat.nodes)
        if (n.row !== 'aside') expect(n.row, `${beat.id} ${n.key}`).toBe(levelOf(beat, n.key));
  });

  it('puts exactly the deleted node aside, once nothing in the tree links to it', () => {
    const aside = STORY_BEATS.flatMap((beat) =>
      beat.nodes.filter((n) => n.row === 'aside').map((n) => [beat.id, n.key])
    );
    expect(aside).toEqual([
      ['delete-no-children', 10],
      ['delete-one-child', 20],
      ['root-to-successor', 40],
    ]);
    for (const [id, key] of aside as [string, Key][]) {
      expect(beatOf(id).call).toBe(`remove(${key})`);
      expect(isInTree(beatOf(id), key)).toBe(false);
      expect(linksTo(beatOf(id), key)).toEqual([]);
    }
  });

  it('leaves room: at most four nodes in a row, at least two columns apart', () => {
    for (const beat of STORY_BEATS)
      for (const row of [0, 1, 2, 3]) {
        const columns = beat.nodes
          .filter((n) => n.row === row)
          .map((n) => columnOf(n.key))
          .sort((a, b) => a - b);
        expect(columns.length).toBeLessThanOrEqual(4);
        columns.slice(1).forEach((c, i) => expect(c - columns[i]).toBeGreaterThanOrEqual(2));
      }
  });
});

describe('the aha beats', () => {
  it('insert-one-link: only the slot where the search ended changes, and no node moves', () => {
    const at = index('insert-one-link');
    expect(changedLinks(at)).toEqual([{ id: '50.right', from: null, to: 55 }]);
    const before = STORY_BEATS[at - 1];
    for (const n of before.nodes) {
      const now = node(STORY_BEATS[at], n.key)!;
      expect(now).toEqual(n.key === 50 ? { ...n, right: 55 } : n);
    }
  });

  it('find-successor: 50, not the right child 60, is the next larger key', () => {
    const beat = beatOf('find-successor');
    expect(node(beat, 40)!.right).toBe(60);
    expect(successorOf(beat, 40)).toBe(50);
    expect(beat.variables.successor).toBe(50);
    const order = inOrder(beat);
    expect(order[order.indexOf(40) + 1]).toBe(50);
    expect(node(beat, 50)!.left).toBeNull();
  });

  it('root-to-successor: four links changed, and the rest of the tree stayed as it was', () => {
    const last = index('root-to-successor');
    const changed = [last - 3, last - 2, last - 1, last].flatMap(changedLinks).map((c) => c.id);
    expect(changed).toEqual(['60.left', '50.right', '50.left', 'root']);
    const [before, after] = [beatOf('find-successor'), STORY_BEATS[last]];
    expect(slots(after, [30, 55, 70])).toEqual(slots(before, [30, 55, 70]));
    expect(isInTree(after, 40)).toBe(false);
    expect(node(after, 40)).toMatchObject({ left: 30, right: 60 });
    // Where the caption says so: 30, 60 and 70 are in the same rows
    for (const key of [30, 60, 70] as Key[])
      expect(node(after, key)!.row).toBe(node(before, key)!.row);
  });
});
