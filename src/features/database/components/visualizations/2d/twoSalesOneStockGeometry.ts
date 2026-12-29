/**
 * Where the Two Sales, One Stock drawing puts things, and its colours. Pure data: no React.
 *
 * Each worker has a region with the same twelve lines. The database stands between the two
 * workers, and on a phone above them. No box ever moves.
 */
import { vizPalette } from '../../../../../shared/viz/palette';
import {
  SELLS,
  STATE_WORD,
  WORKERS,
  expected,
  holdsText,
  replyText,
  type ScenarioBeat,
  type WorkerId,
} from '../../../utils/twoSalesOneStockScenario';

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
/** The committed stock: the number that the whole scenario is about. */
export const STOCK_FONT = 24;
/** A character of the code font, in Menlo and DejaVu Sans Mono, per unit of its size. */
export const MONO_CHAR = 0.6021;

/** From one line of a region to the next. */
const LINE = 16;
/** Between the three groups of a worker's lines. */
const GROUP_GAP = 6;
const PAD = 6;
/** Lines for a statement, and for a reply. */
export const TEXT_LINES = 3;

interface Layout {
  view: { width: number; height: number };
  workers: Record<WorkerId, Box>;
  db: Box;
  /** Characters on a line of a worker's region. */
  columns: number;
  /** Where the lines of the database stand: x from its left, and the baseline from its top. */
  dbLines: Record<'name' | 'table' | 'committed' | 'uncommitted' | 'lock' | 'expected', Point>;
}

export const LAYOUTS: Record<Orientation, Layout> = {
  landscape: {
    view: { width: 590, height: 228 },
    workers: { w1: { x: 6, y: 6, w: 190, h: 216 }, w2: { x: 394, y: 6, w: 190, h: 216 } },
    db: { x: 210, y: 6, w: 170, h: 216 },
    columns: 24,
    dbLines: {
      name: { x: PAD, y: 18 },
      table: { x: PAD, y: 34 },
      committed: { x: PAD, y: 78 },
      uncommitted: { x: PAD, y: 112 },
      lock: { x: PAD, y: 136 },
      expected: { x: PAD, y: 202 },
    },
  },
  portrait: {
    view: { width: 410, height: 348 },
    workers: { w1: { x: 4, y: 128, w: 198, h: 216 }, w2: { x: 208, y: 128, w: 198, h: 216 } },
    db: { x: 4, y: 4, w: 402, h: 110 },
    columns: 25,
    dbLines: {
      name: { x: PAD, y: 18 },
      table: { x: PAD, y: 34 },
      expected: { x: PAD, y: 98 },
      committed: { x: 204 + PAD, y: 48 },
      uncommitted: { x: 204 + PAD, y: 74 },
      lock: { x: 204 + PAD, y: 98 },
    },
  },
};

/** A line of text in the code font, from its start or, for a state, from its end. */
export interface TextLine extends Point {
  text: string;
  size: number;
  anchor: 'start' | 'end';
}

/** One fact of a region, on one or more lines, with the frame that marks it in focus. */
export interface Fact {
  /** `w2.holds`, `db.lock`: as in a beat's focus. */
  id: string;
  lines: TextLine[];
  frame: Box;
}

export interface Region extends Box {
  id: WorkerId | 'db';
  name: TextLine;
  facts: Fact[];
  /** Headings that are no facts of their own. */
  headings: TextLine[];
}

export interface Drawing {
  view: { width: number; height: number };
  regions: Region[];
  /** From a waiting worker to the line that says who holds the lock. */
  waits: { worker: WorkerId; from: Point; to: Point }[];
}

/** Where a statement may break: before the parts that a reader looks for. */
const STATEMENT_BREAKS = / (?=WHERE |FOR UPDATE$|REPEATABLE READ$)/;

export const statementLines = (statement: string): string[] => statement.split(STATEMENT_BREAKS);

/** Breaks a reply between words, never inside its spaces. */
export function replyLines(reply: string, columns: number): string[] {
  const lines: string[] = [];
  for (const word of reply.split(/ (?! )/)) {
    const line = lines[lines.length - 1];
    if (line !== undefined && line.length + 1 + word.length <= columns)
      lines[lines.length - 1] = `${line} ${word}`;
    else lines.push(word);
  }
  return lines;
}

const at = (
  text: string,
  x: number,
  y: number,
  anchor: TextLine['anchor'] = 'start',
  size = FONT
): TextLine => ({ text, x, y, anchor, size });

function workerRegion(beat: ScenarioBeat, id: WorkerId, layout: Layout): Region {
  const box = layout.workers[id];
  const { state, level, statement } = beat.workers[id];
  const x = box.x + PAD;
  /** Baseline of a line, 0 to 11, with the gaps before the statement and before the reply. */
  const y = (line: number) =>
    box.y + PAD + 12 + line * LINE + (line >= 4 ? GROUP_GAP : 0) + (line >= 8 ? GROUP_GAP : 0);
  const fact = (name: string, line: number, texts: string[]): Fact => ({
    id: `${id}.${name}`,
    lines: texts.map((text, i) => at(text, x, y(line + i))),
    frame: { x: box.x + 3, y: y(line) - 12, w: box.w - 6, h: Math.max(1, texts.length) * LINE },
  });
  const word = STATE_WORD[state];
  const reply = replyText(beat, id);
  const stateW = (word.length * MONO_CHAR + 0.4) * FONT;
  const right = box.x + box.w - PAD;
  return {
    ...box,
    id,
    name: at(id === 'w1' ? 'Worker 1' : 'Worker 2', x, y(0)),
    headings: [at('sent', x, y(4)), at('reply', x, y(8))],
    facts: [
      {
        id: `${id}.state`,
        lines: [at(word, right, y(0), 'end')],
        frame: { x: right - stateW, y: y(0) - 12, w: stateW + 3, h: LINE },
      },
      fact('level', 1, level ? [level] : []),
      fact('sells', 2, [`sells: ${SELLS[id]}`]),
      fact('holds', 3, [`holds: ${holdsText(beat, id)}`]),
      fact('statement', 5, statement ? statementLines(statement) : ['nothing yet']),
      fact('reply', 9, reply ? replyLines(reply, layout.columns) : []),
    ],
  };
}

function databaseRegion({ stock }: ScenarioBeat, layout: Layout): Region {
  const { db, dbLines } = layout;
  const line = (name: keyof Layout['dbLines'], text: string) =>
    at(text, db.x + dbLines[name].x, db.y + dbLines[name].y);
  // On a phone the facts stand in two columns
  const column = db.w > 300 ? db.w / 2 - 6 : db.w;
  const fact = (id: string, lines: TextLine[], up = 12, h = LINE): Fact => ({
    id: `db.${id}`,
    lines,
    frame: { x: lines[0].x - 3, y: lines[0].y - up, w: column - 6, h },
  });
  const committed = line('committed', 'committed:');
  const number = {
    ...at(`${stock.committed}`, committed.x + 11 * MONO_CHAR * FONT, committed.y, 'start'),
    size: STOCK_FONT,
  };
  return {
    ...db,
    id: 'db',
    name: line('name', 'PostgreSQL'),
    headings: [line('table', 'table stock, row lamp')],
    facts: [
      fact('committed', [committed, number], 21, 27),
      fact('uncommitted', [
        line('uncommitted', `not committed: ${stock.uncommitted ? stock.uncommitted.qty : '-'}`),
      ]),
      fact('lock', [
        line(
          'lock',
          stock.lockedBy ? `locked by worker ${stock.lockedBy.replace('w', '')}` : 'not locked'
        ),
      ]),
      fact('expected', [line('expected', `should end at: ${expected()}`)]),
    ],
  };
}

export function drawBeat(beat: ScenarioBeat, orientation: Orientation): Drawing {
  const layout = LAYOUTS[orientation];
  const db = databaseRegion(beat, layout);
  const lock = db.facts.find((fact) => fact.id === 'db.lock')!.frame;
  const waits = WORKERS.filter((id) => beat.workers[id].state === 'waiting').map((worker) => {
    const box = layout.workers[worker];
    if (orientation === 'portrait') {
      const x = box.x + box.w / 2;
      return { worker, from: { x, y: box.y }, to: { x, y: db.y + db.h } };
    }
    const y = lock.y + lock.h / 2;
    const left = worker === 'w1';
    return {
      worker,
      from: { x: left ? box.x + box.w : box.x, y },
      to: { x: left ? db.x : db.x + db.w, y },
    };
  });
  return {
    view: layout.view,
    regions: [workerRegion(beat, 'w1', layout), db, workerRegion(beat, 'w2', layout)],
    waits,
  };
}

const P = vizPalette.light;

/** Every text holds 4.5:1 on what it is written on. */
export const COLORS = {
  ink: P.text.primary,
  inkSoft: P.text.secondary,
  focus: P.focus,
  onFocus: P.text.onFocus,
  framed: '#fef3c7',
  worker: {
    fill: '#ffffff',
    heading: P.frame.fill,
    stroke: P.frame.stroke,
    name: P.text.frameName,
  },
  db: { fill: '#ffffff', heading: P.object.fill, stroke: P.object.stroke, name: '#065f46' },
  error: { heading: P.unreachable.fill, stroke: P.unreachable.stroke, ink: '#9f1239' },
} as const;
