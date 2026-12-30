import { describe, expect, it } from 'vitest';
import {
  STORY_BEATS,
  STORY_CODE,
  callsOfClick,
  isFocused,
  pageChanges,
  partLabel,
  remembered,
  returnedDiv,
  sameTipsElement,
  type MadeThing,
  type Part,
  type StoryBeat,
} from './whichPartsRenderAgainStory';

/**
 * The run of STORY_CODE, recorded on 30 December 2026 with React 19.3.0, babel-plugin-react-compiler
 * 1.0.0, @babel/core 7.29.21, Node 26.12.1 and jsdom, without Strict Mode. Development and
 * production gave the same results. The script and the totals are in part 7.4 of
 * docs/RESEARCH/React.js Deep Dive and Ecosystem.md.
 */
const CLICKS = 3;
interface Run {
  /** Calls in the first render and all clicks together. */
  totals: { Counter: number; Tips: number };
  firstRender: string[];
  /** The same on each click. */
  click: string[];
  /** What `Counter` returned again on a click, the same object as before. */
  kept: MadeThing['kind'][];
  /** The number on the page when React called the components on the first click. */
  pageDuringCalls: number;
  /** All that the first click changed on the page. The `<p>` stayed the same DOM node. */
  changes: { where: string; from: number; to: number }[];
}
const RECORDED: Record<Part, Run> = {
  plain: {
    totals: { Counter: 4, Tips: 4 },
    firstRender: ['Counter', 'Tips'],
    click: ['Counter', 'Tips'],
    kept: [],
    pageDuringCalls: 0,
    changes: [{ where: 'button', from: 0, to: 1 }],
  },
  compiled: {
    totals: { Counter: 4, Tips: 1 },
    firstRender: ['Counter', 'Tips'],
    click: ['Counter'],
    kept: ['tips'],
    pageDuringCalls: 0,
    changes: [{ where: 'button', from: 0, to: 1 }],
  },
};

const PARTS: Part[] = ['plain', 'compiled'];
const KINDS: MadeThing['kind'][] = ['function', 'button', 'div', 'tips'];
const beatOf = (id: string) => STORY_BEATS.find((beat) => beat.id === id)!;
const beatsOf = (part: Part) => STORY_BEATS.filter((beat) => beat.part === part);
const words = (text: string) => text.split(/\s+/).length;
const idsOf = (things: MadeThing[]) => things.map(({ id }) => id);
const madeBy = (beat: StoryBeat, call: number) => beat.things.filter((made) => made.call === call);
const sorted = (items: string[]) => [...items].sort();

/** The thing itself and all that it contains, directly or through another thing. */
const contents = (beat: StoryBeat, id: string): string[] => [
  id,
  ...beat.things.find((made) => made.id === id)!.uses.flatMap((used) => contents(beat, used)),
];

describe('the Which Parts Render Again? beats', () => {
  it('are eleven, with unique ids, short titles and captions, and lines in the code', () => {
    expect(STORY_BEATS).toHaveLength(11);
    expect(new Set(STORY_BEATS.map((beat) => beat.id)).size).toBe(11);
    expect(PARTS.map((part) => beatsOf(part).length)).toEqual([5, 6]);
    for (const beat of STORY_BEATS) {
      expect(words(beat.title), beat.id).toBeLessThanOrEqual(8);
      expect(words(beat.caption), beat.id).toBeLessThanOrEqual(60);
      expect(STORY_CODE.split('\n')[beat.line - 1]?.trim(), beat.id).toBeTruthy();
      // Backticks come in pairs, or the caption would show one
      for (const text of [beat.title, beat.caption])
        expect(text.split('`').length % 2, beat.id).toBe(1);
    }
  });

  it('focus on, link to and compare only what the beat holds', () => {
    for (const beat of STORY_BEATS) {
      const ids = idsOf(beat.things);
      const focusable = [...ids, 'counter', 'tips', 'tips.calls', 'page.count'];
      if (beat.check) focusable.push('check');
      expect(beat.focus.length, beat.id).toBeGreaterThan(0);
      for (const key of beat.focus) expect(focusable, beat.id).toContain(key);
      for (const used of beat.things.flatMap(({ uses }) => uses))
        expect(ids, beat.id).toContain(used);
      if (beat.check)
        for (const id of [beat.check.last, beat.check.now])
          expect(beat.things.find((made) => made.id === id)?.kind, beat.id).toBe('tips');
    }
    expect(isFocused(beatOf('one-number'), 'page.count')).toBe(true);
    expect(isFocused(beatOf('one-number'), 'tips.calls')).toBe(false);
  });

  it('keep every thing in the cell of its call and its kind, one thing per cell', () => {
    for (const beat of STORY_BEATS) {
      const cells = beat.things.map(({ cell }) => `${cell.col} ${cell.row}`);
      expect(new Set(cells).size, beat.id).toBe(cells.length);
      expect(new Set(idsOf(beat.things)).size, beat.id).toBe(beat.things.length);
      for (const { id, kind, call, cell } of beat.things) {
        expect(id).toBe(`${beat.part}.${kind}.${call}`);
        expect(cell, id).toEqual({ col: call - 1, row: KINDS.indexOf(kind) });
      }
    }
  });

  it('never lose a thing or go back within a part', () => {
    STORY_BEATS.forEach((beat, i) => {
      const before = STORY_BEATS[i - 1];
      if (before?.part !== beat.part) return;
      expect(idsOf(beat.things), beat.id).toEqual(expect.arrayContaining(idsOf(before.things)));
      expect(beat.counter.calls, beat.id).toBeGreaterThanOrEqual(before.counter.calls);
      expect(beat.tips.calls, beat.id).toBeGreaterThanOrEqual(before.tips.calls);
    });
  });
});

describe('the code', () => {
  it('has 14 lines of at most 50 characters, and a label for each part', () => {
    const lines = STORY_CODE.split('\n');
    expect(lines).toHaveLength(14);
    for (const line of lines) expect(line.length, line).toBeLessThanOrEqual(50);
    expect(PARTS.map((part) => partLabel(beatsOf(part)[0]))).toEqual([
      'Part 1: without the compiler',
      'Part 2: with the compiler',
    ]);
  });

  it('has the source that each line number is about', () => {
    const sources: [string, string[]][] = [
      ['function Tips()', ['tips-called-again']],
      ['function Counter()', ['first-render', 'start-again', 'parent-counts']],
      ['setCount(count + 1)', ['four-new-things', 'two-replaced']],
      ['{count}', ['one-number', 'same-page-change']],
      ['<Tips />', ['two-tips-elements', 'tips-kept', 'tips-not-called']],
    ];
    for (const [source, ids] of sources)
      for (const id of ids)
        expect(STORY_CODE.split('\n')[beatOf(id).line - 1], id).toContain(source);
    expect(sources.flatMap(([, ids]) => ids)).toHaveLength(STORY_BEATS.length);
  });
});

describe('the aha beats', () => {
  it('tips-called-again: React calls `Tips`, and only its element is another object', () => {
    const beat = beatOf('tips-called-again');
    expect(callsOfClick(beat)).toEqual(['Counter', 'Tips']);
    expect(sameTipsElement(beat)).toBe(false);
    // `Tips` itself has nothing to do with `count`: its element contains nothing, in both calls
    const elements = beat.things.filter(({ kind }) => kind === 'tips');
    expect(elements.map(({ uses }) => uses)).toEqual([[], []]);
  });

  it('one-number: React called `Tips` twice, and only the number in the button changes', () => {
    const beat = beatOf('one-number');
    expect(beat.tips.calls).toBe(2);
    expect(pageChanges(beatOf('tips-called-again'), beat)).toEqual([
      { where: 'button', from: 0, to: 1 },
    ]);
  });

  it('tips-not-called: the new div contains the old `<Tips />` element, so React skips it', () => {
    const beat = beatOf('tips-not-called');
    expect(sameTipsElement(beat)).toBe(true);
    expect(returnedDiv(beat)).toMatchObject({ call: 2 });
    expect(returnedDiv(beat)!.uses).toContain('compiled.tips.1');
    expect(callsOfClick(beat)).toEqual(['Counter']);
  });
});

describe('the recorded run', () => {
  it('has totals that agree with its first render and its clicks', () => {
    for (const { totals, firstRender, click } of Object.values(RECORDED))
      for (const name of ['Counter', 'Tips'] as const) {
        const times = (calls: string[]) => calls.filter((call) => call === name).length;
        expect(times(firstRender) + CLICKS * times(click), name).toBe(totals[name]);
      }
  });

  it.each(PARTS)('gives the calls, the kept things and the page of part `%s`', (part) => {
    const run = RECORDED[part];
    const [first, ...clicked] = beatsOf(part);
    const last = clicked.at(-1)!;
    const times = (calls: string[], name: string) => calls.filter((call) => call === name).length;

    expect(first.counter.calls).toBe(times(run.firstRender, 'Counter'));
    expect(first.tips.calls).toBe(times(run.firstRender, 'Tips'));
    expect(callsOfClick(first)).toEqual([]);
    expect(callsOfClick(last)).toEqual(run.click);
    expect(last.counter.calls - first.counter.calls).toBe(times(run.click, 'Counter'));
    expect(last.tips.calls - first.tips.calls).toBe(times(run.click, 'Tips'));

    // What the second call returned, and which of it the first call had made
    const returned = contents(last, returnedDiv(last)!.id);
    const things = last.things.filter(({ id }) => returned.includes(id));
    expect(sorted(things.map(({ kind }) => kind))).toEqual(sorted(KINDS));
    expect(things.filter(({ call }) => call === 1).map(({ kind }) => kind)).toEqual(run.kept);
    expect(sameTipsElement(last)).toBe(run.kept.includes('tips'));

    for (const beat of clicked)
      if (beat.phase !== 'page') expect(beat.page.count, beat.id).toBe(run.pageDuringCalls);
    expect(pageChanges(first, last)).toEqual(run.changes);
  });
});

describe('the rules of the model', () => {
  it('compare the `<Tips />` elements in the div elements of the two calls', () => {
    for (const beat of STORY_BEATS) {
      const checks = !['first', 'made'].includes(beat.phase);
      expect(beat.check !== undefined, beat.id).toBe(checks);
      if (!checks) {
        expect(sameTipsElement(beat), beat.id).toBeUndefined();
        continue;
      }
      const [last, now] = [1, 2].map((call) => {
        const div = madeBy(beat, call).find(({ kind }) => kind === 'div')!;
        return beat.things.find(({ id, kind }) => kind === 'tips' && div.uses.includes(id))!.id;
      });
      expect(beat.check, beat.id).toEqual({ last, now });
      // React calls `Tips` only after the check, and only if the element is another one
      if (beat.phase !== 'checked')
        expect(callsOfClick(beat).includes('Tips'), beat.id).toBe(!sameTipsElement(beat));
    }
    expect(callsOfClick(beatOf('two-tips-elements'))).toEqual(['Counter']);
  });

  it('have a returned div only once `Counter` has made it', () => {
    expect(STORY_BEATS.filter((beat) => !returnedDiv(beat)).map(({ id }) => id)).toEqual([
      'two-replaced',
    ]);
  });

  it('keep nothing in part 1: call 2 makes all four things again', () => {
    for (const beat of beatsOf('plain')) {
      expect(remembered(beat), beat.id).toEqual([]);
      for (const made of beat.things) expect(made.memory, made.id).toBeUndefined();
      if (beat.phase === 'first') continue;
      const second = madeBy(beat, 2);
      expect(second.map(({ kind }) => kind)).toEqual(KINDS);
      for (const { id } of second) expect(idsOf(beatsOf('plain')[0].things)).not.toContain(id);
    }
  });

  it('keep one thing in part 2: the `<Tips />` element', () => {
    const kept = remembered(beatOf('tips-kept'));
    expect(kept).toHaveLength(4);
    expect(sorted(kept.map(({ kind }) => kind))).toEqual(sorted(KINDS));
    expect(kept.filter(({ call }) => call === 1).map(({ kind }) => kind)).toEqual(['tips']);
    // On every beat, even in the middle of the call, `Counter` remembers one of each kind
    for (const beat of beatsOf('compiled')) {
      expect(sorted(remembered(beat).map(({ kind }) => kind)), beat.id).toEqual(sorted(KINDS));
      for (const made of beat.things) expect(made.memory, made.id).toBeDefined();
    }
  });

  it('replace what depends on `count`: the click function and all that contains it', () => {
    const dependsOnCount = (beat: StoryBeat) =>
      madeBy(beat, 1)
        .map(({ id }) => id)
        .filter((id) => contents(beat, id).includes('compiled.function.1'));
    const replaced = (beat: StoryBeat) =>
      idsOf(beat.things.filter(({ memory }) => memory === 'replaced'));

    const done = beatsOf('compiled').filter(
      (beat) => beat.counter.calls === 2 && returnedDiv(beat)
    );
    expect(done).toHaveLength(4);
    for (const beat of done) expect(replaced(beat), beat.id).toEqual(dependsOnCount(beat));
    // A thing is replaced exactly when the second call has made its successor
    for (const beat of beatsOf('compiled'))
      expect(replaced(beat), beat.id).toEqual(
        madeBy(beat, 2).map(({ kind }) => `compiled.${kind}.1`)
      );
  });

  it('change the page last, and in the same way in both parts', () => {
    for (const part of PARTS) {
      const beats = beatsOf(part);
      const at = beats.findIndex(({ page }) => page.count !== 0);
      expect(beats[at].id).toBe(part === 'plain' ? 'one-number' : 'same-page-change');
      beats.forEach((beat, i) => {
        expect(beat.page.count, beat.id).toBe(i < at ? 0 : beat.counter.count);
        expect(beat.phase === 'page', beat.id).toBe(i >= at);
        // The click sets `count` before `Counter` runs again
        expect(beat.counter.count, beat.id).toBe(beat.counter.calls - 1);
      });
    }
    const [plain, compiled] = PARTS.map((part) =>
      pageChanges(beatsOf(part)[0], beatsOf(part).at(-1)!)
    );
    expect(plain).toHaveLength(1);
    expect(compiled).toEqual(plain);
  });

  it('show no compiled code', () => {
    for (const beat of STORY_BEATS)
      for (const text of [beat.title, beat.caption, partLabel(beat)])
        expect(text, beat.id).not.toMatch(/_c\(|\$\[|\bslots?\b/i);
  });
});
