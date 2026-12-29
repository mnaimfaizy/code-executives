import { describe, expect, it } from 'vitest';
import { STORY_BEATS, leavingNote } from '../../../utils/whichVersionIsWhereStory';
import {
  NOTE_Y,
  cardBox,
  copyLabel,
  copyPath,
  noteLines,
  placeBox,
  viewOf,
  type Orientation,
} from './whichVersionIsWhereGeometry';

const PLACES = ['file', 'staged', 'commit'] as const;
/** Advance of a 12-unit code character, a little over Menlo's 0.602. */
const CHAR = 7.3;

describe.each<Orientation>(['landscape', 'portrait'])('%s', (o) => {
  const view = viewOf(o);
  const boxes = PLACES.map((p) => placeBox(o, p));

  it('has the size the spec computed the labels with', () => {
    expect(view.width).toBe(o === 'landscape' ? 640 : 444);
    expect(view.height).toBeLessThanOrEqual(300);
  });

  it('puts the places side by side inside the view', () => {
    boxes.slice(1).forEach((b, i) => {
      expect(b.x).toBeGreaterThan(boxes[i].x + boxes[i].w);
      expect(b.y).toBe(boxes[i].y);
    });
    const last = boxes[2];
    expect(view.width - (last.x + last.w)).toBe(boxes[0].x);
  });

  it('has room for the content in a card, and for a note under it', () => {
    const card = cardBox(o, 'file');
    // 14 units, on a strip 6 units inside the card on each side.
    expect('timeout: 20'.length * CHAR * (14 / 12)).toBeLessThanOrEqual(card.w - 12);
    expect(NOTE_Y[0] - 10).toBeGreaterThan(card.y + card.h);
    expect(NOTE_Y[1] + 3).toBeLessThan(boxes[0].y + boxes[0].h);
    for (let i = 0; i < STORY_BEATS.length; i++) {
      const note = leavingNote(i);
      if (note)
        for (const line of noteLines(note.text))
          expect(line.length * CHAR).toBeLessThanOrEqual(boxes[0].w);
    }
  });

  it('keeps every arrow and its label in the lane below the places', () => {
    const bottom = boxes[0].y + boxes[0].h;
    for (const { action } of STORY_BEATS) {
      if (action?.kind !== 'copy') continue;
      const ys = [...copyPath(o, action.from, action.to).matchAll(/V ([\d.]+)/g)].map((m) => +m[1]);
      for (const y of ys) expect(y).toBeGreaterThan(bottom);

      const label = copyLabel(o, action.from, action.to);
      const half = (action.label.length * CHAR) / 2;
      expect(label.x - half).toBeGreaterThanOrEqual(0);
      expect(label.x + half).toBeLessThanOrEqual(view.width);
      expect(label.y - 11).toBeGreaterThan(Math.max(...ys));
      expect(label.y + 4).toBeLessThanOrEqual(view.height);
    }
  });
});

it('breaks the notes as the spec draws them', () => {
  expect(noteLines('version 1 is in the older commit')).toEqual([
    'version 1 is in',
    'the older commit',
  ]);
  expect(noteLines('version 4 is gone')).toEqual(['version 4', 'is gone']);
});
