/**
 * Two Sales, One Stock: a scenario (a story with a cast, a timeline and two choice points),
 * rendered by a 2D (SVG) view only.
 * Spec: docs/stories/database/two-sales-one-stock.md · ADR: docs/adr/0003-scenarios-with-choice-points.md
 *
 * Two workers of a shop sell from one stock at the same time, and one change is lost. Every beat
 * is a full snapshot of both workers and the one row, after its last event. Every statement and
 * reply is from a real run of PostgreSQL 18.1. The test compares both with that run, and the
 * snapshots with `replay`.
 */

export type ShotId = 'overview' | 'first' | 'second';
export type WorkerId = 'w1' | 'w2';
export type CastId = WorkerId | 'db';
export type Level = 'Read Committed' | 'Repeatable Read';

export interface WorkerState {
  state: 'none' | 'running' | 'waiting' | 'error';
  /** Absent when no transaction is open. */
  level?: Level;
  /** The number from its last SELECT. It is in the application, so a rollback leaves it there. */
  read?: number;
  /** What it calculated from `read`, once it has sent an UPDATE. */
  result?: number;
  /** The last statement that it sent. */
  statement?: string;
  /** Absent while there is no reply yet. */
  reply?: string;
}

export interface StockRow {
  /** What everyone else sees. */
  committed: number;
  uncommitted?: { by: WorkerId; qty: number };
  lockedBy?: WorkerId;
}

/** One line of the log. `reply` is absent when the statement waits. */
export type LogEvent =
  | { worker: WorkerId; statement: string; reply?: string }
  | { worker: WorkerId; lateReply: string; to: string };

export interface ChoiceOption {
  id: string;
  label: string;
  /** Id of the path this option leads to. */
  path: string;
}

export interface Choice {
  question: string;
  options: ChoiceOption[];
}

export interface ScenarioBeat {
  id: string;
  title: string;
  /** Code in a caption or an outcome stands in backticks. */
  caption: string;
  shot: ShotId;
  /** A worker's line (`w1.holds`) or a line of the database (`db.committed`). */
  focus: string[];
  actor: CastId;
  /** Display time. It never goes backwards along a route. */
  time: string;
  /** What the actor did when there is no statement. */
  action?: string;
  /** Only on the last beat of a path. */
  choice?: Choice;
  /** On every ending. */
  outcome?: string;
  /** On an ending where the stock is not what the two sales leave. */
  outcomeWrong?: true;
  /** The stock is set back to 10, and both workers start again. */
  startsAgain?: true;
  events: LogEvent[];
  workers: Record<WorkerId, WorkerState>;
  stock: StockRow;
}

export interface ScenarioPath {
  id: string;
  from?: { beat: string; option: string };
  beats: ScenarioBeat[];
}

export const START = 10;
export const SELLS: Record<WorkerId, number> = { w1: 3, w2: 2 };
export const WORKERS: WorkerId[] = ['w1', 'w2'];

export const SCENARIO = {
  id: 'two-sales-one-stock',
  title: 'Two Sales, One Stock',
  summary:
    'A shop sells 5 of its 10 lamps through two workers, and the stock says 8. Find out where the other change went, choose a fix, and decide what to repeat after an error.',
  cast: [
    {
      id: 'w1',
      name: 'Worker 1',
      role: 'process',
      copy: 'a process of the shop’s application, with its own connection and the number it holds',
    },
    {
      id: 'w2',
      name: 'Worker 2',
      role: 'process',
      copy: 'the same, for the other sale',
    },
    { id: 'db', name: 'PostgreSQL', role: 'database', copy: 'the table stock with its one row' },
  ] as { id: CastId; name: string; role: 'process' | 'database'; copy: string }[],
  /** Section labels from moduleNavigation.ts. */
  concepts: ['Transactions & ACID', 'Storage Engine'],
};

// The statements and replies of the run, as they were
const SELECT = "SELECT qty FROM stock WHERE item = 'lamp'";
const SELECT_AND_LOCK = `${SELECT} FOR UPDATE`;
const update = (qty: number) => `UPDATE stock SET qty = ${qty} WHERE item = 'lamp'`;
const BEGIN_REPEATABLE_READ = 'BEGIN ISOLATION LEVEL REPEATABLE READ';
/** In the form that `psql` prints by default. */
export const CONFLICT = 'ERROR:  could not serialize access due to concurrent update';

const RC: Level = 'Read Committed';
const RR: Level = 'Repeatable Read';

export const SCENARIO_PATHS: ScenarioPath[] = [
  {
    id: 'main',
    beats: [
      {
        id: 'ten-lamps',
        title: 'Ten lamps and two sales',
        caption:
          'A shop has 10 lamps in stock. The number is in one row of a PostgreSQL table. Two customers buy at almost the same moment. Each sale is handled by a worker, a process of the shop’s application. Worker 1 will sell 3 lamps, worker 2 will sell 2. In the end, the stock should be 5.',
        shot: 'overview',
        focus: ['db.committed', 'w1.sells', 'w2.sells'],
        actor: 'db',
        time: 'Mon 10:00:00',
        action: 'Has 10 lamps in stock',
        events: [],
        workers: { w1: { state: 'none' }, w2: { state: 'none' } },
        stock: { committed: 10 },
      },
      {
        id: 'first-read',
        title: 'Worker 1 reads 10',
        caption:
          'Worker 1 starts a transaction with `BEGIN` and reads the stock: 10. It will calculate the new stock in the application, not in the database. The isolation level is Read Committed. That is PostgreSQL’s default, and the shop has never changed it.',
        shot: 'first',
        focus: ['w1.holds', 'w1.level'],
        actor: 'w1',
        time: 'Mon 10:00:01',
        events: [
          { worker: 'w1', statement: 'BEGIN', reply: 'BEGIN' },
          { worker: 'w1', statement: SELECT, reply: '10' },
        ],
        workers: {
          w1: { state: 'running', level: RC, read: 10, statement: SELECT, reply: '10' },
          w2: { state: 'none' },
        },
        stock: { committed: 10 },
      },
      {
        id: 'second-read',
        title: 'Worker 2 reads 10 too',
        caption:
          'Worker 2 does the same in its own transaction and also reads 10, because nothing has changed yet. A plain `SELECT` like this one does not lock the row. Nothing tells PostgreSQL that both workers are going to write a new stock, each calculated from this 10.',
        shot: 'second',
        focus: ['w2.holds', 'w1.holds'],
        actor: 'w2',
        time: 'Mon 10:00:02',
        events: [
          { worker: 'w2', statement: 'BEGIN', reply: 'BEGIN' },
          { worker: 'w2', statement: SELECT, reply: '10' },
        ],
        workers: {
          w1: { state: 'running', level: RC, read: 10, statement: SELECT, reply: '10' },
          w2: { state: 'running', level: RC, read: 10, statement: SELECT, reply: '10' },
        },
        stock: { committed: 10 },
      },
      {
        id: 'first-write',
        title: 'Worker 1 writes 7',
        caption:
          'Worker 1 calculates 10 - 3 and writes 7. PostgreSQL answers `UPDATE 1`: one row was updated. The change is not committed yet, so everyone else still sees 10. The update also locks the row until worker 1’s transaction ends.',
        shot: 'first',
        focus: ['db.uncommitted', 'db.lock'],
        actor: 'w1',
        time: 'Mon 10:00:03',
        events: [{ worker: 'w1', statement: update(7), reply: 'UPDATE 1' }],
        workers: {
          w1: {
            state: 'running',
            level: RC,
            read: 10,
            result: 7,
            statement: update(7),
            reply: 'UPDATE 1',
          },
          w2: { state: 'running', level: RC, read: 10, statement: SELECT, reply: '10' },
        },
        stock: { committed: 10, uncommitted: { by: 'w1', qty: 7 }, lockedBy: 'w1' },
      },
      {
        id: 'second-waits',
        title: 'Worker 2 has to wait',
        caption:
          'Worker 2 calculates 10 - 2 and wants to write 8. The row is locked, so its `UPDATE` waits, and there is no reply yet. This looks like protection. But only the writing waits. The 8 is already calculated, from a stock of 10.',
        shot: 'second',
        focus: ['w2.state', 'db.lock', 'w2.holds'],
        actor: 'w2',
        time: 'Mon 10:00:04',
        events: [{ worker: 'w2', statement: update(8) }],
        workers: {
          w1: {
            state: 'running',
            level: RC,
            read: 10,
            result: 7,
            statement: update(7),
            reply: 'UPDATE 1',
          },
          w2: { state: 'waiting', level: RC, read: 10, result: 8, statement: update(8) },
        },
        stock: { committed: 10, uncommitted: { by: 'w1', qty: 7 }, lockedBy: 'w1' },
      },
      {
        id: 'update-goes-on',
        title: 'The waiting update succeeds',
        caption:
          'Worker 1 commits, and the stock is 7. The row is free now, so PostgreSQL carries out worker 2’s `UPDATE`. The reply is `UPDATE 1`, without an error. The statement does not say “two less”. It says 8, so PostgreSQL writes 8 over the 7. That change is not committed yet.',
        shot: 'overview',
        focus: ['db.committed', 'db.uncommitted', 'w2.reply'],
        actor: 'w1',
        time: 'Mon 10:00:05',
        events: [
          { worker: 'w1', statement: 'COMMIT', reply: 'COMMIT' },
          { worker: 'w2', lateReply: 'UPDATE 1', to: update(8) },
        ],
        workers: {
          w1: { state: 'none', read: 10, result: 7, statement: 'COMMIT', reply: 'COMMIT' },
          w2: {
            state: 'running',
            level: RC,
            read: 10,
            result: 8,
            statement: update(8),
            reply: 'UPDATE 1',
          },
        },
        stock: { committed: 7, uncommitted: { by: 'w2', qty: 8 }, lockedBy: 'w2' },
      },
      {
        id: 'lost-update',
        title: 'The stock is 8, not 5',
        caption:
          'Worker 2 commits, and the stock is 8. Five lamps were sold, so it should be 5. Worker 1’s change to the stock is lost: worker 2 overwrote it with a number calculated from the old 10. This is a lost update. Both transactions ended without an error. What should the team change?',
        shot: 'overview',
        focus: ['db.committed', 'db.expected'],
        actor: 'w2',
        time: 'Mon 10:00:06',
        events: [{ worker: 'w2', statement: 'COMMIT', reply: 'COMMIT' }],
        workers: {
          w1: { state: 'none', read: 10, result: 7, statement: 'COMMIT', reply: 'COMMIT' },
          w2: { state: 'none', read: 10, result: 8, statement: 'COMMIT', reply: 'COMMIT' },
        },
        stock: { committed: 8 },
        choice: {
          question: 'What should the team change?',
          options: [
            {
              id: 'repeatable-read',
              label: 'The isolation level: run both sales at Repeatable Read',
              path: 'repeatable-read',
            },
            {
              id: 'for-update',
              label: 'The read: keep the default level and use SELECT ... FOR UPDATE',
              path: 'for-update',
            },
          ],
        },
      },
    ],
  },
  {
    id: 'repeatable-read',
    from: { beat: 'lost-update', option: 'repeatable-read' },
    beats: [
      {
        id: 'rr-both-read',
        title: 'Both workers read 10 again',
        caption:
          'The team runs the same two sales again, starting with 10 lamps. Now each transaction begins with `BEGIN ISOLATION LEVEL REPEATABLE READ`. At this level, every read in a transaction sees the data as it was at the transaction’s first query. Both workers read 10, as before.',
        shot: 'overview',
        focus: ['w1.level', 'w2.level', 'w1.holds', 'w2.holds'],
        actor: 'w2',
        time: 'Mon 11:00:01',
        startsAgain: true,
        events: [
          { worker: 'w1', statement: BEGIN_REPEATABLE_READ, reply: 'BEGIN' },
          { worker: 'w1', statement: SELECT, reply: '10' },
          { worker: 'w2', statement: BEGIN_REPEATABLE_READ, reply: 'BEGIN' },
          { worker: 'w2', statement: SELECT, reply: '10' },
        ],
        workers: {
          w1: { state: 'running', level: RR, read: 10, statement: SELECT, reply: '10' },
          w2: { state: 'running', level: RR, read: 10, statement: SELECT, reply: '10' },
        },
        stock: { committed: 10 },
      },
      {
        id: 'rr-second-waits',
        title: 'Worker 2 waits, as before',
        caption:
          'Worker 1 writes 7, which locks the row. Worker 2 wants to write 8, so its `UPDATE` waits. So far, everything is the same as at the default level. Repeatable Read does not stop two workers from reading the same number.',
        shot: 'overview',
        focus: ['db.lock', 'w2.state'],
        actor: 'w2',
        time: 'Mon 11:00:02',
        events: [
          { worker: 'w1', statement: update(7), reply: 'UPDATE 1' },
          { worker: 'w2', statement: update(8) },
        ],
        workers: {
          w1: {
            state: 'running',
            level: RR,
            read: 10,
            result: 7,
            statement: update(7),
            reply: 'UPDATE 1',
          },
          w2: { state: 'waiting', level: RR, read: 10, result: 8, statement: update(8) },
        },
        stock: { committed: 10, uncommitted: { by: 'w1', qty: 7 }, lockedBy: 'w1' },
      },
      {
        id: 'rr-error',
        title: 'This time there is an error',
        caption:
          'Worker 1 commits, and the stock is 7. Now PostgreSQL refuses worker 2’s `UPDATE`, because another transaction has changed the row since worker 2’s transaction began. The 8 is not written. PostgreSQL does not correct the calculation. It only stops the transaction with an error.',
        shot: 'overview',
        focus: ['w2.state', 'w2.reply', 'db.committed'],
        actor: 'w2',
        time: 'Mon 11:00:03',
        events: [
          { worker: 'w1', statement: 'COMMIT', reply: 'COMMIT' },
          { worker: 'w2', lateReply: CONFLICT, to: update(8) },
        ],
        workers: {
          w1: { state: 'none', read: 10, result: 7, statement: 'COMMIT', reply: 'COMMIT' },
          w2: {
            state: 'error',
            level: RR,
            read: 10,
            result: 8,
            statement: update(8),
            reply: CONFLICT,
          },
        },
        stock: { committed: 7 },
      },
      {
        id: 'rr-rollback',
        title: 'Worker 2’s sale is not recorded',
        caption:
          'After the error, PostgreSQL accepts no more work in this transaction, so worker 2 sends `ROLLBACK`. The stock is 7. Worker 1’s 3 lamps are subtracted, worker 2’s 2 lamps are not. PostgreSQL does not repeat a transaction by itself. The application has to do that. What should it repeat?',
        shot: 'overview',
        focus: ['w2.reply', 'db.committed'],
        actor: 'w2',
        time: 'Mon 11:00:04',
        events: [{ worker: 'w2', statement: 'ROLLBACK', reply: 'ROLLBACK' }],
        workers: {
          w1: { state: 'none', read: 10, result: 7, statement: 'COMMIT', reply: 'COMMIT' },
          w2: { state: 'none', read: 10, result: 8, statement: 'ROLLBACK', reply: 'ROLLBACK' },
        },
        stock: { committed: 7 },
        choice: {
          question: 'What should the application repeat?',
          options: [
            {
              id: 'whole-sale',
              label: 'The whole sale, starting with the SELECT',
              path: 'whole-sale',
            },
            {
              id: 'last-statement',
              label: 'The statement that failed: the UPDATE, in a new transaction',
              path: 'last-statement',
            },
          ],
        },
      },
    ],
  },
  {
    id: 'for-update',
    from: { beat: 'lost-update', option: 'for-update' },
    beats: [
      {
        id: 'fu-first-read',
        title: 'Worker 1 reads and locks',
        caption:
          'The team runs the same two sales again, with 10 lamps and the default level. The only change is `FOR UPDATE` at the end of the `SELECT`. Worker 1 reads 10, and the row is locked from this moment, although nothing has been written yet.',
        shot: 'first',
        focus: ['db.lock', 'w1.holds'],
        actor: 'w1',
        time: 'Mon 11:00:01',
        startsAgain: true,
        events: [
          { worker: 'w1', statement: 'BEGIN', reply: 'BEGIN' },
          { worker: 'w1', statement: SELECT_AND_LOCK, reply: '10' },
        ],
        workers: {
          w1: { state: 'running', level: RC, read: 10, statement: SELECT_AND_LOCK, reply: '10' },
          w2: { state: 'none' },
        },
        stock: { committed: 10, lockedBy: 'w1' },
      },
      {
        id: 'fu-second-waits',
        title: 'Worker 2 cannot read yet',
        caption:
          'Worker 2 sends the same `SELECT ... FOR UPDATE`. The row is locked, so this time the read itself waits. Worker 2 has no number yet, so it cannot calculate with an old one. A plain `SELECT` would not wait. It would return 10.',
        shot: 'second',
        focus: ['w2.state', 'w2.holds', 'db.lock'],
        actor: 'w2',
        time: 'Mon 11:00:02',
        events: [
          { worker: 'w2', statement: 'BEGIN', reply: 'BEGIN' },
          { worker: 'w2', statement: SELECT_AND_LOCK },
        ],
        workers: {
          w1: { state: 'running', level: RC, read: 10, statement: SELECT_AND_LOCK, reply: '10' },
          w2: { state: 'waiting', level: RC, statement: SELECT_AND_LOCK },
        },
        stock: { committed: 10, lockedBy: 'w1' },
      },
      {
        id: 'fu-first-commit',
        title: 'Worker 1 writes 7 and commits',
        caption:
          'Worker 1 calculates 10 - 3, writes 7 and commits. The stock is 7, and the commit releases the lock. Worker 2’s read can go on now, but its reply has not arrived yet. Worker 2 still has no number.',
        shot: 'first',
        focus: ['db.committed', 'db.lock', 'w2.holds'],
        actor: 'w1',
        time: 'Mon 11:00:03',
        events: [
          { worker: 'w1', statement: update(7), reply: 'UPDATE 1' },
          { worker: 'w1', statement: 'COMMIT', reply: 'COMMIT' },
        ],
        workers: {
          w1: { state: 'none', read: 10, result: 7, statement: 'COMMIT', reply: 'COMMIT' },
          w2: { state: 'running', level: RC, statement: SELECT_AND_LOCK },
        },
        stock: { committed: 7 },
      },
      {
        id: 'fu-second-read',
        title: 'Worker 2 reads 7, not 10',
        caption:
          'The reply arrives: 7. PostgreSQL returns the row as it is after worker 1’s commit, not as it was when worker 2 asked. The same statement now locks the row for worker 2. Another `SELECT ... FOR UPDATE` on this row would have to wait.',
        shot: 'second',
        focus: ['w2.holds', 'db.lock'],
        actor: 'w2',
        time: 'Mon 11:00:04',
        events: [{ worker: 'w2', lateReply: '7', to: SELECT_AND_LOCK }],
        workers: {
          w1: { state: 'none', read: 10, result: 7, statement: 'COMMIT', reply: 'COMMIT' },
          w2: { state: 'running', level: RC, read: 7, statement: SELECT_AND_LOCK, reply: '7' },
        },
        stock: { committed: 7, lockedBy: 'w2' },
      },
      {
        id: 'fu-second-commit',
        title: 'The stock is 5',
        caption:
          'Worker 2 calculates 7 - 2, writes 5 and commits. The stock is 5, so both sales are counted. There was no error, and nothing had to be repeated. The cost is time: worker 2 could not even read the stock until worker 1 had finished.',
        shot: 'overview',
        focus: ['db.committed', 'db.expected'],
        actor: 'w2',
        time: 'Mon 11:00:05',
        events: [
          { worker: 'w2', statement: update(5), reply: 'UPDATE 1' },
          { worker: 'w2', statement: 'COMMIT', reply: 'COMMIT' },
        ],
        workers: {
          w1: { state: 'none', read: 10, result: 7, statement: 'COMMIT', reply: 'COMMIT' },
          w2: { state: 'none', read: 7, result: 5, statement: 'COMMIT', reply: 'COMMIT' },
        },
        stock: { committed: 5 },
        outcome:
          'The row was locked before it was read, so the stock is 5, without an error. This works only if every worker that reads the stock and then writes it uses `FOR UPDATE`. A plain `SELECT` does not wait for the lock.',
      },
    ],
  },
  {
    id: 'whole-sale',
    from: { beat: 'rr-rollback', option: 'whole-sale' },
    beats: [
      {
        id: 'whole-read',
        title: 'A new transaction reads 7',
        caption:
          'Worker 2 starts the sale again from the beginning, in a new transaction. Worker 1’s change was committed before this transaction began, so the `SELECT` returns 7. Worker 2 no longer uses the 10, or the 8 that was calculated from it.',
        shot: 'second',
        focus: ['w2.holds', 'db.committed'],
        actor: 'w2',
        time: 'Mon 11:00:05',
        events: [
          { worker: 'w2', statement: BEGIN_REPEATABLE_READ, reply: 'BEGIN' },
          { worker: 'w2', statement: SELECT, reply: '7' },
        ],
        workers: {
          w1: { state: 'none', read: 10, result: 7, statement: 'COMMIT', reply: 'COMMIT' },
          w2: { state: 'running', level: RR, read: 7, statement: SELECT, reply: '7' },
        },
        stock: { committed: 7 },
      },
      {
        id: 'whole-write',
        title: 'Worker 2 writes 5',
        caption:
          'Worker 2 calculates 7 - 2 and writes 5. Nobody else has changed the row since this transaction began, so PostgreSQL accepts the update. If another sale had changed it in between, the same error would come back, and worker 2 would have to start again.',
        shot: 'second',
        focus: ['db.uncommitted', 'w2.reply'],
        actor: 'w2',
        time: 'Mon 11:00:06',
        events: [{ worker: 'w2', statement: update(5), reply: 'UPDATE 1' }],
        workers: {
          w1: { state: 'none', read: 10, result: 7, statement: 'COMMIT', reply: 'COMMIT' },
          w2: {
            state: 'running',
            level: RR,
            read: 7,
            result: 5,
            statement: update(5),
            reply: 'UPDATE 1',
          },
        },
        stock: { committed: 7, uncommitted: { by: 'w2', qty: 5 }, lockedBy: 'w2' },
      },
      {
        id: 'whole-commit',
        title: 'The stock is 5',
        caption:
          'Worker 2 commits. The stock is 5, so both sales are counted. The isolation level did not calculate this number. It refused the wrong one, and then the application read the stock again and calculated again.',
        shot: 'overview',
        focus: ['db.committed', 'db.expected'],
        actor: 'w2',
        time: 'Mon 11:00:07',
        events: [{ worker: 'w2', statement: 'COMMIT', reply: 'COMMIT' }],
        workers: {
          w1: { state: 'none', read: 10, result: 7, statement: 'COMMIT', reply: 'COMMIT' },
          w2: { state: 'none', read: 7, result: 5, statement: 'COMMIT', reply: 'COMMIT' },
        },
        stock: { committed: 5 },
        outcome:
          'The error stopped the wrong 8, and repeating the whole sale gave 5. An application that uses Repeatable Read must be ready to repeat a transaction, sometimes more than once.',
      },
    ],
  },
  {
    id: 'last-statement',
    from: { beat: 'rr-rollback', option: 'last-statement' },
    beats: [
      {
        id: 'last-begin',
        title: 'A new transaction, the old number',
        caption:
          'Worker 2 starts a new transaction, because the old one is over. It does not read the stock again. It still has the 8 that it calculated before the error, from a stock of 10. The committed stock is 7 now, but worker 2 has not seen that.',
        shot: 'second',
        focus: ['w2.holds', 'db.committed'],
        actor: 'w2',
        time: 'Mon 11:00:05',
        events: [{ worker: 'w2', statement: BEGIN_REPEATABLE_READ, reply: 'BEGIN' }],
        workers: {
          w1: { state: 'none', read: 10, result: 7, statement: 'COMMIT', reply: 'COMMIT' },
          w2: {
            state: 'running',
            level: RR,
            read: 10,
            result: 8,
            statement: BEGIN_REPEATABLE_READ,
            reply: 'BEGIN',
          },
        },
        stock: { committed: 7 },
      },
      {
        id: 'last-write',
        title: 'PostgreSQL accepts the 8',
        caption:
          'Worker 2 sends the same `UPDATE` as before, and now the reply is `UPDATE 1`. Worker 1’s change was committed before this transaction began, so there is no conflict between the two. PostgreSQL cannot know that the 8 was calculated from an older stock.',
        shot: 'second',
        focus: ['w2.reply', 'db.uncommitted'],
        actor: 'w2',
        time: 'Mon 11:00:06',
        events: [{ worker: 'w2', statement: update(8), reply: 'UPDATE 1' }],
        workers: {
          w1: { state: 'none', read: 10, result: 7, statement: 'COMMIT', reply: 'COMMIT' },
          w2: {
            state: 'running',
            level: RR,
            read: 10,
            result: 8,
            statement: update(8),
            reply: 'UPDATE 1',
          },
        },
        stock: { committed: 7, uncommitted: { by: 'w2', qty: 8 }, lockedBy: 'w2' },
      },
      {
        id: 'last-commit',
        title: 'The stock is 8 again',
        caption:
          'Worker 2 commits, and the stock is 8 instead of 5. Worker 1’s change is lost, as it was at the default level, and this time both workers used Repeatable Read. There was one error, but the application repeated only the last step.',
        shot: 'overview',
        focus: ['db.committed', 'db.expected'],
        actor: 'w2',
        time: 'Mon 11:00:07',
        events: [{ worker: 'w2', statement: 'COMMIT', reply: 'COMMIT' }],
        workers: {
          w1: { state: 'none', read: 10, result: 7, statement: 'COMMIT', reply: 'COMMIT' },
          w2: { state: 'none', read: 10, result: 8, statement: 'COMMIT', reply: 'COMMIT' },
        },
        stock: { committed: 8 },
        outcome:
          'Repeating only the `UPDATE` wrote a number that was calculated from an old read. The stock is 8 instead of 5, and the second attempt gave no error. The read and the calculation have to be repeated too.',
        outcomeWrong: true,
      },
    ],
  },
];

// ---- Routes ---------------------------------------------------------------------------

export const getPath = (id: string) => SCENARIO_PATHS.find((path) => path.id === id);
const lastOf = (path: ScenarioPath) => path.beats[path.beats.length - 1];

/** The beats a learner sees for their picks, in order. Stops at an unanswered choice. */
export function routeFor(picks: string[]): ScenarioBeat[] {
  const route: ScenarioBeat[] = [];
  let path = getPath('main');
  for (let i = 0; path; i++) {
    route.push(...path.beats);
    const option = lastOf(path).choice?.options.find((o) => o.id === picks[i]);
    path = option && getPath(option.path);
  }
  return route;
}

/** Every complete list of picks, one per ending. */
export function allPickSets(): string[][] {
  const walk = (path: ScenarioPath, picks: string[]): string[][] =>
    lastOf(path).choice?.options.flatMap((o) => walk(getPath(o.path)!, [...picks, o.id])) ?? [
      picks,
    ];
  return walk(getPath('main')!, []);
}

export interface TranscriptEntry {
  /** Beat id. */
  beat: string;
  actor: CastId;
  time: string;
  command?: string;
  action?: string;
  output?: string;
}

const NO_REPLY = 'no reply yet';

/** The log up to and including `route[index]`: an entry for each event, and for each action. */
export const getTranscript = (route: ScenarioBeat[], index: number): TranscriptEntry[] =>
  route.slice(0, index + 1).flatMap((beat) => {
    const { id, time, actor, action, startsAgain, events } = beat;
    const at = { beat: id, time };
    return [
      ...(startsAgain
        ? [{ ...at, actor: 'db' as const, action: `Stock set back to ${START}` }]
        : []),
      ...(action ? [{ ...at, actor, action }] : []),
      ...events.map((event): TranscriptEntry =>
        'lateReply' in event
          ? {
              ...at,
              actor: event.worker,
              action: `Reply to the waiting ${event.to.split(' ')[0]}`,
              output: event.lateReply,
            }
          : {
              ...at,
              actor: event.worker,
              command: event.statement,
              output: event.reply ?? NO_REPLY,
            }
      ),
    ];
  });

// ---- Facts that follow from a beat ----------------------------------------------------

/** What the stock should be after both sales. */
export const expected = (): number => START - SELLS.w1 - SELLS.w2;

/** The worker holds a number that is no longer the committed stock. */
export const isStale = (beat: ScenarioBeat, worker: WorkerId): boolean => {
  const { read } = beat.workers[worker];
  return read !== undefined && read !== beat.stock.committed;
};

/** Every reply on a route, in the order of the log. */
export const replies = (route: ScenarioBeat[]): string[] =>
  route.flatMap(({ events }) =>
    events.flatMap((event) => {
      const reply = 'lateReply' in event ? event.lateReply : event.reply;
      return reply === undefined ? [] : [reply];
    })
  );

/** `10`, `8 (10 - 2)`, or `nothing yet`. */
export function holdsText({ workers }: ScenarioBeat, worker: WorkerId): string {
  const { read, result } = workers[worker];
  if (read === undefined) return 'nothing yet';
  return result === undefined ? `${read}` : `${result} (${read} - ${SELLS[worker]})`;
}

export const replyText = ({ workers }: ScenarioBeat, worker: WorkerId): string | undefined => {
  const { statement, reply } = workers[worker];
  return reply ?? (statement === undefined ? undefined : NO_REPLY);
};

export const STATE_WORD: Record<WorkerState['state'], string> = {
  none: 'no transaction',
  running: 'running',
  waiting: 'waiting',
  error: 'error',
};

export const isFocused = (beat: ScenarioBeat, key: string): boolean => beat.focus.includes(key);

// ---- The simulation -------------------------------------------------------------------

const other = (worker: WorkerId): WorkerId => (worker === 'w1' ? 'w2' : 'w1');

/**
 * Plays the events of a route from a new stock of 10, and returns the reply to each (undefined
 * while a statement waits), both workers and the row. It knows only what this scenario needs: one
 * row, one lock, two levels. From an event it takes the statement, never the recorded reply.
 */
export function replay(events: LogEvent[]): {
  replies: (string | undefined)[];
  workers: Record<WorkerId, WorkerState>;
  stock: StockRow;
} {
  const stock: StockRow = { committed: START };
  /** Counts the commits that changed the row. */
  let version = 0;
  const workers: Record<WorkerId, WorkerState> = {
    w1: { state: 'none' },
    w2: { state: 'none' },
  };
  /** The row as the transaction's first query saw it. */
  const snapshot: Partial<Record<WorkerId, { version: number; qty: number }>> = {};

  const endTransaction = (id: WorkerId, commit: boolean) => {
    if (stock.uncommitted?.by === id) {
      if (commit) {
        stock.committed = stock.uncommitted.qty;
        version += 1;
      }
      delete stock.uncommitted;
    }
    if (stock.lockedBy === id) delete stock.lockedBy;
    delete snapshot[id];
    workers[id].state = 'none';
    delete workers[id].level;
  };

  /** The reply, or undefined if the other worker's lock holds the statement back. */
  const execute = (id: WorkerId, statement: string): string | undefined => {
    const worker = workers[id];
    if (statement.startsWith('BEGIN')) {
      worker.state = 'running';
      worker.level = statement.includes('REPEATABLE READ') ? RR : RC;
      return 'BEGIN';
    }
    if (statement === 'COMMIT' || statement === 'ROLLBACK') {
      endTransaction(id, statement === 'COMMIT');
      return statement;
    }
    // At Read Committed, every statement sees the newest committed row
    const strict = worker.level === RR;
    const seen = (strict && snapshot[id]) || { version, qty: stock.committed };
    snapshot[id] = seen;
    const writes = statement.startsWith('UPDATE');
    if (!writes && !statement.endsWith('FOR UPDATE')) {
      worker.read = seen.qty;
      return `${seen.qty}`;
    }
    if (stock.lockedBy === other(id)) {
      worker.state = 'waiting';
      return undefined;
    }
    if (seen.version !== version && strict) {
      worker.state = 'error';
      return CONFLICT;
    }
    worker.state = 'running';
    stock.lockedBy = id;
    if (!writes) {
      worker.read = stock.committed;
      return `${stock.committed}`;
    }
    stock.uncommitted = { by: id, qty: Number(/qty = (\d+)/.exec(statement)![1]) };
    return 'UPDATE 1';
  };

  const answers = events.map((event) => {
    const worker = workers[event.worker];
    if ('statement' in event) {
      worker.statement = event.statement;
      delete worker.reply;
      if (event.statement.startsWith('SELECT')) {
        delete worker.read;
        delete worker.result;
      }
      if (event.statement.startsWith('UPDATE')) worker.result = worker.read! - SELLS[event.worker];
    }
    const reply = execute(event.worker, worker.statement!);
    if (reply !== undefined) worker.reply = reply;
    // Once the lock is gone, nothing holds the other statement back, though its reply is still
    // on the way
    for (const id of WORKERS)
      if (workers[id].state === 'waiting' && !stock.lockedBy) workers[id].state = 'running';
    return reply;
  });
  return { replies: answers, workers, stock };
}
