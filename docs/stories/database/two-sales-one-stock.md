# Two Sales, One Stock

- Module: database › Visualization (gallery), scenario id `two-sales-one-stock`
- Workflow: a shop sells from one stock with two workers at the same time, and the stock ends up wrong. The team changes the code, and decides what to do when PostgreSQL answers with an error.
- Invisible effects it reveals: two transactions can both end without an error and still lose a change; an `UPDATE` that waits already carries its old number; a stricter level refuses the wrong number but does not correct it; a locking read waits and then returns the new value.
- Concepts touched: Transactions & ACID, Storage Engine
- Sources: `docs/RESEARCH/Database and DBMS Explained for All.md` › "Ensuring Data Integrity: Transactions, ACID, and Normalization" (transactions roll back as a whole, line 213) and "The Perils of Concurrency: Isolation Levels" (Read Committed is PostgreSQL's default, line 231). The report says nothing about lost updates, `FOR UPDATE` or repeating a transaction, see "Prerequisites". A run in PostgreSQL 18.1 and its documentation supply the rest, see "Claim sources".
- Quiz ids it supports: database-q23 (a second read at both levels) and database-q24 (an uncommitted change is hidden), plus two new questions, `database-q38` and `database-q39`
- Status: approved by the owner on 2026-12-28. Checked on 2026-12-28 against the recorded PostgreSQL output (`276/postgres-run/tx1.log` on the branch `grilling-notes`): every statement, reply and stored number agrees
- Ticket: #276

## Decided by the owner

1. **Two sales from one stock, and a lost update.** PostgreSQL is named.
2. The learner first sees **the default setting, Read Committed, go wrong**, and then chooses a fix.
3. **First choice**: Repeatable Read, or `SELECT ... FOR UPDATE` at the default level. `SET qty = qty - 2` is explained in the text below the scenario, with its result 5. It is not a path.
4. **Second choice**, after the error on the Repeatable Read path: what does the application repeat? The whole sale (5), or only the last statement (8, wrong again).
5. **The drawing**: each worker in a column, with its statement, the number it holds and its state (running, waiting, stopped by an error). The database stands between them, with the committed stock, any uncommitted change and who has locked the row. A log shows the statements and PostgreSQL's exact replies in order. Workers are processes, never people. On a phone, the database may stand on top.
6. **2D only.**
7. It lives in the module's Visualization page and is **linked from Transactions & ACID**. The old tool `TransactionACID2D` stays in both places. Its display mistakes are fixed in the corrections pull request.
8. **Two quiz questions**, q38 and q39. q36 and q37 belong to #275.
9. **One pull request with corrections to the Database page comes first**, shared with #275.

The owner also approved the outline: the 22 beats below, the working title, and the takeaway.

**The takeaway**: "A transaction alone does not protect a number that you read, change in your application and write back. Either lock the row before you read it, or use a stricter level and repeat the whole transaction after an error."

### Departures from the scenario rules

- **Several statements on one beat.** The rules give a beat one `command` and one `output`. Here, one beat can hold statements from both workers, and a reply can come later than its statement. So a beat has a list, `events`, instead.
- **Two new cast roles**, `process` and `database`. The rules allow `developer`, `teammate`, `reviewer`, `bot` and `server`, and none of them describes a worker. The gallery prints the role as plain text, so nothing else changes.

## Prerequisites

The corrections pull request (decision 9) is merged before the scenario is built. Lines were checked against `main` at 41308fb. `S/` is `src/features/database/components/sections/`, `V/` is `src/features/database/components/visualizations/2d/`.

**Text that this scenario would contradict:**

| Where | Line | It says | New text |
|---|---|---|---|
| `S/TransactionsACID.tsx` | 84-86 | "Transactions Don't Interfere. Concurrent transactions execute as if they were the only one running." The level sets "how strictly this is enforced" | "**Limited Interference.** The isolation level (Read Committed, Repeatable Read, Serializable) sets how much concurrent transactions can affect each other. Only Serializable promises the same result as running them one after another." |
| `S/TransactionsACID.tsx` | 89-93 | Tx1 "still sees $500 until it commits" | Five lines: "Tx1: reads balance=$500", "Tx2: updates balance=$400, not committed", "Tx1: still reads $500", "Tx2: commits", "Tx1: reads $400 at Read Committed, $500 at Repeatable Read" |
| `S/TransactionsACID.tsx` | 138-140 | "Instead of locking rows, the database keeps multiple versions of each row" | "The database keeps multiple versions of each row, so different transactions can see different snapshots. Two transactions that change the same row still have to wait for each other." |
| `S/StorageEngine.tsx` | 234-235 | "Each transaction sees a consistent snapshot of the database as of its start time" | "In PostgreSQL, each statement gets its own snapshot at Read Committed. At Repeatable Read, the whole transaction uses the snapshot of its first query. A `SELECT ... FOR UPDATE` locks rows, so it can wait." |
| `V/TransactionACID2D.tsx` | 317 | "✗ Inconsistent!" whenever the two balances do not add up to 1500, also in the middle of a normal transfer | While the transfer is not committed: "Not committed: other transactions still see the old balances". The red colour of the total (lines 303 and 315) goes too |
| `V/TransactionACID2D.tsx` | 54, 63, 101, 133 | Log entries for `READ` | Remove these four entries. The write-ahead log records changes, as `S/StorageEngine.tsx`, lines 373-374, says |
| Report | 215 | Isolation leaves the database "in the exact same state as if the transactions were executed sequentially" | "Text the report needs", below |
| Report | 231 | Read Committed is "the default level for most databases" | The same |
| Report | 232, 233 | Repeatable Read "can still suffer from" phantom reads; Serializable means "absolute sequential execution" | The same |

Line 133 is in the crash run. The research named only the other three.

**Same pull request, but the scenario does not depend on it.** PostgreSQL's documentation says that which transaction is aborted in a deadlock "is difficult to predict and should not be relied upon". Two places say that it is the youngest:

- `S/StorageEngine.tsx`, lines 355-356. New: "Builds a wait-for graph; aborts one of the transactions. Which one is difficult to predict (deadlock_timeout = 1s default)."
- **Quiz q13, explanation** (`quiz-banks/database.quiz.json`, line 235). New: "This circular wait is a deadlock. PostgreSQL builds a wait-for graph after the deadlock timeout (one second by default) and aborts one of the transactions to break the cycle. Which one is difficult to predict. Oracle instead rolls back the statement and raises ORA-00060." The options and the answer stay.

It also corrects two texts that say the opposite of this scenario (approved decision 3):

- **Quiz q14** (`quiz-banks/database.quiz.json`), third option, new: "Each statement or transaction works from a consistent snapshot of the data". First sentence of the explanation (line 253), new: "MVCC keeps several versions of a row so that each statement or transaction sees a consistent snapshot, which is why readers and writers do not block each other." The answer stays.
- **Backend module**, `src/features/backend/components/sections/DatabaseTheory.tsx`, line 302, new: "Isolation limits how much transactions affect each other — if two people buy the last ticket, the right level or a lock lets only one succeed."

**Text the report needs.** The reference numbers at the end of the changed sentences stay.

- Line 215, new: "**Isolation:** Limits how much concurrent transactions can affect one another. The isolation level sets the limit. Only the strictest level, Serializable, guarantees the same result as executing the transactions one after another."
- Line 231, first sentence, new: "The default level in Oracle and PostgreSQL. MySQL's InnoDB uses Repeatable Read by default."
- Line 232, after the sentence on "Phantom Reads", new: "The SQL standard allows this, but PostgreSQL's Repeatable Read does not have phantom reads."
- Line 233, second and third sentence, new: "It guarantees that the result is the same as if the transactions had been executed one after another. They can still run at the same time. In PostgreSQL, its extra checks do not block, but an application must be ready to repeat transactions that fail."

New, after line 233:

> **Lost update.** Two transactions read the same value, each calculates a new value in the application, and both write their result. The second write replaces the first, so one change is lost. At Read Committed, PostgreSQL lets this happen without an error: the second `UPDATE` waits until the first transaction has committed, and then it is applied to the new version of the row ([PostgreSQL 18, "Transaction Isolation"](https://www.postgresql.org/docs/18/transaction-iso.html)). There are three ways to prevent it:
>
> 1. **Repeatable Read.** PostgreSQL refuses the second write with `ERROR: could not serialize access due to concurrent update` (SQLSTATE 40001). The application must roll back and repeat the complete transaction, including the read and the calculation. PostgreSQL does not do this automatically, and a repeated transaction can fail again ([Serialization Failure Handling](https://www.postgresql.org/docs/18/mvcc-serialization-failure-handling.html)).
> 2. **`SELECT ... FOR UPDATE`.** The read locks the row until the transaction ends. Another `SELECT ... FOR UPDATE` or `UPDATE` of this row waits. At Read Committed it then works with the updated row. A plain `SELECT` does not wait, so every transaction that reads a value in order to change it has to use the lock ([Explicit Locking](https://www.postgresql.org/docs/18/explicit-locking.html)).
> 3. **Calculate in the statement**, for example `SET qty = qty - 2`. If the statement has to wait, it calculates from the updated row.
>
> Levels with the same name behave differently in other databases. In a published test of MySQL 5.6.21, Repeatable Read did not prevent a lost update ([Hermitage](https://github.com/ept/hermitage/blob/f029bec/mysql.md)).

#275 adds its own text to the same report after line 140, so these line numbers move if that text goes in first.

## The run

PostgreSQL 18.1, the official `postgres:18.1-alpine` image, on 2026-12-28. Four runs gave identical output. The table was `stock(item text PRIMARY KEY, qty integer NOT NULL)`, with one row: `lamp`, 10. Each worker was a `psql` session of its own. "Waits" was not guessed from the time: PostgreSQL's own view of its sessions showed that worker 2 was waiting for a lock and which session blocked it.

| Part of the log | End | Used for |
|---|---|---|
| Default (Read Committed) | 8 | `main` |
| Repeatable Read, then the whole sale | 5 | `repeatable-read` and `whole-sale` |
| Repeatable Read, then the last statement | 8 | `repeatable-read` and `last-statement` |
| `FOR UPDATE` at Read Committed | 5 | `for-update` |
| `SET qty = qty - 2` at Read Committed | 5 | the text below the scenario |
| Repeatable Read, next statement without `ROLLBACK` | 7 | a claim on `rr-rollback` |

**Every state in this spec comes from one small simulation** of the row, its lock and the two sessions (`276/spec-checks/sim.mjs` on the branch `grilling-notes`, which is never merged). It was checked against the whole log, all 8 parts: 97 replies, waits, "others see" and "stored" values, and none differed. The scenario uses every statement and reply of its four parts, in the order of the log.

### What the page shows

- **Statements** exactly as in the log, without the semicolon that ends them in `psql`.
- **Replies** exactly as in the log, with one exception, the error. The run used `VERBOSITY=verbose`, which adds the code and the place in PostgreSQL's source:

  ```
  ERROR:  40001: could not serialize access due to concurrent update | LOCATION:  ExecUpdate, nodeModifyTable.c:2583
  ```

  **The page shows `psql`'s default form**, because this is what a learner will see:

  ```
  ERROR:  could not serialize access due to concurrent update
  ```

  PostgreSQL's documentation prints exactly this line, and `VERBOSITY` is `default` unless it is changed. The default form itself was not run. In the source, the code is printed only in the verbose form (see "Claim sources").
- **A `SELECT` shows only the number**, for example `10`, as in the log. The run used `psql -t -A`. Without these options, `psql` also prints the column name and the number of rows.
- **Waiting is not a reply.** The log's word `WAITS (Lock)` comes from the test script. The page says "no reply yet".

## Cast

| id | Name tag | Role | Their region |
|---|---|---|---|
| `w1` | Worker 1 | process | one process of the shop's application, with its own connection and the number it holds |
| `w2` | Worker 2 | process | the same, for the other sale |
| `db` | PostgreSQL | database | the table `stock` with its one row |

No person is drawn. "The team" appears only in captions and in the first question.

## Regions and entities

**A worker's region** has these lines, always in the same place:

| Line | Example | Notes |
|---|---|---|
| Name and state | `Worker 2  waiting` | See the states below |
| Level | `Repeatable Read` | Empty when no transaction is open |
| Sale | `sells: 2` | Never changes |
| Number | `holds: 8 (10 - 2)` | `holds: nothing yet` before the first reply. `holds: 10` after a read. The calculation appears when the worker sends its `UPDATE` |
| Statement | `UPDATE stock SET qty = 8`<br>`WHERE item = 'lamp'` | The last statement sent, on up to 3 lines |
| Reply | `UPDATE 1` | The reply to that statement, or `no reply yet` |

| State | Word on screen | Meaning |
|---|---|---|
| `none` | `no transaction` | Before `BEGIN`, and after `COMMIT` or `ROLLBACK` |
| `running` | `running` | A transaction is open and nothing blocks it |
| `waiting` | `waiting` | PostgreSQL holds the statement back, because the other worker has locked the row |
| `error` | `error` | The transaction was stopped by an error. Only a rollback can end it |

**The number is in the application, not in the database.** So it survives a `ROLLBACK`. A new `SELECT` replaces it. On path `last-statement` the old `8 (10 - 2)` therefore stays on screen.

**A waiting read shows** `holds: nothing yet`, the state `waiting` and the reply `no reply yet`. It shows no 10 and no 7.

**The database's region**: `PostgreSQL`, `table stock, row lamp`, `committed: 7`, `not committed: 8`, `locked by worker 2`, and `should end at: 5`. Without a change or a lock, two of them read `not committed: -` and `not locked`. "Everyone else sees" is the committed number, so it needs no line of its own.

**The log** (decision 5) is the scenario's transcript, below the drawing. There, long lines wrap, and the learner can scroll back. A reply that comes late gets its own entry, at the point where it arrives: "Worker 2, reply to the waiting UPDATE: `UPDATE 1`".

### Types

For `src/features/database/utils/twoSalesOneStockScenario.ts`. The shared snapshot (stacks, heaps, queues) does not fit.

```ts
export type ShotId = 'overview' | 'first' | 'second';
export type WorkerId = 'w1' | 'w2';
export type Level = 'Read Committed' | 'Repeatable Read';

export interface WorkerState {
  state: 'none' | 'running' | 'waiting' | 'error';
  /** Absent when no transaction is open. */
  level?: Level;
  /** The number from its last SELECT. */
  read?: number;
  /** What it calculated from `read`, once it has sent an UPDATE. */
  result?: number;
  statement?: string;
  /** Absent while there is no reply yet. */
  reply?: string;
}

export interface StockRow {
  committed: number;
  uncommitted?: { by: WorkerId; qty: number };
  lockedBy?: WorkerId;
}

/** One line of the log. `reply` is absent when the statement waits. */
export type LogEvent =
  | { worker: WorkerId; statement: string; reply?: string }
  | { worker: WorkerId; lateReply: string; to: string };

export interface ScenarioBeat {
  // id, title, caption, shot, focus, actor, time, action?, choice?, outcome?
  /** The stock is set back to 10, and both workers start again. */
  startsAgain?: true;
  events: LogEvent[];
  workers: Record<WorkerId, WorkerState>;
  stock: StockRow;
}

export const START = 10;
export const SELLS: Record<WorkerId, number> = { w1: 3, w2: 2 };
```

**Focus keys:** `w1.state`, `w1.level`, `w1.sells`, `w1.holds`, `w1.statement`, `w1.reply`, the same for `w2`, and `db.committed`, `db.uncommitted`, `db.lock`, `db.expected`.

## Shots

| Shot | Must keep in frame |
|---|---|
| overview | both workers and the database |
| first | worker 1 and the database |
| second | worker 2 and the database |

In 2D everything always shows, so a shot only decides which regions get the heavier outline.

## Paths

```
main (7) ──► choice 1 "What should the team change?"
   ├─► repeatable-read (4) ──► choice 2 "What should the application repeat?"
   │        ├─► whole-sale     (3) ──► ending: stock 5
   │        └─► last-statement (3) ──► ending: stock 8, wrong again
   └─► for-update (5) ──► ending: stock 5
```

22 beats. **It fits ADR 0003:** 2 choice points, `main` needs 5 to 10 beats, the other paths 3 to 6, and 24 are allowed in total. The paths never rejoin.

Each beat is the state **after** its last event. The backticks in captions and outcomes are for this document. The site prints these texts as they are, so the model leaves the backticks out, as the Git scenario does. The clock times are part of the story. They are not from the run.

### main (7 beats): the default level

| # | id | Time | Actor | Shot | Statements and replies | Focus | Title | Caption (≤ 60 words) |
|---|---|---|---|---|---|---|---|---|
| 1 | `ten-lamps` | Mon 10:00:00 | PostgreSQL | overview | Action: Has 10 lamps in stock | `db.committed`, `w1.sells`, `w2.sells` | Ten lamps and two sales | A shop has 10 lamps in stock. The number is in one row of a PostgreSQL table. Two customers buy at almost the same moment. Each sale is handled by a worker, a process of the shop's application. Worker 1 will sell 3 lamps, worker 2 will sell 2. In the end, the stock should be 5. |
| 2 | `first-read` | Mon 10:00:01 | worker 1 | first | worker 1: `BEGIN` → `BEGIN`<br>worker 1: `SELECT qty FROM stock WHERE item = 'lamp'` → `10` | `w1.holds`, `w1.level` | Worker 1 reads 10 | Worker 1 starts a transaction with `BEGIN` and reads the stock: 10. It will calculate the new stock in the application, not in the database. The isolation level is Read Committed. That is PostgreSQL's default, and the shop has never changed it. |
| 3 | `second-read` | Mon 10:00:02 | worker 2 | second | worker 2: `BEGIN` → `BEGIN`<br>worker 2: `SELECT qty FROM stock WHERE item = 'lamp'` → `10` | `w2.holds`, `w1.holds` | Worker 2 reads 10 too | Worker 2 does the same in its own transaction and also reads 10, because nothing has changed yet. A plain `SELECT` like this one does not lock the row. Nothing tells PostgreSQL that both workers are going to write a new stock, each calculated from this 10. |
| 4 | `first-write` | Mon 10:00:03 | worker 1 | first | worker 1: `UPDATE stock SET qty = 7 WHERE item = 'lamp'` → `UPDATE 1` | `db.uncommitted`, `db.lock` | Worker 1 writes 7 | Worker 1 calculates 10 - 3 and writes 7. PostgreSQL answers `UPDATE 1`: one row was updated. The change is not committed yet, so everyone else still sees 10. The update also locks the row until worker 1's transaction ends. |
| 5 | `second-waits` | Mon 10:00:04 | worker 2 | second | worker 2: `UPDATE stock SET qty = 8 WHERE item = 'lamp'` → *waits, no reply yet* | `w2.state`, `db.lock`, `w2.holds` | Worker 2 has to wait | Worker 2 calculates 10 - 2 and wants to write 8. The row is locked, so its `UPDATE` waits, and there is no reply yet. This looks like protection. But only the writing waits. The 8 is already calculated, from a stock of 10. |
| 6 | `update-goes-on` | Mon 10:00:05 | worker 1 | overview | worker 1: `COMMIT` → `COMMIT`<br>worker 2, reply to the waiting statement: `UPDATE 1` | `db.committed`, `db.uncommitted`, `w2.reply` | The waiting update succeeds | Worker 1 commits, and the stock is 7. The row is free now, so PostgreSQL carries out worker 2's `UPDATE`. The reply is `UPDATE 1`, without an error. The statement does not say "two less". It says 8, so PostgreSQL writes 8 over the 7. That change is not committed yet. |
| 7 | `lost-update` | Mon 10:00:06 | worker 2 | overview | worker 2: `COMMIT` → `COMMIT` | `db.committed`, `db.expected` | The stock is 8, not 5 | Worker 2 commits, and the stock is 8. Five lamps were sold, so it should be 5. Worker 1's change to the stock is lost: worker 2 overwrote it with a number calculated from the old 10. This is a lost update. Both transactions ended without an error. What should the team change? |

Choice point at beat 7: "What should the team change?"

- "The isolation level: run both sales at Repeatable Read" → path `repeatable-read`
- "The read: keep the default level and use SELECT ... FOR UPDATE" → path `for-update`

Both options end with the right stock if the application does its part. Neither label says what it costs.

### repeatable-read (4 beats)

| # | id | Time | Actor | Shot | Statements and replies | Focus | Title | Caption (≤ 60 words) |
|---|---|---|---|---|---|---|---|---|
| 1 | `rr-both-read` | Mon 11:00:01 | worker 2 | overview | PostgreSQL: *stock set back to 10*<br>worker 1: `BEGIN ISOLATION LEVEL REPEATABLE READ` → `BEGIN`<br>worker 1: `SELECT qty FROM stock WHERE item = 'lamp'` → `10`<br>worker 2: `BEGIN ISOLATION LEVEL REPEATABLE READ` → `BEGIN`<br>worker 2: `SELECT qty FROM stock WHERE item = 'lamp'` → `10` | `w1.level`, `w2.level`, `w1.holds`, `w2.holds` | Both workers read 10 again | The team runs the same two sales again, starting with 10 lamps. Now each transaction begins with `BEGIN ISOLATION LEVEL REPEATABLE READ`. At this level, every read in a transaction sees the data as it was at the transaction's first query. Both workers read 10, as before. |
| 2 | `rr-second-waits` | Mon 11:00:02 | worker 2 | overview | worker 1: `UPDATE stock SET qty = 7 WHERE item = 'lamp'` → `UPDATE 1`<br>worker 2: `UPDATE stock SET qty = 8 WHERE item = 'lamp'` → *waits, no reply yet* | `db.lock`, `w2.state` | Worker 2 waits, as before | Worker 1 writes 7, which locks the row. Worker 2 wants to write 8, so its `UPDATE` waits. So far, everything is the same as at the default level. Repeatable Read does not stop two workers from reading the same number. |
| 3 | `rr-error` | Mon 11:00:03 | worker 2 | overview | worker 1: `COMMIT` → `COMMIT`<br>worker 2, reply to the waiting statement: `ERROR:  could not serialize access due to concurrent update` | `w2.state`, `w2.reply`, `db.committed` | This time there is an error | Worker 1 commits, and the stock is 7. Now PostgreSQL refuses worker 2's `UPDATE`, because another transaction has changed the row since worker 2's transaction began. The 8 is not written. PostgreSQL does not correct the calculation. It only stops the transaction with an error. |
| 4 | `rr-rollback` | Mon 11:00:04 | worker 2 | overview | worker 2: `ROLLBACK` → `ROLLBACK` | `w2.reply`, `db.committed` | Worker 2's sale is not recorded | After the error, PostgreSQL accepts no more work in this transaction, so worker 2 sends `ROLLBACK`. The stock is 7. Worker 1's 3 lamps are subtracted, worker 2's 2 lamps are not. PostgreSQL does not repeat a transaction by itself. The application has to do that. What should it repeat? |

Choice point at beat 4: "What should the application repeat?"

- "The whole sale, starting with the SELECT" → path `whole-sale`
- "The statement that failed: the UPDATE, in a new transaction" → path `last-statement`

Neither label says that the 8 is old. The second option is a real temptation: the `UPDATE` is the only statement that failed.

### for-update (5 beats)

| # | id | Time | Actor | Shot | Statements and replies | Focus | Title | Caption (≤ 60 words) |
|---|---|---|---|---|---|---|---|---|
| 1 | `fu-first-read` | Mon 11:00:01 | worker 1 | first | PostgreSQL: *stock set back to 10*<br>worker 1: `BEGIN` → `BEGIN`<br>worker 1: `SELECT qty FROM stock WHERE item = 'lamp' FOR UPDATE` → `10` | `db.lock`, `w1.holds` | Worker 1 reads and locks | The team runs the same two sales again, with 10 lamps and the default level. The only change is `FOR UPDATE` at the end of the `SELECT`. Worker 1 reads 10, and the row is locked from this moment, although nothing has been written yet. |
| 2 | `fu-second-waits` | Mon 11:00:02 | worker 2 | second | worker 2: `BEGIN` → `BEGIN`<br>worker 2: `SELECT qty FROM stock WHERE item = 'lamp' FOR UPDATE` → *waits, no reply yet* | `w2.state`, `w2.holds`, `db.lock` | Worker 2 cannot read yet | Worker 2 sends the same `SELECT ... FOR UPDATE`. The row is locked, so this time the read itself waits. Worker 2 has no number yet, so it cannot calculate with an old one. A plain `SELECT` would not wait. It would return 10. |
| 3 | `fu-first-commit` | Mon 11:00:03 | worker 1 | first | worker 1: `UPDATE stock SET qty = 7 WHERE item = 'lamp'` → `UPDATE 1`<br>worker 1: `COMMIT` → `COMMIT` | `db.committed`, `db.lock`, `w2.holds` | Worker 1 writes 7 and commits | Worker 1 calculates 10 - 3, writes 7 and commits. The stock is 7, and the commit releases the lock. Worker 2's read can go on now, but its reply has not arrived yet. Worker 2 still has no number. |
| 4 | `fu-second-read` | Mon 11:00:04 | worker 2 | second | worker 2, reply to the waiting statement: `7` | `w2.holds`, `db.lock` | Worker 2 reads 7, not 10 | The reply arrives: 7. PostgreSQL returns the row as it is after worker 1's commit, not as it was when worker 2 asked. The same statement now locks the row for worker 2. Another `SELECT ... FOR UPDATE` on this row would have to wait. |
| 5 | `fu-second-commit` | Mon 11:00:05 | worker 2 | overview | worker 2: `UPDATE stock SET qty = 5 WHERE item = 'lamp'` → `UPDATE 1`<br>worker 2: `COMMIT` → `COMMIT` | `db.committed`, `db.expected` | The stock is 5 | Worker 2 calculates 7 - 2, writes 5 and commits. The stock is 5, so both sales are counted. There was no error, and nothing had to be repeated. The cost is time: worker 2 could not even read the stock until worker 1 had finished. |

Outcome (ending beat): The row was locked before it was read, so the stock is 5, without an error. This works only if every worker that reads the stock and then writes it uses `FOR UPDATE`. A plain `SELECT` does not wait for the lock.

### whole-sale (3 beats)

| # | id | Time | Actor | Shot | Statements and replies | Focus | Title | Caption (≤ 60 words) |
|---|---|---|---|---|---|---|---|---|
| 1 | `whole-read` | Mon 11:00:05 | worker 2 | second | worker 2: `BEGIN ISOLATION LEVEL REPEATABLE READ` → `BEGIN`<br>worker 2: `SELECT qty FROM stock WHERE item = 'lamp'` → `7` | `w2.holds`, `db.committed` | A new transaction reads 7 | Worker 2 starts the sale again from the beginning, in a new transaction. Worker 1's change was committed before this transaction began, so the `SELECT` returns 7. Worker 2 no longer uses the 10, or the 8 that was calculated from it. |
| 2 | `whole-write` | Mon 11:00:06 | worker 2 | second | worker 2: `UPDATE stock SET qty = 5 WHERE item = 'lamp'` → `UPDATE 1` | `db.uncommitted`, `w2.reply` | Worker 2 writes 5 | Worker 2 calculates 7 - 2 and writes 5. Nobody else has changed the row since this transaction began, so PostgreSQL accepts the update. If another sale had changed it in between, the same error would come back, and worker 2 would have to start again. |
| 3 | `whole-commit` | Mon 11:00:07 | worker 2 | overview | worker 2: `COMMIT` → `COMMIT` | `db.committed`, `db.expected` | The stock is 5 | Worker 2 commits. The stock is 5, so both sales are counted. The isolation level did not calculate this number. It refused the wrong one, and then the application read the stock again and calculated again. |

Outcome (ending beat): The error stopped the wrong 8, and repeating the whole sale gave 5. An application that uses Repeatable Read must be ready to repeat a transaction, sometimes more than once.

### last-statement (3 beats)

| # | id | Time | Actor | Shot | Statements and replies | Focus | Title | Caption (≤ 60 words) |
|---|---|---|---|---|---|---|---|---|
| 1 | `last-begin` | Mon 11:00:05 | worker 2 | second | worker 2: `BEGIN ISOLATION LEVEL REPEATABLE READ` → `BEGIN` | `w2.holds`, `db.committed` | A new transaction, the old number | Worker 2 starts a new transaction, because the old one is over. It does not read the stock again. It still has the 8 that it calculated before the error, from a stock of 10. The committed stock is 7 now, but worker 2 has not seen that. |
| 2 | `last-write` | Mon 11:00:06 | worker 2 | second | worker 2: `UPDATE stock SET qty = 8 WHERE item = 'lamp'` → `UPDATE 1` | `w2.reply`, `db.uncommitted` | PostgreSQL accepts the 8 | Worker 2 sends the same `UPDATE` as before, and now the reply is `UPDATE 1`. Worker 1's change was committed before this transaction began, so there is no conflict between the two. PostgreSQL cannot know that the 8 was calculated from an older stock. |
| 3 | `last-commit` | Mon 11:00:07 | worker 2 | overview | worker 2: `COMMIT` → `COMMIT` | `db.committed`, `db.expected` | The stock is 8 again | Worker 2 commits, and the stock is 8 instead of 5. Worker 1's change is lost, as it was at the default level, and this time both workers used Repeatable Read. There was one error, but the application repeated only the last step. |

Outcome (ending beat): Repeating only the `UPDATE` wrote a number that was calculated from an old read. The stock is 8 instead of 5, and the second attempt gave no error. The read and the calculation have to be repeated too.

### Beats that need an exact state

- **`fu-first-commit`** has two events, and the next beat follows at once. Its state is the moment after `COMMIT` and before worker 2's reply arrives: stock 7, no lock, worker 2 `running` with `no reply yet` and `holds: nothing yet`. It is not `waiting` any more, because nothing blocks it. The log has this order, but the run did not measure the time in between. It is very short.
- **`update-goes-on`** and **`rr-error`** include the late reply. So the lock goes from worker 1 to worker 2 on `update-goes-on`, and there is no lock on `rr-error`.
- **What is lost** on `lost-update` is worker 1's change to the stock, not the sale. The table holds only a number, so it cannot show that a sale happened. The captions therefore say "change to the stock".
- **`rr-rollback`** says that worker 2's sale "is not recorded". This means that its 2 lamps are not subtracted from the stock.

### Full snapshots

Generated by the simulation. RC is Read Committed, RR is Repeatable Read.

| Beat | Committed | Not committed | Row lock | Worker 1: state; holds | Worker 2: state; holds |
|---|---|---|---|---|---|
| main 1 | 10 | none | none | no transaction; nothing yet | no transaction; nothing yet |
| main 2 | 10 | none | none | running, RC; 10 | no transaction; nothing yet |
| main 3 | 10 | none | none | running, RC; 10 | running, RC; 10 |
| main 4 | 10 | 7, worker 1 | worker 1 | running, RC; 7 (10 - 3) | running, RC; 10 |
| main 5 | 10 | 7, worker 1 | worker 1 | running, RC; 7 (10 - 3) | **waiting**, RC; 8 (10 - 2) |
| main 6 | 7 | 8, worker 2 | worker 2 | no transaction; 7 (10 - 3) | running, RC; 8 (10 - 2) |
| main 7 | 8 | none | none | no transaction; 7 (10 - 3) | no transaction; 8 (10 - 2) |
| repeatable-read 1 | 10 | none | none | running, RR; 10 | running, RR; 10 |
| repeatable-read 2 | 10 | 7, worker 1 | worker 1 | running, RR; 7 (10 - 3) | **waiting**, RR; 8 (10 - 2) |
| repeatable-read 3 | 7 | none | none | no transaction; 7 (10 - 3) | **error**, RR; 8 (10 - 2) |
| repeatable-read 4 | 7 | none | none | no transaction; 7 (10 - 3) | no transaction; 8 (10 - 2) |
| for-update 1 | 10 | none | worker 1 | running, RC; 10 | no transaction; nothing yet |
| for-update 2 | 10 | none | worker 1 | running, RC; 10 | **waiting**, RC; nothing yet |
| for-update 3 | 7 | none | none | no transaction; 7 (10 - 3) | running, RC; nothing yet |
| for-update 4 | 7 | none | worker 2 | no transaction; 7 (10 - 3) | running, RC; 7 |
| for-update 5 | 5 | none | none | no transaction; 7 (10 - 3) | no transaction; 5 (7 - 2) |
| whole-sale 1 | 7 | none | none | no transaction; 7 (10 - 3) | running, RR; 7 |
| whole-sale 2 | 7 | 5, worker 2 | worker 2 | no transaction; 7 (10 - 3) | running, RR; 5 (7 - 2) |
| whole-sale 3 | 5 | none | none | no transaction; 7 (10 - 3) | no transaction; 5 (7 - 2) |
| last-statement 1 | 7 | none | none | no transaction; 7 (10 - 3) | running, RR; 8 (10 - 2) |
| last-statement 2 | 7 | 8, worker 2 | worker 2 | no transaction; 7 (10 - 3) | running, RR; 8 (10 - 2) |
| last-statement 3 | 8 | none | none | no transaction; 7 (10 - 3) | no transaction; 8 (10 - 2) |

## Aha beats

| Beat | Naive model it breaks | Helper that proves it |
|---|---|---|
| main#7 `lost-update` | "Both sales ran in a transaction, so nothing can be lost" | `stock.committed` is 8 and `expected()` is 5. `replies(route)` has two `COMMIT`s and no error |
| repeatable-read#3 `rr-error` | "A stricter level makes the database calculate correctly" | Worker 2's state is `error`, its `result` is still 8, and `stock.committed` is 7 |
| for-update#4 `fu-second-read` | "A read always returns at once" or "it returns what was there when it was sent" | Worker 2 has no `read` on `fu-second-waits`, when 10 was committed. Its `read` is 7 here |
| last-statement#2 `last-write` | "After an error, I repeat the statement that failed" | The statement equals the refused one, the reply is `UPDATE 1`, and `isStale(beat, 'w2')` is true |

Helpers, all pure:

- `expected()`: `START` minus both sales.
- `isStale(beat, worker)`: the worker holds a number that it read when the committed stock was different from now.
- `replies(route)`, `holdsText(worker)`, `isFocused(beat, key)`.
- `replay(events)`: the simulation. It takes statements in order and returns the replies, both workers and the row. It knows only what this scenario needs: one row, one lock, two levels.
- `routeFor(picks)` and `getTranscript(route, index)`, as in the Git scenario. Here, `getTranscript` returns one entry for each event, and a line "Stock set back to 10" where `startsAgain` is true.

## What the tests must prove

**Shape:** five paths with 7, 4, 5, 3 and 3 beats; unique ids; two choices, each on the last beat of its path; every option leads to an existing path whose `from` points back; all three endings have an outcome. Titles have at most 8 words, captions at most 60.

**For all three routes:**

1. `time` never goes backwards, every `actor` is in the cast, and every focus key exists on its beat.
2. **The written snapshots equal `replay(events)`** on every beat. A path with `startsAgain` starts from a new stock of 10. `whole-sale` and `last-statement` continue from the end of `repeatable-read`.
3. **Statements and replies equal the recorded log.** The four parts of the log are copied into the test as text, with the error in its default form.
4. The row has at most one lock, and only its owner has an uncommitted change. A worker waits only while the other one has the lock.
5. A worker's `result` is always its `read` minus its sale, and its `UPDATE` contains `result`.
6. The endings are 5, 8 and 5 for `whole-sale`, `last-statement` and `for-update`, and `main` ends with 8.
7. The error text appears on `rr-error` only.

Plus one test for each aha beat. The test suite does not start PostgreSQL.

**The page:** `?section=Visualization&scenario=two-sales-one-stock` opens the scenario, an unknown id shows the gallery, and all tabs still work. The link from Transactions & ACID has this address.

## The view on desktop and on a phone

A new view, `TwoSalesOneStock2D.tsx`, with its positions in `twoSalesOneStockGeometry.ts`.

**On a phone, the database goes on top** and the two workers stand below it, side by side. Three columns would be 129 units wide, which is 16 characters. `UPDATE stock SET qty = 7` has 24.

| Units | Desktop | Phone |
|---|---|---|
| `viewBox` | 590 × 228 | 410 × 348 |
| Worker | 190 × 216, left and right | 198 × 216, both below |
| Database | 170 × 216, in the middle | 402 × 110, on top |
| Free gap for the arrow | 14, on both sides | 14, between top and bottom |
| Characters on a worker's line | 24 | 25 |

- **Height of a worker:** 12 lines of 16 units, two gaps of 6 and a margin of 12: 216. The lines are name and state, level, sale, number, a heading and 3 lines for the statement, a heading and 3 lines for the reply.
- **Arrow:** a waiting worker has a short arrow across the gap to the line `locked by worker 1`. It crosses nothing.
- **Text** is 12 units, nothing smaller, in the code font. The heading and the committed number may be bold. Statements break before `WHERE`, `FOR UPDATE` and `REPEATABLE READ`. Replies break between words.

| Longest line | Characters | Needs | Has |
|---|---|---|---|
| Statement: `UPDATE stock SET qty = 7` | 24 | 173 | 178 desktop, 186 phone |
| Name and state: `Worker 1 no transaction` | 23 | 166 | the same |
| Reply: `serialize access due to` | 23 | 166 | the same |
| Database: `table stock, row lamp` | 21 | 152 | 158 desktop, 189 phone (half the width) |

The statement line on a desktop has 5 units to spare. Check it first in a browser. If it does not fit, make the database narrower, not the text.

**In the transcript**, the longest statement is ``SELECT qty FROM stock WHERE item = 'lamp' FOR UPDATE`` (52 characters) and the longest reply is the error (59). A line there has about 42 characters at 360px and 44 at 375px. Both wrap to two lines.

**Checked by calculation**, from the generated snapshots: 22 drawings and 513 texts per layout. No line is too long, no statement or reply needs more than 3 lines, no box overlaps another, and nothing leaves the drawing.

**Label size**, with the formulas in `storyLayout.ts`, a border of 1px on each side, no fixed height, and a viewer at most 880px wide, as in Ship a Feature. These sizes are **computed, not rendered**:

| Page width | Layout | 12-unit label | Drawing |
|---|---|---|---|
| 360 | phone | 10.0px | 342 × 290px |
| **375** | phone | **10.4px** | **357 × 303px** |
| 390 | phone | 10.9px | 372 × 316px |
| 640 | desktop | 10.0px | 492 × 190px |
| 681 | desktop | 10.8px | 533 × 206px |
| 745 | desktop | 12.1px | 597 × 231px |
| 1024 | desktop | 12.3px | 604 × 233px |
| 1280 | desktop | 17.5px | 860 × 332px |
| 1536 | desktop | 17.9px | 878 × 339px |

`storyLayout.ts` has no formula for 640 to 1023px. There, the page has no sidebar and takes 146px from the width: `sm:px-6` in `App.tsx`, `sm:p-6` in `DatabasePage.tsx`, and the scenario's own padding and border.

Requirements:

1. 12-unit labels are at least 10px at every width in the table. No exception is needed.
2. The `viewBox` is the same on all 22 beats, and no box moves.
3. On a phone, the whole drawing shows without scrolling inside it, and the page does not scroll sideways: `usePhoneScreen` and `STORY_PHONE_BLEED`. The Git page's `max-sm:-mx-6` wrapper is not needed, because `S/Visualization.tsx` has no padding of its own.
4. States differ by word and outline, not by colour alone. Contrast is at least 4.5:1.
5. The option buttons stand one above the other and are at least 44px high.
6. Motion follows `useReducedMotion`. The drawing has `role="img"` and a label with both workers' states and numbers, the committed stock, the uncommitted change and the lock.

**Not measured:** text widths in a browser, and whether drawing and caption fit on one phone screen.

**The shell.** Cast strip, controls, arrow keys, full screen, transcript, choices, outcome and "Try the other path" work as in `ShipAFeatureScenario.tsx`, without the 2D/3D switch. #264 and #272 need the same shared shell. Whichever is built first takes it out of that file, and Ship a Feature must not change. This scenario also needs:

- **several entries for one beat** in the transcript, all marked as current. The first new one is scrolled to the top. Today, a beat has one entry, and its id is the key.
- **no `$`** before a statement. It stands for a shell, and these are SQL statements.
- a second choice point. The logic in the file already handles more than one. "Try the other path" goes back to the last choice. The endings of `whole-sale` and `last-statement` also have the button "Go back to the first choice" (approved decision 1).

Its intro line: "A scenario with two choice points. Each worker is a process of the shop's application. The replies are from a real run of PostgreSQL 18.1."

**The text below the scenario** shows only on an ending (approved decision 2):

- The takeaway.
- "There is a third way: let the database calculate. `UPDATE stock SET qty = qty - 2 WHERE item = 'lamp'` also has to wait, but then it subtracts 2 from the stock that it finds, 7. In our run at the default level, the stock ended at 5. This works when the statement itself can calculate the new value."
- "This is how PostgreSQL behaves. A level with the same name can behave differently in another database. In a published test of MySQL 5.6, an old version, Repeatable Read did not prevent a lost update. It is MySQL's default level. We have not tested a current version."

## What changes on the pages

### Visualization

`S/Visualization.tsx` gets its first gallery, in the same way as the Git page (`src/features/git/components/sections/Visualization.tsx`, lines 10 to 29 and 112):

- A list `DATABASE_SCENARIOS` with one entry: `...SCENARIO`, the number of choice points counted from `SCENARIO_PATHS` (2), and the component `TwoSalesOneStockScenario`.
- `<ScenarioGallery scenarios={DATABASE_SCENARIOS} />` is the first thing on the page, above the hero. `ScenarioGallery.tsx` is reused.
- **All tabs stay**, and "ACID Transactions" still shows the old tool. When a scenario is open, the hero and the tabs stay below it, as on the Git page.

Summary for the card: "A shop sells 5 of its 10 lamps through two workers, and the stock says 8. Find out where the other change went, choose a fix, and decide what to repeat after an error."

**The number of visualizations.** Line 59 says "These 9 interactive visualizations". It counts the tabs, and the scenario is not a tab. So this scenario leaves the number alone. #275 removes the "B-Tree Index" tab and changes 9 to 8. **The order does not matter:** the two changes were made on copies of the file and merged both ways. There was no conflict, and both results were identical, with 8 tabs and the number 8.

`ScenarioGallery.tsx`, line 70, says "Follow a whole workflow with a team, step by step". The approved spec for #272 changes this to "Follow a whole workflow step by step, and choose what happens next." That text fits here too. If this scenario is built first, it makes the change.

### Transactions & ACID

A new card in `S/TransactionsACID.tsx`, after the card with the old tool (line 130):

- Heading: "When Two Transactions Change the Same Row"
- Text: "Two workers sell from the same stock, each in its own transaction. PostgreSQL reports no error, and the stock is still wrong. Follow the statements one by one and choose how to fix it."
- Link: "Open the scenario: Two Sales, One Stock" → `/database?section=Visualization&scenario=two-sales-one-stock`, with React Router's `Link`

The old tool stays above it. It shows a crash and recovery, which this scenario does not.

`Sidebar.tsx` and `moduleNavigation.ts` do not change. No Playground example, because the code is SQL.

## Checked: does anything else become wrong or break?

- **Tests.** The Database module has no tests today, and no test in `src` names its pages or the old tool. `ScenarioGallery.test.tsx` uses its own entries. `StoriesOnPhones.test.tsx` covers the JavaScript module only, so the phone check goes into this scenario's own section test.
- **q13**: the explanation is wrong about "the youngest", see "Prerequisites".
- **q14**: a correct option says "Each transaction works from a consistent snapshot of the data", and the explanation (line 253) says the same. At PostgreSQL's default level, each *statement* has its own snapshot. The scenario shows this: a waiting `UPDATE` works on the new row. Corrected first, see "Prerequisites".
- **q15** (two shared locks) and **q25** (dead tuples): not affected.
- **q22** (crash) and **q23** (second read) refer to the Visualization section. The "ACID Transactions" tab stays, so both references stay right. The answer to q23 agrees with the documentation.
- **q24**: "another still read the old balance" is Isolation. Beat `first-write` shows the same.
- **Another module says the opposite.** `src/features/backend/components/sections/DatabaseTheory.tsx`, line 302: "Transactions don't interfere — if two people buy the last ticket, one wins cleanly." With a read and a later write at the default level, that is not true, and this scenario shows why. backend-q16 is about the same idea ("only one buyer should win"), as a goal. Its answer stays right. Corrected first, see "Prerequisites".
- **`S/Introduction.tsx`**, line 27, says "7+" visualizations. That stays true.
- **Home** (`src/pages/Home.tsx`, lines 319, 343 and 376) says "96+". One scenario is added. The total was not counted.
- **Bundle.** 2D only, so no three.js. `S/Visualization.tsx` is already loaded only when it is opened.

## Quiz

Two questions for `quiz-banks/database.quiz.json`. The bank ends at `database-q35`, and #275 adds q36 and q37. Both are single-choice. Their references, `Transactions & ACID` and `Visualization`, are exact labels in `moduleNavigation.ts` (lines 466 and 472). Neither uses a stock or this scenario's numbers.

**database-q38** (`intermediate`)

- Scenario: "An account in PostgreSQL has a balance of $500. Two transactions run at the default isolation level, and both read $500. One application process adds $100 and saves 600. The other subtracts $50 and saves 450. Both transactions commit without an error."
- Prompt: "What can happen to the balance?"
- Options:
  1. "It is always $550, because each change ran in a transaction"
  2. "It stays at $500, because the two changes cancel each other"
  3. **"It is $600 or $450, because one change overwrites the other"** (correct, index 2)
  4. "It is $550 after a moment, because PostgreSQL combines the changes"
- Explanation: "This is a lost update. Each process calculated its result from the same old balance and saved a finished number. The second `UPDATE` waits until the first transaction has committed, and then it replaces the first result. PostgreSQL reports no error at Read Committed. To prevent it, read with `SELECT ... FOR UPDATE`, calculate inside the `UPDATE`, or use Repeatable Read and repeat the transaction after an error."
- Tags: `lost-update`, `isolation-levels`, `read-committed`, `transactions`
- References: `Transactions & ACID`, `Visualization`

**database-q39** (`advanced`)

- Scenario: "A PostgreSQL transaction at Repeatable Read reads that a customer has 300 bonus points. The application adds 20 and sends an `UPDATE` with 320. PostgreSQL answers: `ERROR: could not serialize access due to concurrent update`."
- Prompt: "What should the application do next?"
- Options:
  1. **"Roll back, then run the whole transaction again, including the read and the calculation"** (correct, index 0)
  2. "Roll back, then send the `UPDATE` with 320 again in a new transaction"
  3. "Send the same `UPDATE` again in the same transaction until it succeeds"
  4. "Do nothing, because PostgreSQL repeats the transaction by itself"
- Explanation: "Another transaction changed the row after this one had started, so the 300 may be out of date. A new transaction reads the current points and calculates again. Sending 320 in a new transaction would succeed, but it could overwrite the other change. In the same transaction, PostgreSQL refuses every further statement until the rollback. It never repeats a transaction by itself, and the second attempt can fail too."
- Tags: `serialization-failure`, `repeatable-read`, `retry`, `transactions`
- References: `Transactions & ACID`, `Visualization`

## Deliberately left out

- **Serializable.** In the run, it gave the same error as Repeatable Read for these two sales. It matters when two transactions change *different* rows (write skew). That needs its own scenario.
- `FOR UPDATE` at Repeatable Read. In the run, worker 2's read then failed with the same error.
- Deadlocks, `NOWAIT`, `SKIP LOCKED`, lock timeouts, and what happens if worker 1 rolls back.
- How often and how fast an application should repeat a transaction.
- Row versions. The MVCC tool on the same page is about them.
- A check that the stock cannot go below zero, and a table with the sales themselves. A real shop would have both.

## Claim sources

"Run" is the log under "The run". "PG" is the [PostgreSQL 18 documentation](https://www.postgresql.org/docs/18/), with the page name. Source code is PostgreSQL [REL_18_1](https://github.com/postgres/postgres/tree/REL_18_1). All were read on 2026-12-28.

| Beat | Claim | Source |
|---|---|---|
| all | Every statement, reply, wait and stock value | Run |
| main 2 | Read Committed is the default | Run: `default level: read committed`. Report, line 231. PG `runtime-config-client` |
| main 3 | A plain `SELECT` does not lock the row | Run: worker 1's `UPDATE` did not wait, although worker 2's transaction had read the row. PG `mvcc-intro`: "reading never blocks writing" |
| main 4 | `UPDATE 1` means one row | PG `sql-update`: "The count is the number of rows updated" |
| main 4 | Everyone else still sees 10 | Run: `others see: 10`. PG `tutorial-transactions`: updates "are invisible to other transactions until the transaction completes" |
| main 4, for-update 3 | The lock lasts until the transaction ends | PG `explicit-locking`: "Row-level locks are released at transaction end" |
| main 5, 6 | The second `UPDATE` waits, then works on the new row | Run. PG `transaction-iso`: it "will wait for the first updating transaction to commit or roll back", then "attempt to apply its operation to the updated version of the row" |
| main 7 | The name "lost update" | Berenson et al., [A Critique of ANSI SQL Isolation Levels](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/02/tr-95-51.pdf), P4, through the research for this ticket |
| repeatable-read 1 | All reads see the data as of the first query | PG `transaction-iso`: "a snapshot as of the start of the first non-transaction-control statement in the transaction" |
| repeatable-read 3 | The error and its reason | Run. PG `transaction-iso`: "a repeatable read transaction cannot modify or lock rows changed by other transactions after the repeatable read transaction began" |
| repeatable-read 3 | No lock after the error | The same sentence: the row was not locked by worker 2. The run did not list the locks at this point |
| repeatable-read 3 | The default form of the error | PG `transaction-iso` prints this line. PG `app-psql`: `VERBOSITY` is `default`, `verbose`, `terse` or `sqlstate`. [startup.c, lines 1139 to 1151](https://github.com/postgres/postgres/blob/REL_18_1/src/bin/psql/startup.c#L1139-L1151): unset means `default`. [fe-protocol3.c, lines 1057 to 1086](https://github.com/postgres/postgres/blob/REL_18_1/src/interfaces/libpq/fe-protocol3.c#L1057-L1086): the code is added only for `verbose` |
| repeatable-read 4 | Nothing more is accepted in this transaction | Run: the next `UPDATE` got `current transaction is aborted, commands ignored until end of transaction block`, and `COMMIT` was answered with `ROLLBACK` |
| repeatable-read 4 | PostgreSQL does not repeat it by itself | PG `mvcc-serialization-failure-handling`: "PostgreSQL does not offer an automatic retry facility" |
| for-update 1, 2 | The read locks the row, and a second one waits | Run. PG `explicit-locking`: rows are "locked as though for update" |
| for-update 2, outcome | A plain `SELECT` does not wait, so every such worker needs `FOR UPDATE` | PG `explicit-locking`: "Row-level locks do not affect data querying; they block only writers and lockers to the same row". Together with main 5 and 6. The mixed case was not run |
| for-update 4 | It returns the updated row and locks it | Run: 7. PG `explicit-locking`: it "will then lock and return the updated row" |
| whole-sale 1 | A new transaction sees the committed change | Run: 7. PG `transaction-iso`: "The second time through, the transaction will see the previously-committed change" |
| whole-sale 2, outcome | It can fail again | PG `mvcc-serialization-failure-handling`: "multiple retries may be needed" |
| whole-sale, last-statement | The read and the calculation must be repeated | The same page: "retry the complete transaction, including all logic that decides which SQL to issue and/or which values to use" |
| last-statement 2 | The old 8 is accepted, without an error | Run |
| Page | `qty = qty - 2` waits and ends at 5 | Run |
| Page | MySQL 5.6 loses the update at Repeatable Read | Third party: [Hermitage, mysql.md, lines 219 to 233](https://github.com/ept/hermitage/blob/f029bec/mysql.md#L219-L233), run with MySQL 5.6.21 |
| Page | Repeatable Read is MySQL's default | [sys_vars.cc, lines 5001 to 5005](https://github.com/mysql/mysql-server/blob/mysql-8.4.9/sql/sys_vars.cc#L5001-L5005), MySQL 8.4.9 |
| Prerequisites | The victim of a deadlock | PG `explicit-locking`: "difficult to predict and should not be relied upon" |

## UNSOURCED

- Until the corrections pull request adds the proposed text, everything about lost updates, `FOR UPDATE`, the error and repeating is outside the report. It rests on the run and the documentation.
- **The mixed case**, where one worker uses `FOR UPDATE` and the other a plain `SELECT`, was not run. It follows from two documented rules.
- **How MySQL behaves today.** The test is on version 5.6.21, and no current version was run.
- The clock times, the shop and its workers are made up.
- How common these mistakes are in real applications was not measured.

## Approved decisions

The owner approved these with the spec on 2026-12-28:

1. **Two endings get a second button, "Go back to the first choice"**: `whole-sale` and `last-statement`. "Try the other path" goes back only to the last choice, so a learner could miss `FOR UPDATE`.
2. **The text below the scenario shows only on an ending.** The takeaway names both fixes and says what to repeat, so it would give away both choices.
3. **The corrections pull request also fixes Database quiz q14 and line 302 in the Backend module.** The new texts are in "Prerequisites".
