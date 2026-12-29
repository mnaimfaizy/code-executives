import { describe, expect, it } from 'vitest';
import {
  COMMITS,
  REGION_IDS,
  STORY_BEATS,
  transferText,
  type CommitName,
} from '../../../utils/whyTheBadCommitComesBackStory';
import {
  ARROW,
  CROSS,
  cardBox,
  labelBox,
  messageLines,
  parentArrow,
  rowBox,
  transferLine,
  viewOf,
  type Box,
  type Orientation,
} from './whyTheBadCommitComesBackGeometry';

/** Advance of a 12-unit code character, a little over Menlo's. */
const CODE = 7.25;
/** A generous average for 12-unit sans-serif text. */
const SANS = 6.5;

const right = (b: Box) => b.x + b.w;
const bottom = (b: Box) => b.y + b.h;
const overlaps = (a: Box, b: Box) =>
  a.x < right(b) && b.x < right(a) && a.y < bottom(b) && b.y < bottom(a);

describe.each<Orientation>(['landscape', 'portrait'])('%s', (o) => {
  const view = viewOf(o);
  const rows = REGION_IDS.map((id) => rowBox(o, id));

  it('has the size the spec computed the labels with', () => {
    expect(view).toEqual(
      o === 'landscape' ? { width: 640, height: 340 } : { width: 410, height: 420 }
    );
    rows.forEach((row, i) => {
      expect(row.y).toBeGreaterThanOrEqual(0);
      expect(bottom(row)).toBeLessThanOrEqual(view.height);
      if (i > 0) expect(row.y - bottom(rows[i - 1])).toBe(24);
    });
  });

  it('keeps cards and labels apart, inside their row and below its heading', () => {
    for (const b of STORY_BEATS)
      REGION_IDS.forEach((id, i) => {
        const region = b.regions[id];
        const boxes = [
          ...region.commits.map((c) => cardBox(o, c.cell)),
          labelBox(o, region, 'main'),
          labelBox(o, region, 'originMain'),
        ].filter((x): x is Box => x !== null);
        expect(boxes).toHaveLength(region.commits.length + (id === 'server' ? 1 : 2));
        boxes.forEach((box, n) => {
          expect(box.x).toBeGreaterThan(rows[i].x);
          expect(right(box)).toBeLessThan(right(rows[i]));
          // The heading's tag ends 19 units below the row's top.
          expect(box.y).toBeGreaterThanOrEqual(rows[i].y + 19);
          expect(bottom(box)).toBeLessThan(bottom(rows[i]));
          for (const other of boxes.slice(n + 1))
            expect(overlaps(box, other), `${b.id} ${id}`).toBe(false);
        });
        // "in your reflog" below a faded card.
        for (const c of region.commits)
          if (c.state === 'reflog')
            expect(bottom(cardBox(o, c.cell)) + 18).toBeLessThanOrEqual(bottom(rows[i]));
      });
  });

  it('has room for every id and message on a card', () => {
    const { w, h } = cardBox(o, { col: 0, row: 0 });
    expect('4a871da bad'.length * CODE).toBeLessThanOrEqual(w);
    for (const name of Object.keys(COMMITS) as CommitName[]) {
      const lines = messageLines(o, name);
      expect(lines.join(' ')).toBe(COMMITS[name].message);
      for (const line of lines) expect(line.length * SANS, line).toBeLessThanOrEqual(w);
      expect(32 + (lines.length - 1) * 15 + 4).toBeLessThanOrEqual(h);
    }
  });

  it('points a parent arrow left, from card to card', () => {
    const a = parentArrow(o, { col: 2, row: 1 }, { col: 1, row: 1 });
    expect(a.x1).toBeLessThan(cardBox(o, { col: 2, row: 1 }).x);
    expect(a.x2).toBeGreaterThan(right(cardBox(o, { col: 1, row: 1 })));
    expect(a.x1).toBeGreaterThan(a.x2);
  });

  it('puts the transfer line between the two rows it connects', () => {
    STORY_BEATS.forEach((b, i) => {
      if (!b.transfer) return;
      const line = transferLine(o, b.transfer.clone);
      const above = b.transfer.clone === 'you' ? rows[0] : rows[1];
      expect(line.top).toBe(bottom(above));
      expect(line.textY - 10).toBeGreaterThan(line.top);
      expect(line.textY + 4).toBeLessThan(line.bottom);
      // The cross of a rejected push hides no part of the arrow, and stays in the picture.
      const head = (ARROW.width * ARROW.head) / 2;
      expect(line.crossX + CROSS + 1.5).toBeLessThan(line.arrowX - head);
      expect(line.crossX - CROSS).toBeGreaterThan(rows[0].x);
      expect(line.arrowX + head).toBeLessThan(line.textX);
      expect(line.textX + transferText(i)!.length * SANS).toBeLessThanOrEqual(view.width);
    });
  });
});
