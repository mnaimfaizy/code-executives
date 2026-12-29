import * as React from 'react';
import ts from 'typescript';
import { fireEvent, render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  KEY_CODE,
  STORY_BEATS,
  STORY_CODE,
  applyOperations,
  codeFor,
  fewestMoves,
  fiberNote,
  isTouched,
  likesFor,
  marksFor,
  matchOf,
  matches,
  momentsAt,
  movedRows,
  operationText,
  pageBeforeOf,
  pageOrder,
  partLabel,
  type Part,
  type StoryBeat,
} from './whichRowIsWhichStory';

const PARTS: Part[] = ['index', 'id'];
const beatOf = (id: string) => STORY_BEATS.find((beat) => beat.id === id)!;
const beatsOf = (part: Part) => STORY_BEATS.filter((beat) => beat.part === part);
const words = (text: string) => text.split(/\s+/).length;
const keysOf = (items: { key: string }[]) => items.map(({ key }) => key);

describe('the Which Row Is Which? beats', () => {
  it('are eleven, with unique ids, short titles and captions, and lines in the code', () => {
    expect(STORY_BEATS).toHaveLength(11);
    expect(new Set(STORY_BEATS.map((beat) => beat.id)).size).toBe(11);
    for (const beat of STORY_BEATS) {
      expect(words(beat.title), beat.id).toBeLessThanOrEqual(8);
      expect(words(beat.caption), beat.id).toBeLessThanOrEqual(60);
      expect(codeFor(beat).split('\n')[beat.line - 1]?.trim(), beat.id).toBeTruthy();
      // Backticks come in pairs, or the caption would show one
      expect((beat.title + beat.caption).split('`').length % 2, beat.id).toBe(1);
    }
  });

  it('focus only on what the beat holds', () => {
    for (const beat of STORY_BEATS) {
      const things = [...beat.elements, ...beat.fibers, ...beat.page];
      const focusable = things.flatMap((thing) => [
        thing.id,
        ...Object.keys(thing).map((field) => `${thing.id}.${field}`),
      ]);
      expect(new Set(things.map(({ id }) => id)).size, beat.id).toBe(things.length);
      for (const key of beat.focus) expect(focusable, beat.id).toContain(key);
      for (const { id } of things) expect(id.startsWith(`${beat.part}.`), id).toBe(true);
    }
    expect(isTouched(beatOf('one-like'), 'index.fiber.2')).toBe(true);
    expect(isTouched(beatOf('one-like'), 'index.fiber.0')).toBe(false);
  });
});

describe('the code', () => {
  it('has 20 lines in both parts, and only line 15 differs', () => {
    const [index, id] = PARTS.map((part) => codeFor(beatsOf(part)[0]).split('\n'));
    expect(index.join('\n')).toBe(STORY_CODE);
    expect(index).toHaveLength(20);
    expect(id).toHaveLength(20);
    expect(index.flatMap((line, i) => (line === id[i] ? [] : [i + 1]))).toEqual([15]);
    expect(index[14]).toContain(KEY_CODE.index);
    expect(id[14]).toContain(KEY_CODE.id);
    expect(PARTS.map((part) => partLabel(beatsOf(part)[0]))).toEqual([
      'Part 1: key={index}',
      'Part 2: key={row.id}',
    ]);
  });

  it('gives the keys: the index in part 1, the id in part 2', () => {
    for (const beat of STORY_BEATS)
      for (const { key, name, row } of beat.elements)
        expect(key, beat.id).toBe(beat.part === 'index' ? `${row}` : name.toLowerCase());
  });
});

describe('the aha beats', () => {
  it('like-on-b: the like stays with key 2, which now belongs to B', () => {
    const beat = beatOf('like-on-b');
    expect(likesFor(beat, 'C')).toBe(0);
    expect(likesFor(beat, 'B')).toBe(1);
    expect(beat.fibers).toEqual(beatOf('one-like').fibers);
  });

  it('own-fiber: C is first in the new list, and its fiber is third in the old one', () => {
    const beat = beatOf('own-fiber');
    expect(matchOf(beat, 'C')).toMatchObject({ key: 'c', likes: 1, row: 2 });
    expect(beat.elements.find(({ name }) => name === 'C')!.row).toBe(0);
  });

  it('c-never-moved: React moves the other two rows, and one move would do', () => {
    expect(movedRows(beatOf('c-never-moved'))).toEqual(['A', 'B']);
    expect(fewestMoves(['A', 'B', 'C'], ['C', 'A', 'B'])).toBe(1);
  });
});

describe('the rules of the model', () => {
  it('keep every fiber’s key, likes, `<li>` and row through a part', () => {
    for (const part of PARTS)
      for (const beat of beatsOf(part))
        expect(
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
          beat.fibers.map(({ mark, ...kept }) => kept),
          beat.id
        ).toEqual(beatsOf(part)[0].fibers);
  });

  it('leave the page alone until the commit', () => {
    for (const beat of STORY_BEATS)
      if (beat.phase !== 'committed') {
        expect(beat.page, beat.id).toEqual(pageBeforeOf(beat));
        expect(beat.operations, beat.id).toEqual([]);
      }
  });

  it('have operations that give the page after the commit', () => {
    const committed = STORY_BEATS.filter((beat) => beat.phase === 'committed');
    expect(committed.map(({ id }) => id)).toEqual(['three-texts', 'two-moves', 'c-never-moved']);
    for (const beat of committed) {
      expect(applyOperations(pageBeforeOf(beat), beat.operations), beat.id).toEqual(beat.page);
      expect(pageOrder(beat), beat.id).toEqual(['C', 'A', 'B']);
    }
    for (const beat of STORY_BEATS)
      for (const row of beat.page)
        expect(row.likes, row.id).toBe(beat.fibers.find(({ li }) => li === row.id)!.likes);
  });

  it('mark the rows that React’s rule moves', () => {
    const mark = beatOf('mark-moves');
    const after = Object.fromEntries(
      marksFor(keysOf(mark.fibers), keysOf(mark.elements)).map(({ key, mark: m }) => [key, m])
    );
    expect(after).toEqual({ c: 'stays', a: 'move', b: 'move' });
    for (const fiber of mark.fibers) expect(fiber.mark, fiber.id).toBe(after[fiber.key]);
    const marked = mark.elements.filter(({ key }) => after[key] === 'move').map(({ name }) => name);
    expect(movedRows(beatOf('two-moves'))).toEqual(marked);

    const first = beatOf('same-places');
    expect(marksFor(keysOf(first.fibers), keysOf(first.elements)).map((m) => m.mark)).toEqual([
      'stays',
      'stays',
      'stays',
    ]);
    for (const beat of STORY_BEATS)
      if (beat !== mark)
        for (const fiber of beat.fibers) expect(fiber.mark, beat.id).toBeUndefined();
  });

  it('move a row on the page only with an operation, and never two to one place', () => {
    STORY_BEATS.forEach((beat, i) => {
      const places = beat.page.map(({ place }) => place);
      expect(new Set(places).size, beat.id).toBe(places.length);
      for (const place of places) expect(place >= 0 && place <= 4, beat.id).toBe(true);
      const before = STORY_BEATS[i - 1];
      if (before?.part !== beat.part) return;
      const moved = beat.page.filter(
        ({ id, place }) => before.page.find((row) => row.id === id)!.place !== place
      );
      const mayMove = beat.operations.flatMap((o) => (o.kind === 'move' ? [o.li] : []));
      for (const { id } of moved) expect(mayMove, beat.id).toContain(id);
    });
    for (const beat of beatsOf('id'))
      expect(beat.page.find(({ name }) => name === 'C')!.place, beat.id).toBe(2);
  });

  it('find the fewest moves', () => {
    expect(fewestMoves(['A', 'B', 'C'], ['A', 'B', 'C'])).toBe(0);
    expect(fewestMoves(['A', 'B', 'C'], ['C', 'B', 'A'])).toBe(2);
    expect(fewestMoves(['A', 'B', 'C', 'D'], ['D', 'A', 'B', 'C'])).toBe(1);
    // React takes three for the same change
    expect(
      marksFor(['A', 'B', 'C', 'D'], ['D', 'A', 'B', 'C']).filter(({ mark }) => mark === 'move')
    ).toHaveLength(3);
  });

  it('match only once React has matched, and name what a fiber renders after that', () => {
    const pairs = (id: string) =>
      matches(beatOf(id)).map(({ element, fiber }) => `${element.name} ${fiber.key}`);
    expect(pairs('one-like')).toEqual([]);
    expect(pairs('new-order')).toEqual([]);
    expect(pairs('same-places')).toEqual(['C 0', 'A 1', 'B 2']);
    expect(pairs('own-fiber')).toEqual(['C c', 'A a', 'B b']);
    const notes = (id: string) => beatOf(id).fibers.map((fiber) => fiberNote(beatOf(id), fiber));
    expect(notes('same-places')).toEqual([undefined, undefined, undefined]);
    expect(notes('like-on-b')).toEqual(['renders C', 'renders A', 'renders B']);
    expect(notes('mark-moves')).toEqual(['move', 'move', 'stays']);
    expect(notes('two-moves')).toEqual(['renders A', 'renders B', 'renders C']);
  });

  it('say how many moments a step forward has', () => {
    expect(STORY_BEATS.map((_, i) => momentsAt(i))).toEqual([0, 0, 0, 0, 3, 1, 0, 0, 0, 2, 0]);
  });
});

describe('the code of each part, run with React', () => {
  /** The panel's own code, compiled. */
  const appOf = (beat: StoryBeat) => {
    const { outputText } = ts.transpileModule(codeFor(beat), {
      compilerOptions: { jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2022 },
    });
    return new Function('React', 'useState', `${outputText}\nreturn App;`)(
      React,
      React.useState
    ) as React.FC;
  };

  it.each([
    ['index', 'three-texts'],
    ['id', 'two-moves'],
  ] as const)('gives the likes, the order and the changes of part `%s`', (part, last) => {
    const beat = beatOf(last);
    const { container } = render(React.createElement(appOf(beat)));
    const list = container.querySelector('ul')!;
    const [first, ...others] = list.children;
    const nodes = [first, ...others];
    const read = () =>
      [...list.children].map((li) => ({
        id: `${part}.li.${nodes.indexOf(li) + 1}`,
        name: li.textContent!.split(' ')[0],
        likes: Number(li.querySelector('button')!.textContent),
      }));
    const onThePage = (rows: StoryBeat['page']) =>
      [...rows]
        .sort((a, b) => a.place - b.place)
        .map(({ id, name, likes }) => ({ id, name, likes }));

    fireEvent.click(nodes[2].querySelector('button')!);
    expect(read()).toEqual(onThePage(pageBeforeOf(beat)));

    // What React does to the page, in order
    const observer = new MutationObserver(() => undefined);
    observer.observe(list, {
      childList: true,
      subtree: true,
      characterData: true,
      characterDataOldValue: true,
    });
    const names = new Map(nodes.map((li) => [li, li.textContent![0]]));
    fireEvent.click(container.querySelector('button')!);
    const changes = observer.takeRecords().flatMap((record) => {
      if (record.type === 'characterData')
        return [`text ${record.oldValue} becomes ${record.target.textContent}`];
      const [added] = record.addedNodes;
      if (!added) return [];
      expect(record.nextSibling).toBeNull();
      return [`move <li> ${names.get(added as Element)} to the end`];
    });
    observer.disconnect();

    expect(read()).toEqual(onThePage(beat.page));
    expect(changes).toEqual(beat.operations.map((operation) => operationText(beat, operation)));
  });
});
