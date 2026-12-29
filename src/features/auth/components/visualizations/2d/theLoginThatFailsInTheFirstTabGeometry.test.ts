import { describe, expect, it } from 'vitest';
import { SCENARIO_PATHS } from '../../../utils/theLoginThatFailsInTheFirstTabScenario';
import {
  MARGIN,
  boxOf,
  lineAt,
  linesOf,
  outlines,
  textWidth,
  viewOf,
  type Box,
  type BoxId,
  type Orientation,
} from './theLoginThatFailsInTheFirstTabGeometry';

const BEATS = SCENARIO_PATHS.flatMap((p) => p.beats);
const BOXES: BoxId[] = ['tab1', 'tab2', 'storage', 'app', 'request', 'auth', 'api', 'sam'];
const texts = (o: Orientation, beatId: string, id: BoxId) =>
  linesOf(
    o,
    BEATS.find((b) => b.id === beatId)!,
    id
  ).map((l) => l.text);

const overlaps = (a: Box, b: Box) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe.each<Orientation>(['landscape', 'portrait'])('%s', (o) => {
  it('has the size the spec computed the labels with, and boxes 8 units apart', () => {
    const { width, height } = viewOf(o);
    expect([width, height]).toEqual(o === 'landscape' ? [590, 372] : [410, 538]);
    const boxes = outlines(o).map((b) => b.box);
    boxes.forEach((box, i) => {
      expect(box.x).toBeGreaterThan(0);
      expect(box.y).toBeGreaterThan(0);
      expect(box.x + box.w).toBeLessThan(width);
      expect(box.y + box.h).toBeLessThan(height);
      const grown = { x: box.x - 7, y: box.y - 7, w: box.w + 14, h: box.h + 14 };
      for (const other of boxes.slice(i + 1)) expect(overlaps(grown, other)).toBe(false);
    });
    expect(outlines(o).flatMap((b) => b.holds)).toEqual(BOXES);
  });

  it('keeps every line inside its box, and no two on one place', () => {
    for (const beat of BEATS)
      for (const id of BOXES) {
        const box = boxOf(o, id);
        const drawn = linesOf(o, beat, id).map((line) => ({ line, ...lineAt(box, line) }));
        drawn.forEach(({ line, x, y }, i) => {
          const where = `${beat.id} ${id}: ${line.text}`;
          expect(x + textWidth(line.text), where).toBeLessThanOrEqual(box.x + box.w - MARGIN);
          expect(y + 4, where).toBeLessThanOrEqual(box.y + box.h);
          for (const other of drawn.slice(i + 1))
            if (other.y === y) expect(other.x, where).toBeGreaterThan(x + textWidth(line.text));
        });
      }
  });
});

it('says the same in both layouts', () => {
  for (const beat of BEATS)
    for (const id of BOXES)
      expect(texts('portrait', beat.id, id)).toEqual(texts('landscape', beat.id, id));
});

describe('lines', () => {
  it('shows the overwritten verifier on its beat only', () => {
    expect(texts('landscape', 'second-verifier', 'storage')).toEqual([
      'localStorage, both tabs',
      'verifier: 4FSH…',
      'was dBjf…, overwritten',
    ]);
    expect(texts('landscape', 'second-challenge', 'storage')).toHaveLength(2);
    expect(texts('landscape', 'own-verifiers', 'storage')).toEqual([
      'localStorage, both tabs',
      'B2Cx…: verifier 42yZ…',
      'Lpt8…: verifier Zjp3…',
    ]);
  });

  it('shows the request, and its answer once there is one', () => {
    expect(texts('landscape', 'server-was-right', 'request')).toEqual(['No request']);
    expect(texts('landscape', 'wrong-verifier', 'request')).toEqual([
      'Tab 1 → Authorization server',
      'sent by the page',
      'POST /token',
      'code=c6LX…  code_verifier=4FSH…',
      'answer: no answer yet',
    ]);
    expect(texts('landscape', 'no-match', 'request').at(-1)).toBe('answer: 400 invalid_grant');
    expect(texts('landscape', 'own-verifiers', 'request')).toEqual([
      'Tab 2 → Authorization server',
      'through the address bar',
      'GET /authorize',
      'code_challenge=NW2z…  code_challenge_method=S256',
      'state=Lpt8…',
      'answer: the sign-in page',
    ]);
    expect(texts('landscape', 'code-in-the-log', 'request').at(-1)).toBe(
      'address: /callback  code=4MxV…  state=Htn6…'
    );
  });

  it('shows the check only with an answered token request', () => {
    expect(texts('landscape', 'no-match', 'auth')).toEqual([
      'Authorization server receives',
      'code   challenge',
      'c6LX…  E9Me…  not used',
      'hash of 4FSH… is mreF…',
      'stored E9Me…: no match',
    ]);
    expect(texts('landscape', 'wrong-verifier', 'auth')).toHaveLength(3);
  });
});
