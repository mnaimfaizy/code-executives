import { describe, expect, it } from 'vitest';
import { COMMITS, SCENARIO_PATHS } from '../../../utils/theFixThatDisappearedScenario';
import {
  cardBox,
  fileBox,
  lostTextY,
  parentPath,
  placeLabels,
  reflogLineBox,
  reflogText,
  regionBox,
  viewOf,
  type Box,
  type Orientation,
} from './theFixThatDisappearedGeometry';

const BEATS = SCENARIO_PATHS.flatMap((p) => p.beats);
/** Advance of a 12-unit code character, a little over Menlo's. */
const CODE = 7.25;
/** A generous average for 12-unit sans-serif text. */
const SANS = 6.5;
/** Measured in the spec with the macOS system font. */
const LONGEST_REFLOG_TEXT = 226.4;

const right = (b: Box) => b.x + b.w;
const bottom = (b: Box) => b.y + b.h;
const overlaps = (a: Box, b: Box) =>
  a.x < right(b) && b.x < right(a) && a.y < bottom(b) && b.y < bottom(a);
const inside = (a: Box, b: Box) =>
  a.x > b.x && right(a) < right(b) && a.y > b.y && bottom(a) < bottom(b);

describe.each<Orientation>(['landscape', 'portrait'])('%s', (o) => {
  const commits = regionBox(o, 'commits');
  const reflog = regionBox(o, 'reflog');

  it('has the size the spec computed the labels with', () => {
    expect(viewOf(o)).toEqual(
      o === 'landscape' ? { width: 660, height: 256 } : { width: 410, height: 396 }
    );
    expect(overlaps(commits, reflog)).toBe(false);
    for (const r of [commits, reflog])
      expect(inside(r, { x: 0, y: 0, w: viewOf(o).width, h: viewOf(o).height })).toBe(true);
  });

  it('keeps the file line, the cards and the labels apart and inside their region', () => {
    for (const beat of BEATS) {
      const labels = beat.commits.flatMap((name) => placeLabels(o, beat, name));
      const boxes = [fileBox(o), ...beat.commits.map((name) => cardBox(o, name)), ...labels];
      boxes.forEach((box, i) => {
        expect(inside(box, commits), beat.id).toBe(true);
        for (const other of boxes.slice(i + 1)) expect(overlaps(box, other), beat.id).toBe(false);
      });
      expect(lostTextY(cardBox(o, 'fix')) + 4).toBeLessThan(bottom(commits));
    }
  });

  it('keeps every label as wide as its card at most, with room for its text', () => {
    for (const beat of BEATS)
      for (const name of beat.commits) {
        const card = cardBox(o, name);
        for (const label of placeLabels(o, beat, name)) {
          expect(label.x).toBeGreaterThanOrEqual(card.x);
          expect(right(label)).toBeLessThanOrEqual(right(card));
          // `HEAD → fix-1.0`, the widest, needs 90.7 in bold: 6.48 for a character.
          expect(label.text.length * 6.48 + 6, label.text).toBeLessThanOrEqual(label.w);
        }
      }
  });

  it('has room for the messages and the words below a lost card', () => {
    const { w } = cardBox(o, 'fix');
    for (const { message } of Object.values(COMMITS))
      expect(message.length * SANS).toBeLessThanOrEqual(w);
    expect('no branch or tag'.length * SANS).toBeLessThanOrEqual(w);
  });

  it('fits six reflog lines, with their number, id and text', () => {
    const last = reflogLineBox(o, 5);
    const { id, text } = reflogText(o);
    expect(bottom(last)).toBeLessThanOrEqual(bottom(reflog));
    expect(reflogLineBox(o, 1).y).toBe(bottom(reflogLineBox(o, 0)));
    expect(Math.max(id.y, text.y)).toBeLessThan(last.h);
    expect(last.x + text.x + LONGEST_REFLOG_TEXT).toBeLessThan(right(reflog));
    if (id.y === text.y) expect(id.x + 'HEAD@{5} a51b077'.length * CODE).toBeLessThan(text.x);
  });

  it('points from a commit to its parent', () => {
    const release = cardBox(o, 'release');
    const y = release.y + release.h / 2;
    expect(parentPath(o, 'export', 'release')).toBe(
      `M ${cardBox(o, 'export').x - 1} ${y} H ${right(release) + 2}`
    );
    expect(parentPath(o, 'fix', 'release')).toMatch(
      new RegExp(`H ${release.x + release.w / 2} V ${bottom(release) + 2}$`)
    );
  });
});
