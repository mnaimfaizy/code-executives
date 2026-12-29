import { describe, expect, it } from 'vitest';
import {
  CONFLICT,
  SCENARIO_PATHS,
  type ScenarioBeat,
} from '../../../utils/twoSalesOneStockScenario';
import { apart, contrast, runsThrough, type Box } from '../../../../../test/drawing';
import { labelPx } from '../../../../../shared/components/viz/storyLayout';
import {
  COLORS,
  FONT,
  LAYOUTS,
  MONO_CHAR,
  TEXT_LINES,
  drawBeat,
  replyLines,
  statementLines,
  type Drawing,
  type Orientation,
  type TextLine,
} from './twoSalesOneStockGeometry';

const ORIENTATIONS: Orientation[] = ['landscape', 'portrait'];
const BEATS = SCENARIO_PATHS.flatMap((path) => path.beats);

const textBox = ({ text, x, y, anchor, size }: TextLine): Box => {
  const w = text.length * MONO_CHAR * size;
  return { x: anchor === 'end' ? x - w : x, y: y - 0.78 * size, w, h: size };
};
const inside = (inner: Box, outer: Box) =>
  inner.x >= outer.x &&
  inner.y >= outer.y &&
  inner.x + inner.w <= outer.x + outer.w &&
  inner.y + inner.h <= outer.y + outer.h;

const cases = ORIENTATIONS.flatMap((orientation) =>
  BEATS.map((beat): [Orientation, string, ScenarioBeat, Drawing] => [
    orientation,
    beat.id,
    beat,
    drawBeat(beat, orientation),
  ])
);

describe.each(cases)('the %s drawing of %s', (_, __, beat, drawing) => {
  it('keeps the regions apart and in the view', () => {
    const view = { x: 0, y: 0, w: drawing.view.width, h: drawing.view.height };
    for (const region of drawing.regions) expect(inside(region, view), region.id).toBe(true);
    drawing.regions.forEach((a, i) =>
      drawing.regions.slice(i + 1).forEach((b) => expect(apart(a, b)).toBe(true))
    );
  });

  it('writes every line inside its region, with nothing on top of it', () => {
    for (const region of drawing.regions) {
      const lines = [
        region.name,
        ...region.headings,
        ...region.facts.flatMap((fact) => fact.lines),
      ].map((line): [string, Box] => [line.text, textBox(line)]);
      for (const [text, box] of lines) expect(inside(box, region), text).toBe(true);
      lines.forEach(([a, boxA], i) =>
        lines
          .slice(i + 1)
          .forEach(([b, boxB]) => expect(apart(boxA, boxB), `${a}, ${b}`).toBe(true))
      );
    }
  });

  it('frames a fact around its own lines only', () => {
    for (const region of drawing.regions)
      for (const { id, lines, frame } of region.facts) {
        expect(inside(frame, region), id).toBe(true);
        for (const line of lines) expect(inside(textBox(line), frame), line.text).toBe(true);
        expect(lines.length, id).toBeLessThanOrEqual(TEXT_LINES);
        for (const other of region.facts)
          if (other.id !== id)
            for (const line of other.lines)
              expect(apart(textBox(line), frame), `${id}, ${line.text}`).toBe(true);
      }
  });

  it('has an arrow from each waiting worker to the database, through nothing', () => {
    const waiting = (['w1', 'w2'] as const).filter((w) => beat.workers[w].state === 'waiting');
    expect(drawing.waits.map((wait) => wait.worker)).toEqual(waiting);
    for (const { from, to } of drawing.waits)
      for (const region of drawing.regions) expect(runsThrough(from, to, region)).toBe(false);
  });

  it('has a line for everything in focus', () => {
    const ids = drawing.regions.flatMap((region) => region.facts.map((fact) => fact.id));
    for (const key of beat.focus) expect(ids).toContain(key);
  });
});

describe('the drawing as a whole', () => {
  it.each(ORIENTATIONS)('never moves a box (%s)', (orientation) => {
    const boxes = BEATS.map((beat) =>
      drawBeat(beat, orientation).regions.map(({ id, x, y, w, h }) => ({ id, x, y, w, h }))
    );
    for (const box of boxes) expect(box).toEqual(boxes[0]);
  });

  it('points at the line that says who holds the lock', () => {
    const beat = BEATS.find(({ id }) => id === 'second-waits')!;
    const { regions, waits } = drawBeat(beat, 'landscape');
    const lock = regions[1].facts.find((fact) => fact.id === 'db.lock')!;
    expect(lock.lines[0].text).toBe('locked by worker 1');
    expect(waits[0].to.y).toBeGreaterThan(lock.frame.y);
    expect(waits[0].to.y).toBeLessThan(lock.frame.y + lock.frame.h);
  });
});

describe('the lines of a statement and a reply', () => {
  it('break where a reader looks for the next part', () => {
    expect(statementLines("SELECT qty FROM stock WHERE item = 'lamp' FOR UPDATE")).toEqual([
      'SELECT qty FROM stock',
      "WHERE item = 'lamp'",
      'FOR UPDATE',
    ]);
    expect(statementLines('BEGIN ISOLATION LEVEL REPEATABLE READ')).toEqual([
      'BEGIN ISOLATION LEVEL',
      'REPEATABLE READ',
    ]);
  });

  it.each(ORIENTATIONS)('keep the text of the error as it is (%s)', (orientation) => {
    const lines = replyLines(CONFLICT, LAYOUTS[orientation].columns);
    expect(lines).toHaveLength(3);
    expect(lines.join(' ')).toBe(CONFLICT);
  });
});

describe('sizes on the page', () => {
  it.each([
    [360, 'portrait'],
    [375, 'portrait'],
    [390, 'portrait'],
    [1024, 'landscape'],
    [1280, 'landscape'],
  ] as const)('are 10px or more at %i px', (page, orientation) => {
    const { view } = LAYOUTS[orientation];
    expect(labelPx(page, { view, inset: 2 }, FONT)).toBeGreaterThanOrEqual(10);
  });

  it('are 10px at 640px, where the page takes 146px and has no sidebar', () => {
    const { view } = LAYOUTS.landscape;
    expect((FONT * (640 - 146 - 2)) / view.width).toBeGreaterThanOrEqual(10);
  });
});

describe('colours', () => {
  it('keep all text at 4.5:1', () => {
    const { ink, inkSoft, onFocus, framed, worker, db, error } = COLORS;
    for (const [text, fill] of [
      [ink, worker.fill],
      [inkSoft, worker.fill],
      [onFocus, framed],
      [worker.name, worker.heading],
      [db.name, db.heading],
      [error.ink, error.heading],
    ])
      expect(contrast(text, fill), `${text} on ${fill}`).toBeGreaterThanOrEqual(4.5);
  });

  it('keep outlines at 3:1', () => {
    for (const mark of [COLORS.worker.stroke, COLORS.db.stroke, COLORS.error.stroke, COLORS.focus])
      expect(contrast(mark, '#ffffff'), mark).toBeGreaterThanOrEqual(3);
  });
});
