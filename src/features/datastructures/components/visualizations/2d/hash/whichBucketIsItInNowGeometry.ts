/**
 * Where the Which Bucket Is It in Now? drawing puts things, and its colours. Pure data: no React.
 *
 * The array of 4 is in the left half, the array of 8 in the right half, and a chain runs to the
 * right from its bucket. An entry stands where `placeOf` finds it.
 */
import { vizPalette } from '../../../../../../shared/viz/palette';
import {
  STORY_BEATS,
  afterFirstPlacement,
  calculationText,
  digitsTable,
  hashOf,
  isOldArrayUnused,
  keysOf,
  lengthOf,
  linkOf,
  oldArrayOf,
  placeOf,
  tableOf,
  valueOf,
  type ArrayId,
  type Key,
  type Place,
  type StoryBeat,
} from '../../../../utils/whichBucketIsItInNowStory';

export type Orientation = 'landscape' | 'portrait';

export interface Point {
  x: number;
  y: number;
}
export interface Box extends Point {
  w: number;
  h: number;
}

/** No text in the drawing is smaller, so `labelPx` for 12 units covers all of it. */
export const FONT = 12;
/** A character of the code font, in Menlo and DejaVu Sans Mono. */
export const MONO_CHAR = 0.6021 * FONT;

/** A place in an array and an entry box have one height, so an arrow is a horizontal line. */
const ROW_H = 36;
/** From one bucket to the next. */
const ROW = 42;
/** Top of bucket 0. */
const TOP = 24;
/** Baselines of an entry's two lines, from its top. */
export const ENTRY_LINES = { key: 15, hash: 30 } as const;
/** From one line of the calculation to the next. */
const LINE = 18;

interface Distances {
  view: { width: number; height: number };
  margin: number;
  half: number;
  gap: number;
  /** Room for a bucket's number, left of its place. */
  number: number;
  placeW: number;
  /** From a place to its first entry, and between two entries. */
  arrow: [number, number];
  entryW: number;
  /** Stands before the hash code where there is room for it. */
  hashLabel: string;
}

export const LAYOUTS: Record<Orientation, Distances> = {
  landscape: {
    view: { width: 590, height: 360 },
    margin: 6,
    half: 279,
    gap: 20,
    number: 14,
    placeW: 40,
    arrow: [16, 16],
    entryW: 92,
    hashLabel: 'hash ',
  },
  portrait: {
    view: { width: 410, height: 360 },
    margin: 4,
    half: 194,
    gap: 14,
    number: 10,
    placeW: 34,
    arrow: [14, 12],
    entryW: 61,
    hashLabel: '',
  },
};

/** A line of text in the code font, from its start. */
export interface TextLine extends Point {
  text: string;
}

export interface BucketPlace extends Box {
  /** Slot key: `first.1`. */
  id: string;
  number: TextLine;
  /** False for `null`. */
  filled: boolean;
  /** The key that an old place still leads to, after the entry has moved away. */
  oldLink?: TextLine;
}

export interface ArrayDrawing {
  id: ArrayId;
  /** The variable that holds the array, or words if none does. */
  name: TextLine;
  unused: boolean;
  places: BucketPlace[];
}

export interface EntryBox extends Box {
  key: Key;
  lines: [string, string];
}

export interface Arrow {
  /** The slot that holds the link: `first.1`, `rice.next`. */
  id: string;
  from: Point;
  to: Point;
}

export interface Drawing {
  view: { width: number; height: number };
  arrays: ArrayDrawing[];
  entries: EntryBox[];
  arrows: Arrow[];
  calculation: TextLine[];
  /** The binary digits, on the beat that needs them. */
  digits: TextLine[];
}

const indexOf = (beat: StoryBeat) => STORY_BEATS.findIndex((b) => b.id === beat.id);

/**
 * Everything the drawing holds on one beat. With `between`, it is the state after the first of
 * the beat's two placements: the second entry stands where it was, and nothing links to it.
 */
export function drawBeat(beat: StoryBeat, orientation: Orientation, between = false): Drawing {
  const at = LAYOUTS[orientation];
  const state = between ? afterFirstPlacement(beat) : beat;
  const table = tableOf(state);
  const old = oldArrayOf(state);
  const unused = isOldArrayUnused(state);

  const halfX = (array: ArrayId) => at.margin + (array === 'first' ? 0 : at.half + at.gap);
  const placeX = (array: ArrayId) => halfX(array) + at.number;
  const rowY = (bucket: number) => TOP + bucket * ROW;
  const chainX = (array: ArrayId, position: number) =>
    placeX(array) + at.placeW + at.arrow[0] + position * (at.entryW + at.arrow[1]);

  const places = new Map<Key, Place>();
  for (const key of keysOf(state)) {
    const place = placeOf(state, key) ?? placeOf(STORY_BEATS[indexOf(beat) - 1], key);
    if (place) places.set(key, place);
  }

  const arrows: Arrow[] = [];
  const arrays = [old, table].flatMap((id): ArrayDrawing[] => {
    if (!id) return [];
    const x = placeX(id);
    const drawn = Array.from({ length: lengthOf(state, id) }, (_, bucket): BucketPlace => {
      const y = rowY(bucket);
      const slot = `${id}.${bucket}`;
      const key = linkOf(state, id, String(bucket));
      const moved = key !== undefined && places.get(key)!.array !== id;
      if (key !== undefined && !moved)
        arrows.push({
          id: slot,
          from: { x: x + at.placeW / 2, y: y + ROW_H / 2 },
          to: { x: chainX(id, 0), y: y + ROW_H / 2 },
        });
      return {
        id: slot,
        x,
        y,
        w: at.placeW,
        h: ROW_H,
        number: { text: String(bucket), x: halfX(id), y: y + 22 },
        filled: key !== undefined,
        ...(moved ? { oldLink: { text: `→ ${key}`, x: x + at.placeW + 5, y: y + 22 } } : {}),
      };
    });
    const name = unused && id === old ? 'old array, not used' : id === table ? 'buckets' : 'old';
    return [{ id, name: { text: name, x, y: 14 }, unused: unused && id === old, places: drawn }];
  });

  const entries = [...places].map(([key, { array, bucket, position }]): EntryBox => {
    const box = { x: chainX(array, position), y: rowY(bucket), w: at.entryW, h: ROW_H };
    if (linkOf(state, key, 'next') !== undefined)
      arrows.push({
        id: `${key}.next`,
        from: { x: box.x + box.w, y: box.y + ROW_H / 2 },
        to: { x: chainX(array, position + 1), y: box.y + ROW_H / 2 },
      });
    return {
      ...box,
      key,
      lines: [`${key}: ${valueOf(state, key)}`, `${at.hashLabel}${hashOf(state, key)}`],
    };
  });

  const calculationY = rowY(4) + 20;
  const calculation = calculationText(beat).map((text, i): TextLine => ({
    text,
    x: at.margin,
    y: calculationY + i * LINE,
  }));
  const binary = digitsTable(beat);
  const digitsY = calculationY + calculation.length * LINE + 8;
  const columns = [0, 6, 14].map((characters) => at.margin + characters * MONO_CHAR);
  const digits: TextLine[] = binary
    ? [
        { text: 'last binary digits', x: at.margin, y: digitsY },
        ...binary.head.map((text, i) => ({ text, x: columns[i + 1], y: digitsY + LINE })),
        ...binary.rows.flatMap(({ key, before, after }, row) =>
          [key, before, after].map((text, i) => ({
            text,
            x: columns[i],
            y: digitsY + (row + 2) * LINE,
          }))
        ),
      ]
    : [];

  return { view: at.view, arrays, entries, arrows, calculation, digits };
}

const P = vizPalette.light;

/** Every text holds 4.5:1 on what it is written on, the unused array's included. */
export const COLORS = {
  surface: P.surface,
  ink: P.text.primary,
  inkSoft: P.text.secondary,
  arrow: P.reference.stroke,
  focus: P.focus,
  onFocus: P.text.onFocus,
  place: { fill: P.array.fill, stroke: P.array.stroke },
  entry: { fill: P.object.fill, stroke: P.object.stroke },
  unused: { fill: '#ffffff', stroke: '#94a3b8', ink: P.text.muted },
  variable: P.text.frameName,
} as const;
