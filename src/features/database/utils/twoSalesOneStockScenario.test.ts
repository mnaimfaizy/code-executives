import { describe, expect, it } from 'vitest';
import {
  CONFLICT,
  SCENARIO,
  SCENARIO_PATHS,
  SELLS,
  WORKERS,
  allPickSets,
  expected,
  getPath,
  getTranscript,
  holdsText,
  isStale,
  replay,
  replies,
  replyText,
  routeFor,
  type LogEvent,
  type ScenarioBeat,
} from './twoSalesOneStockScenario';

/*
 * The four parts of the recorded run that this scenario uses (PostgreSQL 18.1, 2026-12-28), as
 * they are in the log. Two changes: the error is in the form that psql prints by default, and the
 * lines that only the test script wrote ("others see", "STORED") are left out.
 */
const LOG_DEFAULT = `
worker1: BEGIN  -> BEGIN
worker1: SELECT qty FROM stock WHERE item = 'lamp'  -> 10
worker2: BEGIN  -> BEGIN
worker2: SELECT qty FROM stock WHERE item = 'lamp'  -> 10
worker1: UPDATE stock SET qty = 7 WHERE item = 'lamp'  -> UPDATE 1
worker2: UPDATE stock SET qty = 8 WHERE item = 'lamp'  -> WAITS (Lock)
worker1: COMMIT  -> COMMIT
worker2: ... continues  -> UPDATE 1
worker2: COMMIT  -> COMMIT
`;
const LOG_WHOLE_SALE = `
worker1: BEGIN ISOLATION LEVEL REPEATABLE READ  -> BEGIN
worker1: SELECT qty FROM stock WHERE item = 'lamp'  -> 10
worker2: BEGIN ISOLATION LEVEL REPEATABLE READ  -> BEGIN
worker2: SELECT qty FROM stock WHERE item = 'lamp'  -> 10
worker1: UPDATE stock SET qty = 7 WHERE item = 'lamp'  -> UPDATE 1
worker2: UPDATE stock SET qty = 8 WHERE item = 'lamp'  -> WAITS (Lock)
worker1: COMMIT  -> COMMIT
worker2: ... continues  -> ERROR:  could not serialize access due to concurrent update
worker2: ROLLBACK  -> ROLLBACK
worker2: BEGIN ISOLATION LEVEL REPEATABLE READ  -> BEGIN
worker2: SELECT qty FROM stock WHERE item = 'lamp'  -> 7
worker2: UPDATE stock SET qty = 5 WHERE item = 'lamp'  -> UPDATE 1
worker2: COMMIT  -> COMMIT
`;
const LOG_LAST_STATEMENT = `
worker1: BEGIN ISOLATION LEVEL REPEATABLE READ  -> BEGIN
worker1: SELECT qty FROM stock WHERE item = 'lamp'  -> 10
worker2: BEGIN ISOLATION LEVEL REPEATABLE READ  -> BEGIN
worker2: SELECT qty FROM stock WHERE item = 'lamp'  -> 10
worker1: UPDATE stock SET qty = 7 WHERE item = 'lamp'  -> UPDATE 1
worker2: UPDATE stock SET qty = 8 WHERE item = 'lamp'  -> WAITS (Lock)
worker1: COMMIT  -> COMMIT
worker2: ... continues  -> ERROR:  could not serialize access due to concurrent update
worker2: ROLLBACK  -> ROLLBACK
worker2: BEGIN ISOLATION LEVEL REPEATABLE READ  -> BEGIN
worker2: UPDATE stock SET qty = 8 WHERE item = 'lamp'  -> UPDATE 1
worker2: COMMIT  -> COMMIT
`;
const LOG_FOR_UPDATE = `
worker1: BEGIN  -> BEGIN
worker1: SELECT qty FROM stock WHERE item = 'lamp' FOR UPDATE  -> 10
worker2: BEGIN  -> BEGIN
worker2: SELECT qty FROM stock WHERE item = 'lamp' FOR UPDATE  -> WAITS (Lock)
worker1: UPDATE stock SET qty = 7 WHERE item = 'lamp'  -> UPDATE 1
worker1: COMMIT  -> COMMIT
worker2: ... continues  -> 7
worker2: UPDATE stock SET qty = 5 WHERE item = 'lamp'  -> UPDATE 1
worker2: COMMIT  -> COMMIT
`;

const beats = SCENARIO_PATHS.flatMap((path) => path.beats);
const beatOf = (id: string) => beats.find((beat) => beat.id === id)!;
const words = (text: string) => text.split(/\s+/).length;
const last = <T>(items: T[]): T => items[items.length - 1];
const ROUTES = allPickSets().map((picks): [string, ScenarioBeat[]] => [
  picks.join(' > '),
  routeFor(picks),
]);

/** The events since the stock was last set back to 10, up to and including `route[index]`. */
const eventsUntil = (route: ScenarioBeat[], index: number): LogEvent[] => {
  const from = route.slice(0, index + 1).findLastIndex((beat) => beat.startsAgain);
  return route.slice(Math.max(0, from), index + 1).flatMap((beat) => beat.events);
};

const logLine = (event: LogEvent) => {
  const worker = event.worker.replace('w', 'worker');
  return 'lateReply' in event
    ? `${worker}: ... continues  -> ${event.lateReply}`
    : `${worker}: ${event.statement}  -> ${event.reply ?? 'WAITS (Lock)'}`;
};

describe('the shape of the scenario', () => {
  it('has five paths with 22 beats, and unique ids', () => {
    expect(SCENARIO_PATHS.map(({ id, beats: b }) => [id, b.length])).toEqual([
      ['main', 7],
      ['repeatable-read', 4],
      ['for-update', 5],
      ['whole-sale', 3],
      ['last-statement', 3],
    ]);
    expect(new Set(beats.map((beat) => beat.id)).size).toBe(22);
  });

  it('has two choices, each at the end of its path, and an outcome on every other end', () => {
    const choices = beats.filter((beat) => beat.choice);
    expect(choices.map((beat) => beat.id)).toEqual(['lost-update', 'rr-rollback']);
    for (const path of SCENARIO_PATHS) {
      for (const beat of path.beats.slice(0, -1)) {
        expect(beat.choice, beat.id).toBeUndefined();
        expect(beat.outcome, beat.id).toBeUndefined();
      }
      const end = last(path.beats);
      expect(Boolean(end.choice), path.id).toBe(!end.outcome);
      for (const option of end.choice?.options ?? []) {
        expect(getPath(option.path)?.from, option.id).toEqual({ beat: end.id, option: option.id });
      }
    }
    expect(ROUTES.map(([name]) => name)).toEqual([
      'repeatable-read > whole-sale',
      'repeatable-read > last-statement',
      'for-update',
    ]);
  });

  it('has short titles and captions, with backticks in pairs', () => {
    for (const { id, title, caption, outcome = '' } of beats) {
      expect(words(title), id).toBeLessThanOrEqual(8);
      expect(words(caption), id).toBeLessThanOrEqual(60);
      for (const text of [caption, outcome]) expect(text.split('`').length % 2, id).toBe(1);
      expect(title + caption + outcome, id).not.toContain("'");
    }
  });
});

it('calls an ending wrong when its stock is not what both sales leave, and only then', () => {
  for (const { id, outcome, outcomeWrong, stock } of beats)
    expect(Boolean(outcomeWrong), id).toBe(Boolean(outcome) && stock.committed !== expected());
  expect(beats.filter((beat) => beat.outcomeWrong).map((beat) => beat.id)).toEqual(['last-commit']);
});

describe.each(ROUTES)('the route %s', (_, route) => {
  it('goes forward in time, with actors of the cast and lines that exist', () => {
    const cast = SCENARIO.cast.map((member) => member.id);
    const lines = [
      ...WORKERS.flatMap((w) =>
        ['state', 'level', 'sells', 'holds', 'statement', 'reply'].map((line) => `${w}.${line}`)
      ),
      ...['committed', 'uncommitted', 'lock', 'expected'].map((line) => `db.${line}`),
    ];
    route.forEach((beat, i) => {
      if (i > 0) expect(beat.time >= route[i - 1].time, beat.id).toBe(true);
      expect(cast).toContain(beat.actor);
      for (const key of beat.focus) expect(lines, beat.id).toContain(key);
    });
  });

  it('has the states that replaying its statements gives', () => {
    route.forEach((beat, i) => {
      const events = eventsUntil(route, i);
      const { replies: answers, workers, stock } = replay(events);
      expect(workers, beat.id).toEqual(beat.workers);
      expect(stock, beat.id).toEqual(beat.stock);
      expect(answers, beat.id).toEqual(
        events.map((event) => ('lateReply' in event ? event.lateReply : event.reply))
      );
    });
  });

  it('locks, waits and calculates as the captions say', () => {
    for (const { id, stock, workers } of route) {
      if (stock.uncommitted) expect(stock.lockedBy, id).toBe(stock.uncommitted.by);
      for (const w of WORKERS) {
        const { state, read, result, statement, level } = workers[w];
        expect(state === 'none', id).toBe(level === undefined);
        if (state === 'waiting') expect(stock.lockedBy, id).toBe(w === 'w1' ? 'w2' : 'w1');
        if (result !== undefined) expect(result, id).toBe(read! - SELLS[w]);
        if (statement?.startsWith('UPDATE')) expect(statement, id).toContain(`qty = ${result} `);
      }
    }
  });
});

describe('the recorded run', () => {
  const linesOf = (log: string) => log.trim().split('\n');
  const ownEvents = (picks: string[]) => {
    const route = routeFor(picks);
    return eventsUntil(route, route.length - 1).map(logLine);
  };

  it('has every statement and every reply, in this order', () => {
    expect(ownEvents([])).toEqual(linesOf(LOG_DEFAULT));
    expect(ownEvents(['repeatable-read', 'whole-sale'])).toEqual(linesOf(LOG_WHOLE_SALE));
    expect(ownEvents(['repeatable-read', 'last-statement'])).toEqual(linesOf(LOG_LAST_STATEMENT));
    expect(ownEvents(['for-update'])).toEqual(linesOf(LOG_FOR_UPDATE));
  });

  it('shows the error on one beat only', () => {
    const withError = beats.filter((beat) => replies([beat]).includes(CONFLICT));
    expect(withError.map((beat) => beat.id)).toEqual(['rr-error']);
    expect(CONFLICT).toMatch(/^ERROR: {2}could not serialize access/);
  });

  it('ends with 8, 5, 8 and 5', () => {
    const end = (id: string) => last(getPath(id)!.beats).stock;
    expect(end('main')).toEqual({ committed: 8 });
    expect(end('whole-sale')).toEqual({ committed: 5 });
    expect(end('last-statement')).toEqual({ committed: 8 });
    expect(end('for-update')).toEqual({ committed: 5 });
    expect(expected()).toBe(5);
  });
});

describe('the aha beats', () => {
  it('lost-update: two transactions commit without an error, and one change is gone', () => {
    const route = routeFor([]);
    const beat = last(route);
    expect(beat.id).toBe('lost-update');
    expect(beat.stock.committed).toBe(8);
    expect(expected()).toBe(5);
    expect(replies(route).filter((reply) => reply === 'COMMIT')).toHaveLength(2);
    expect(replies(route)).not.toContain(CONFLICT);
  });

  it('rr-error: the stricter level refuses the 8, and does not correct it', () => {
    const { workers, stock } = beatOf('rr-error');
    expect(workers.w2).toMatchObject({ state: 'error', read: 10, result: 8 });
    expect(stock).toEqual({ committed: 7 });
  });

  it('fu-second-read: the read waited, and returns the row as it is now', () => {
    const asked = beatOf('fu-second-waits');
    expect(asked.stock.committed).toBe(10);
    expect(asked.workers.w2.read).toBeUndefined();
    expect(holdsText(asked, 'w2')).toBe('nothing yet');
    expect(replyText(asked, 'w2')).toBe('no reply yet');
    expect(beatOf('fu-second-read').workers.w2.read).toBe(7);
  });

  it('last-write: PostgreSQL accepts the statement that it refused before', () => {
    const beat = beatOf('last-write');
    const refused = beatOf('rr-error').workers.w2;
    expect(beat.workers.w2.statement).toBe(refused.statement);
    expect(beat.workers.w2.reply).toBe('UPDATE 1');
    expect(isStale(beat, 'w2')).toBe(true);
    expect(isStale(beatOf('whole-write'), 'w2')).toBe(false);
  });
});

describe('the transcript', () => {
  const route = routeFor(['repeatable-read', 'whole-sale']);
  const entriesOf = (id: string) => {
    const at = route.findIndex((beat) => beat.id === id);
    return getTranscript(route, at).filter((entry) => entry.beat === id);
  };

  it('has an entry for each event, and one for the stock that is set back', () => {
    expect(entriesOf('ten-lamps')).toEqual([
      { beat: 'ten-lamps', time: 'Mon 10:00:00', actor: 'db', action: 'Has 10 lamps in stock' },
    ]);
    const again = entriesOf('rr-both-read');
    expect(again).toHaveLength(5);
    expect(again[0]).toMatchObject({ actor: 'db', action: 'Stock set back to 10' });
    expect(again.slice(1).map((entry) => entry.actor)).toEqual(['w1', 'w1', 'w2', 'w2']);
  });

  it('gives a late reply its own entry, where it arrives', () => {
    expect(entriesOf('second-waits')).toEqual([
      expect.objectContaining({ actor: 'w2', output: 'no reply yet' }),
    ]);
    expect(entriesOf('update-goes-on')).toEqual([
      expect.objectContaining({ actor: 'w1', command: 'COMMIT', output: 'COMMIT' }),
      expect.objectContaining({
        actor: 'w2',
        action: 'Reply to the waiting UPDATE',
        output: 'UPDATE 1',
      }),
    ]);
  });
});
