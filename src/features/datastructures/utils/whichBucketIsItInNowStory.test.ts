import { describe, expect, it } from 'vitest';
import { traceSync } from '../../playground/tracer/trace';
import { getReachable, getReferences, slotKey, type Snapshot } from '../../../shared/snapshot';
import {
  EXCERPT_LINES,
  STORY_BEATS,
  STORY_CODE,
  afterFirstPlacement,
  bucketFor,
  calculationText,
  chainOf,
  digitsTable,
  excerptFor,
  hasTwoPlacements,
  hashOf,
  isOldArrayUnused,
  keysOf,
  lastBinaryDigits,
  lengthOf,
  linkOf,
  oldArrayOf,
  placeOf,
  tableOf,
  valueOf,
  type Key,
  type StoryBeat,
} from './whichBucketIsItInNowStory';

const LINES = STORY_CODE.split('\n');
const KEYS: Key[] = ['tea', 'rice', 'egg', 'cake'];
const index = (id: string) => STORY_BEATS.findIndex((beat) => beat.id === id);
const beatOf = (id: string) => STORY_BEATS[index(id)];
const words = (text: string) => text.split(/\s+/).length;

describe('the Which Bucket Is It in Now? beats', () => {
  it('are eleven, with unique ids, short titles and captions, and lines in the program', () => {
    expect(STORY_BEATS).toHaveLength(11);
    expect(new Set(STORY_BEATS.map((beat) => beat.id)).size).toBe(11);
    for (const beat of STORY_BEATS) {
      expect(words(beat.title), beat.id).toBeLessThanOrEqual(8);
      expect(words(beat.caption), beat.id).toBeLessThanOrEqual(60);
      expect(LINES[beat.line - 1]?.trim(), beat.id).toBeTruthy();
      // Backticks come in pairs, or the caption would show one
      expect(beat.caption.split('`').length % 2, beat.id).toBe(1);
      expect(beat.title).not.toContain('`');
    }
  });

  it('link and focus only on what the beat holds', () => {
    for (const beat of STORY_BEATS) {
      const ids = beat.objects.map((object) => object.id);
      expect(new Set(ids).size, beat.id).toBe(ids.length);
      for (const { from, to } of getReferences(beat))
        expect(ids, `${beat.id} ${from}`).toContain(to);
      const focusable = beat.objects.flatMap((object) => [
        object.id,
        ...object.slots.map((slot) => slotKey(object.id, slot.name)),
      ]);
      for (const key of beat.focus) expect(focusable, beat.id).toContain(key);
      for (const key of beat.calculated) expect(keysOf(beat), beat.id).toContain(key);
    }
  });

  it('show each line inside its excerpt, and name a call that is in the program', () => {
    expect(EXCERPT_LINES).toBe(14);
    const shown = new Set<number>();
    for (const beat of STORY_BEATS) {
      const { from, to } = excerptFor(beat);
      expect(beat.line).toBeGreaterThanOrEqual(from);
      expect(beat.line).toBeLessThanOrEqual(to);
      for (let line = from; line <= to; line++) shown.add(line);
      if (beat.call) expect(LINES.slice(62).join('\n')).toContain(beat.call);
    }
    // Only the calls and the blank lines between the parts are never shown
    const hidden = LINES.flatMap((text, i) => (text && !shown.has(i + 1) ? [i + 1] : []));
    expect(hidden).toEqual([63, 64, 65, 66, 67]);
  });

  it('use one apostrophe outside code, not a straight quote', () => {
    for (const { title, caption } of STORY_BEATS) {
      const prose = caption.split('`').filter((_, i) => i % 2 === 0);
      expect(title + prose.join('')).not.toContain("'");
    }
  });
});

/**
 * What the program can reach, under the story's names: the frames with the variables that the
 * beat has, and the arrays and entries. An array is named by its length, an entry by its key.
 */
function reachable(snapshot: Snapshot, beat: StoryBeat) {
  const reached = getReachable(snapshot);
  const objects = snapshot.objects.filter((object) => reached.has(object.id));
  const names = new Map(
    objects.map((object) => [
      object.id,
      object.kind === 'array'
        ? object.slots.length === 4
          ? 'first'
          : 'second'
        : object.slots.find((slot) => slot.name === 'key')!.value!.replaceAll("'", ''),
    ])
  );
  const slot = ({ name, value, refId }: Snapshot['frames'][number]['slots'][number]) => [
    name,
    refId ? `→ ${names.get(refId)}` : value,
  ];
  return {
    frames: snapshot.frames.map((frame, i) => {
      const own = beat.frames[i]?.slots.map((s) => s.name) ?? [];
      const slots = frame.slots.filter((s) => own.includes(s.name)).map(slot);
      return [frame.name.startsWith('place(') ? 'place' : frame.name, Object.fromEntries(slots)];
    }),
    objects: Object.fromEntries(
      objects.map((object) => [names.get(object.id), Object.fromEntries(object.slots.map(slot))])
    ),
  };
}

describe('the program and the beats', () => {
  const trace = traceSync(STORY_CODE);

  it('runs to its end in the site’s tracer', () => {
    expect(trace.outcome).toBe('completed');
    expect(trace.error).toBeUndefined();
  });

  it('holds every beat, in order, on the same line, with the same links, values and variables', () => {
    let from = 0;
    for (const beat of STORY_BEATS) {
      const wanted = reachable(beat, beat);
      const at = trace.steps.findIndex((step, i) => {
        if (i < from || step.line !== beat.line) return false;
        try {
          expect(reachable(step.snapshot, beat)).toEqual(wanted);
          return true;
        } catch {
          return false;
        }
      });
      expect(at, beat.id).toBeGreaterThanOrEqual(from);
      from = at + 1;
    }
  });

  it('also has the state between two placements, on the same line', () => {
    for (const beat of STORY_BEATS.filter((_, i) => hasTwoPlacements(i))) {
      const between = afterFirstPlacement(beat);
      const [first, second] = beat.calculated;
      const step = trace.steps.find(({ line, snapshot }) => {
        if (line !== beat.line) return false;
        const resize = snapshot.frames[snapshot.frames.length - 1];
        const nameOf = (variable: string) => {
          const id = resize.slots.find((slot) => slot.name === variable)?.refId;
          const object = snapshot.objects.find((o) => o.id === id);
          return object?.slots.find((slot) => slot.name === 'key')?.value;
        };
        return nameOf('entry') === `'${first}'` && nameOf('next') === `'${second}'`;
      });
      expect(step, beat.id).toBeDefined();
      const real = reachable(step!.snapshot, beat).objects;
      for (const object of between.objects.filter((o) => o.id !== second)) {
        const slots = object.slots.map((s) => [s.name, s.refId ? `→ ${s.refId}` : s.value]);
        expect(real[object.id], `${beat.id} ${object.id}`).toEqual(Object.fromEntries(slots));
      }
      expect(placeOf(between, first)).toEqual(placeOf(beat, first));
      expect(placeOf(between, second)).toBeUndefined();
    }
  });
});

describe('what the beats say about buckets', () => {
  it('puts every entry that `buckets` leads to in its own bucket', () => {
    for (const beat of STORY_BEATS)
      for (const key of keysOf(beat)) {
        const place = placeOf(beat, key)!;
        expect(place.bucket, `${beat.id} ${key}`).toBe(
          bucketFor(hashOf(beat, key), lengthOf(beat, place.array))
        );
      }
  });

  it('loses no entry, and has no chain of more than two', () => {
    for (const beat of STORY_BEATS) {
      const keys = keysOf(beat);
      if (index(beat.id) >= index('over-the-limit')) expect(keys).toEqual(KEYS);
      const places = keys.map((key) => JSON.stringify(placeOf(beat, key)));
      expect(new Set(places).size, beat.id).toBe(keys.length);
      for (const array of [tableOf(beat), oldArrayOf(beat)])
        if (array)
          for (let bucket = 0; bucket < lengthOf(beat, array); bucket++)
            expect(chainOf(beat, array, bucket).length).toBeLessThanOrEqual(2);
    }
  });

  it('writes the calculation as the spec has it', () => {
    expect(STORY_BEATS.map(calculationText)).toEqual([
      [],
      ["hashCode('tea')", '= 114704'],
      ['tea: 114704 & 3 = 0'],
      ['rice: 3500249 & 3 = 1'],
      ['egg: 100357 & 3 = 1'],
      ['cake: 3045944 & 3 = 0', 'size 4 > limit 3'],
      ['buckets.length: 4 → 8', '& 3 → & 7'],
      ['tea: 114704 & 7 = 0', 'cake: 3045944 & 7 = 0'],
      ['rice: 3500249 & 7 = 1', 'egg: 100357 & 7 = 5'],
      ['nothing links to', 'the old array'],
      ['egg: 100357 & 7 = 5', 'returns 1'],
    ]);
  });

  it('says in the captions what the calculation gives', () => {
    const number = /`(\d+) & (3|7)`(?: (?:gives|is) (\d)| leads to bucket (\d))/g;
    const found = STORY_BEATS.flatMap(({ caption }) => [...caption.matchAll(number)]);
    expect(found).toHaveLength(8);
    for (const [, hash, mask, a, b] of found)
      expect(Number(a ?? b)).toBe(bucketFor(Number(hash), Number(mask) + 1));
    const hashes = STORY_BEATS.flatMap(({ caption }) => caption.match(/\d{6,}/g) ?? []);
    const real = keysOf(beatOf('find-egg')).map((key) => `${hashOf(beatOf('find-egg'), key)}`);
    for (const hash of hashes) expect(real).toContain(hash);
  });

  it('shows the binary digits on one beat only', () => {
    expect(STORY_BEATS.filter(digitsTable).map((beat) => beat.id)).toEqual(['separate']);
    expect(digitsTable(beatOf('separate'))).toEqual({
      head: ['& 3', '& 7'],
      rows: [
        { key: 'rice', before: '01 = 1', after: '001 = 1' },
        { key: 'egg', before: '01 = 1', after: '101 = 5' },
      ],
    });
  });

  it('has two placements on beats 8 and 9 only', () => {
    const two = STORY_BEATS.filter((_, i) => hasTwoPlacements(i)).map((beat) => beat.id);
    expect(two).toEqual(['stay-together', 'separate']);
  });
});

describe('the aha beats', () => {
  it('collision: two different hash codes share a bucket, and nothing is overwritten', () => {
    const beat = beatOf('collision');
    expect(chainOf(beat, 'first', 1)).toEqual(['rice', 'egg']);
    expect(hashOf(beat, 'rice')).not.toBe(hashOf(beat, 'egg'));
    for (const key of ['rice', 'egg'] as const)
      expect(bucketFor(hashOf(beat, key), 4), key).toBe(1);
    expect(valueOf(beat, 'rice')).toBe('2');
  });

  it('separate: the third binary digit separates rice and egg, not tea and cake', () => {
    const [before, after] = [beatOf('over-the-limit'), beatOf('separate')];
    const bucket = (beat: StoryBeat, key: Key) => placeOf(beat, key)!.bucket;
    const digits = (key: Key, count: number) => lastBinaryDigits(hashOf(after, key), count);
    for (const [a, b] of [
      ['tea', 'cake'],
      ['rice', 'egg'],
    ] as const) {
      expect(bucket(before, a)).toBe(bucket(before, b));
      expect(digits(a, 2)).toBe(digits(b, 2));
    }
    expect(bucket(after, 'tea')).toBe(bucket(after, 'cake'));
    expect(digits('tea', 3)).toBe(digits('cake', 3));
    expect(bucket(after, 'rice')).not.toBe(bucket(after, 'egg'));
    expect(digits('rice', 3)).not.toBe(digits('egg', 3));
    // The old places still lead to the first entry each
    expect([0, 1].map((b) => linkOf(after, 'first', String(b)))).toEqual(['tea', 'rice']);
  });

  it('same-hash-codes: a resize changes no hash code, one bucket number, and leaves the old array', () => {
    const [before, after] = [beatOf('over-the-limit'), beatOf('same-hash-codes')];
    for (const key of KEYS) expect(hashOf(after, key)).toBe(hashOf(before, key));
    const moved = KEYS.filter(
      (key) => bucketFor(hashOf(after, key), 8) !== bucketFor(hashOf(before, key), 4)
    );
    expect(moved).toEqual(['egg']);
    const reached = getReachable(after);
    for (const id of ['second', ...KEYS]) expect(reached).toContain(id);
    expect(reached).not.toContain('first');
    expect(STORY_BEATS.filter(isOldArrayUnused)).toEqual([after]);
  });
});
