# Database facts for stories #275 (B-tree index vs full scan) and #276 (two transactions, isolation choice)

> **Newer than this text:** the lost update was later run on PostgreSQL 18.1. Where these notes say that PostgreSQL was not run, use `postgres-run/tx1.log` instead.

**How to read this.** "Run" = I executed it; most of the scripts and logs were not kept in this branch. "Doc" = read in the linked page or source. "Test" = the expected output of PostgreSQL's own isolation tests, read, not run. "Third party" = Hermitage, someone else's runs on old versions. "Inferred" and "Not established" are marked.

**Setup.** Repository at `1d8c540` (main plus one doc). macOS, SQLite 3.49.1 called from Python 3.13.3, Node 26.12.1. **Only SQLite was run.** PostgreSQL, MySQL, Oracle and SQL Server are not installed, so everything about them was read. Docker is installed but not running; I did not start it, so I can't say whether a local PostgreSQL image exists. If one does, #276's outcomes could be run in minutes.

**Pinned sources**
- PostgreSQL 18 docs: `https://www.postgresql.org/docs/18/<page>.html` (written below as PG `page`). Source and tests: [REL_18_1](https://github.com/postgres/postgres/tree/REL_18_1)
- MySQL source: [mysql-8.4.9](https://github.com/mysql/mysql-server/tree/mysql-8.4.9). The MySQL manual refused automated reading (403), so it is not quoted
- SQLite docs: `https://sqlite.org/<page>.html` (SQLite `page`)
- [Berenson et al. 1995](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/02/tr-95-51.pdf), "A Critique of ANSI SQL Isolation Levels"
- [Hermitage](https://github.com/ept/hermitage) at commit f029bec: PostgreSQL 9.3.5, MySQL 5.6.21, Oracle 11.2.0.4, SQL Server

Site paths: `S/` = `src/features/database/components/sections/`, `V/` = `src/features/database/components/visualizations/2d/`.

---

## #275 B-tree index lookup vs full table scan

### 1. What a page is (Doc)
A database reads and writes tables and indexes in fixed-size pages, so the page is the unit to count.

| Engine | Default | Source |
|---|---|---|
| PostgreSQL | 8 KB | PG `storage-page-layout`: "usually 8 kB" |
| MySQL InnoDB | 16 KB | `univ.i:314,325` (2^14) |
| SQLite | 4 KB since 3.12.0 | SQLite `pgszchng2016` |
| Oracle ("block") | 4 or 8 KB, set at creation | Oracle Database Concepts, "Data Blocks" |

### 2. Heap plus index, or the table inside the index (Doc)
| | Where the rows are | Lookup by a secondary index |
|---|---|---|
| PostgreSQL | In a heap: a row can be on any page. "All indexes in PostgreSQL are secondary indexes" (PG `indexes-index-only-scans`) | Index levels **+ 1 table page** |
| InnoDB | Secondary index entry leads to the "clustered index record" (`row0sel.cc:794`, `row_sel_get_clust_rec`) | Index levels **+ the clustered index's levels** (inferred) |
| SQLite, normal table | In a tree ordered by rowid | Two searches: index, then table (SQLite `queryplanner`) |
| SQLite, `WITHOUT ROWID` | In the primary key's own tree | One search by primary key (SQLite `withoutrowid`) |

**So "how many pages does a lookup read" has a different answer per engine. The story must name the shape it draws.** The heap shape is the simplest: one table page at the end.

Run (`09_clustered.log`, 100,000 rows): by primary key, a normal SQLite table reads 6 pages and a `WITHOUT ROWID` table 4. By another index the order turns round: 6 and 7.

### 3. The index's own pages (Doc, PG `btree`)
- One **root** page, **internal** pages, **leaf** pages. Internal entries point to the next level down; leaf entries point to table rows.
- "over 99% of all pages are leaf pages". A root split adds a level.
- Pages of a level are linked in both directions, in PostgreSQL and in InnoDB (`fil0types.h:56-61`). I saw no sibling links in SQLite's file format, so linked leaves are not universal.
- PostgreSQL also has a metapage. It is cached per connection and "saves one buffer access per index search" (`nbtpage.c:344-380`), so it is normally not counted.

**"B-tree" or "B+tree"?** The official docs say **B-tree**. PostgreSQL's nbtree files and the InnoDB files I searched never say "B+". SQLite uses both structures and calls both b-trees: tables keep all data in the leaves; indexes also keep entries in interior pages (SQLite `fileformat2`). Suggestion: say "B-tree", and add one line that databases usually keep every key in the leaves, which textbooks call a B+ tree. The Data Structures page already explains this (`BTrees.tsx:237-240`).

### 4. Pages read, measured (Run: `01_sizes.log`, `01_sizes_10m.log`)
**Method.** A new connection per query, so its cache is empty; memory mapping off; SQLite's own cache-miss counter gives the number of distinct pages read. Cross-check: my own reader of the file format walks root to leaf and must give the same number. All 28 sampled lookups matched, and each scan equalled the table's page total.

| Rows | Table pages | Index levels | Full scan | Lookup by email | Covering query |
|---|---|---|---|---|---|
| 10 | 1 | 1 | **1** | **2** | 1 |
| 100 | 4 | 1 | 4 | 3 | 1 |
| 1,000 | 25 | 2 | 25 | 4 | 2 |
| 10,000 | 234 | 2 | 234 | 4 | 2 |
| 100,000 | 2,333 | 3 | 2,333 | 6 | 3 |
| 1,000,000 | 23,315 | 3 | 23,315 | 6 | 3 |
| 10,000,000 | 233,198 | 4 | 233,198 | 8 | 4 |

- From 1,000 to 10 million rows the scan grows about 9,300 times; the lookup doubles.
- **At 10 rows the index is worse.**
- SQLite descends the table's tree too. In PostgreSQL's shape the lookup is index levels + 1.
- A scan can stop early with `LIMIT 1`: 37, 62, 123 and 150 of 234 pages for four keys.

**PostgreSQL, from its own docs.** In PG `using-explain`, table `tenk1` has 10,000 rows on 345 pages. Ten lookups through an index on a table of the same size show `hit=24 read=6`: 30 buffers, **3 per lookup** (my reading: root, leaf, table page). PG `planner-stats` gives that kind of index 30 pages, which fits two levels.

**Calculated, not run** (`10_pg_levels.log`): an 8-byte key in PostgreSQL gives about 366 entries per leaf at the default fill. That makes 2 levels for 100,000 rows, 3 for 10 million, 4 for a billion; lookups of 3, 4 and 5 pages.

### 5. When the full scan wins
**Small table (Doc).** For a one-page table PG `using-explain` says you will "nearly always get a sequential scan plan".

**Many matching rows (Doc).** On `tenk1`: `unique1 < 7000` gives a sequential scan, `unique1 < 100` a bitmap scan, `unique1 = 42` an index scan. A bitmap scan sorts the row locations first, so each table page is visited once.

**Measured (Run: `02_breakeven.log`, 100,000 rows, scan = 2,572 pages).** Values scattered over the table:

| Rows wanted | Distinct pages | Page requests |
|---|---|---|
| 1 | 6 | 7 |
| 100 (0.1%) | 106 | 205 |
| 1,000 (1%) | 849 | 2,007 |
| 2,000 (2%) | 1,413 | 4,010 |
| 5% | 2,249 | 10,018 |
| 10% | 2,573 | 20,031 |
| 100% | 2,853 | 200,279 |

- With room for only 40 pages in the cache, 2.5% costs 2,507 reads and 3% costs 3,003: **the scan wins from about 3%**.
- With a large cache the page counts meet at about 10%.
- If the rows are stored in the same order as the index, 50% costs 1,410 pages and the index wins almost to the end.
- **So there is no universal percentage.** It depends on the order of the rows, the cache and the cost of random reads.
- PostgreSQL's planner uses `seq_page_cost` 1.0 and `random_page_cost` 4.0. The docs explain that 4.0 already assumes most random reads come from the cache (PG `runtime-config-query`).
- SQLite's planner is not a good model here: it kept the index up to 50% and scanned only when every row matched.

### 6. Which queries can use the index (Run: `03_rules.log`, 10,000 rows, scan = 234)
| Query | Pages |
|---|---|
| `email = …` | 4 |
| Same, all selected columns in the index | **2** |
| `lower(email) = …` | 234; with an index on `lower(email)`: 4 |
| `LIKE 'user0000500%'` | 234 (SQLite default) |
| The same as a `>=` / `<` range | 13, for 10 rows |
| Index `(city, name)`: `city = …` | 24, for 20 rows |
| `city = … AND name = …` | 4 |
| `name = …` alone | 234 |

- **Leftmost column:** PostgreSQL's multicolumn index works best with conditions on the leading columns (PG `indexes-multicolumn`). "Never works without it" is false: PostgreSQL 18 has skip scan, and SQLite does it after `ANALYZE` (seen in the run).
- **`LIKE 'abc%'`** uses a PostgreSQL B-tree only with the C locale or a special operator class (PG `indexes-types`).
- **Index-only scan:** PostgreSQL still visits the table page unless it is marked all-visible (PG `indexes-index-only-scans`).

### 7. The cost to writes
- Doc: indexes add "overhead to data manipulation operations" (PG `indexes-intro`).
- Run (`04_writes.log`, 200 random single-row inserts into 100,000 rows). Mean pages written per insert: **2.0 with no extra index, 5.8 with one, 13.0 with three.**

### 8. Page reads are not disk reads (Doc)
PostgreSQL reports `hit` (already in its cache) and `read`. Its docs define a hit as a read avoided because the block was in cache (PG `sql-explain`). A `read` may still come from the operating system's cache. The story should count **pages visited**, never promise "disk reads" or milliseconds.

### 9. Tiny examples for the drawing (Run: `05_tiny.log`, `06_tiny_real.log`)
Shape: PostgreSQL's. A heap, a separate index, every key in the leaves, upper pages only guide. Each count comes from walking the structure, for **every** key.

| | C (recommended) | B | A |
|---|---|---|---|
| Rows | 36 (101-136) | 64 (101-164) | 32 |
| Table pages | **12** × 3 rows | 16 × 4 | 8 × 4 |
| Index | 1 + 2 + 6 = 9 pages, **3 levels** | 1 + 8 = 9 pages, 2 levels | 1 + 2 + 8 = 11 pages |
| Lookup / scan | **4 / 12** | 3 / 16 | 4 / 8 |
| Verdict | Shows all three kinds of page | Bigger difference, no internal level | Poor: index larger than the table |

**Example C, complete**
- Table pages: 1 [132, 125, 111] · 2 [106, 130, 128] · 3 [109, 124, 115] · 4 [113, 129, 123] · 5 [135, 116, 101] · 6 [120, 131, 108] · 7 [122, 136, 114] · 8 [103, 134, 107] · 9 [117, 102, 119] · 10 [112, 133, 118] · 11 [127, 105, 104] · 12 [126, 110, 121]
- Root [101, 119]. Internal pages [101, 107, 113] and [119, 125, 131]. Leaves 101-106, 107-112, 113-118, 119-124, 125-130, 131-136.
- **Lookup 125:** root → internal page 2 → leaf 5 → table page 1 = **4 pages**. The scan reads 12.

| Range in example C | Pages visited | Scan |
|---|---|---|
| 2 rows | 6 | 12 |
| 4 rows | 8 | 12 |
| 6 rows | 10 | 12 |
| 8 rows (22%) | **13** | 12 |
| 12 rows | 17 (14 distinct) | 12 |
| All 36 | 44 (20 distinct) | 12 |

- **Growth:** 108 rows: scan 36, lookup 5. 324 rows: scan 108, lookup 6. Three times the data adds one page.
- A real SQLite file with 512-byte pages and 36 rows also has 12 table leaves: lookup 4, scan 13 (the table's own root counts). The equal 4 is a coincidence of shape: 2 index levels and 2 table levels.

**Simplifications the page must state**
- Real pages hold hundreds of entries, so 2-4 levels cover millions of rows.
- The tiny break-even (about 20%) says nothing about real tables.
- No metapage, visibility map, free space or bitmap scan.
- A visited page may already be in memory.

### 10. Common wrong beliefs (my list; frequency not measured)
1. The index holds the row, so finding the key finishes the lookup.
2. Each step halves the keys, as in binary search. It picks one child of hundreds.
3. An index always makes a query faster.
4. A full scan in a plan is a mistake.
5. "log n" counts pages. 30 comparisons for a billion rows can be 4 levels.
6. An index on (a, b) serves a search on b equally well.
7. Indexes are free apart from disk space.

### 11. The page today
`S/IndexingOptimization.tsx` compares a book index with reading a book, shows `BTreeIndex2D` (line 63), then B-tree, hash and other index types. The tool is also the "btree" tab in `S/Visualization.tsx:18,89`. There is no table, no page, no row pointer and no scan in it. The page never mentions the table page after the index, write cost, the leftmost column, functions on a column, or that a scan can win. The module has no stories and no 3D views.

I ran the old tool from a scratch copy (`site_probe.log`):
- Searching 30 stops in the root; 50 and 80 take 2 steps. The result only counts index nodes.
- Inserting 11 to 18 puts all eight into one leaf. Nothing splits, and depth stays 2.
- After inserting 95 and 96 the third leaf runs to x = 840 in a 700-wide drawing: keys fall outside it. Its default box (560 to 736) is already cut off.
- Only existing keys can be searched, so "not found" is unreachable.

### 12. Wrong or misleading statements
| Where | Says | Correction |
|---|---|---|
| `V/BTreeIndex2D.tsx:59` | "each step eliminates half the keys" | One child of many is chosen |
| `S/IndexingOptimization.tsx:60` | "watch the B-Tree self-balance" | It never splits or rebalances (run) |
| `V/BTreeIndex2D.tsx:16-27, 362` | "order 3", depth "2" | A leaf starts with 3 keys and grows without limit; the depth is fixed text |
| `V/BTreeIndex2D.tsx:21, 288-307` | Leaf arrows enable range scans | 30 and 60 are only in the root, so a leaf scan would miss them |
| `S/IndexingOptimization.tsx:40-42` | A scan is "catastrophically slow — the #1 cause" | No source found. A scan is right for small tables and many matches |
| `S/IndexingOptimization.tsx:49` | "Instantaneous" | A few pages |
| `S/IndexingOptimization.tsx:77, 100, 132` | `$O(\log n)$` | Shown as raw text (read from the code) |
| `S/IndexingOptimization.tsx:87` | A B-tree serves `LIKE 'Pat%'` | Only under conditions, see 6 |
| `S/IndexingOptimization.tsx:100` | 1 billion rows, "~30 comparisons" | True for comparisons, but pages are the cost: about 4 levels |
| `S/StorageEngine.tsx:39` | Pages "typically 8 KB" | PostgreSQL 8, InnoDB 16, SQLite 4 |
| `S/StorageEngine.tsx:133` | Heap rows "in insertion order" | A row can be on any page |
| `S/QueryProcessor.tsx:108` | Random I/O "~4× slower" | 4.0 is a planner setting that assumes caching |
| `S/OracleVsPostgreSQL.tsx:394` | Index-only scan: "no heap access" | Only for all-visible pages |
| Report 134 | A full scan is "the primary cause" of slowness | As for lines 40-42 |
| `src/features/bigo/…/DatabaseIndexingVisualization.tsx:35-61, 211-213` | Milliseconds and "10,000x" | Invented. It charges a B-tree 19.9 levels for a million rows; measured: 3 |
| Same file `:199-200` | Hash index "used in primary key lookups" | PostgreSQL: only B-tree indexes can be unique (PG `indexes-unique`) |
| `src/features/datastructures/components/sections/BTrees.tsx:291-292` | B-trees "implemented in hardware for SSD controllers" | No source found |

### 13. Overlap
- **B-Trees in Data Structures** owns insert, split and merge (`BTreeVisualization.tsx`). #275 should link there and keep the index fixed.
- **Database Indexing in Big-O** compares invented times. #275 makes it redundant; at least correct it.
- `S/QueryProcessor.tsx` explains the planner; the break-even beat should link to it.

### 14. Does depth mean anything in 3D?
**Yes, but it is not needed.** The table can be a floor of pages, with the index levels stacked above it. A scan sweeps the floor; a lookup drops through the levels to one tile. That uses both floor axes and height, and the leaf-to-table references cross between regions, which the 3D standard accepts. Against it: 2D shows the same count, and 21 pages with labels are tight on a phone. The ticket asks for 3D, so I would build it, after the 2D view.

### 15. Candidate questions
1. **"How does the database find one row out of thousands without reading the whole table, and when does it read the whole table anyway?" Recommended.** One lookup, one scan, then a range where the scan wins.
2. "Why does the lookup hardly change when the table grows a thousandfold?" Good as the closing beat, with the measured table.
3. "Why is my index not used?" Useful, but a list of rules. Better as page text and quiz questions.

**Possible outline (10 beats):** the table and its pages → scan for 125 → 12 pages → the index beside it → root → internal page → leaf, which holds a location, not the row → table page: 4 pages → a range of 8 rows: 13 against 12, the scan wins → growth.

**Owner decisions**
1. Example C or B? *C.*
2. PostgreSQL's shape, named on the page? *Yes, with one sentence on InnoDB.*
3. Replace `BTreeIndex2D` in both places? *Yes.* `S/Visualization.tsx:59` says "9 interactive visualizations" and must change.
4. Write cost: a beat or text? *Text, with the measured numbers.*
5. Correct or remove the Big-O tool? *Correct it in the text pull request; removal is a separate decision.*

---

## #276 Two concurrent transactions, one isolation choice

### 1. The levels and the anomalies (Doc)
The SQL standard defines four levels by the anomalies they allow (PG `transaction-iso`, Table 13.1):

| Level | Dirty read | Non-repeatable read | Phantom |
|---|---|---|---|
| Read Uncommitted | possible | possible | possible |
| Read Committed | no | possible | possible |
| Repeatable Read | no | no | possible |
| Serializable | no | no | no |

The table leaves out the two anomalies that matter most for an application. Berenson et al. add them:
- **Lost update (P4):** two transactions read a value, both write, and one write disappears. Possible at Read Committed.
- **Write skew (A5B):** two transactions read the same rows, then change different ones, and break a rule together. Possible under snapshot isolation, which has none of the three classic anomalies in the table.

### 2. What the databases really do
| Database | Default | Lost update at default? | Write skew stopped at |
|---|---|---|---|
| **PostgreSQL 18** | Read Committed | **Yes, possible** | Serializable only |
| **MySQL InnoDB** | **Repeatable Read** | **Yes, possible** (third party) | Serializable (third party) |
| **Oracle** | Read Committed | Yes, possible | **No level**: its Serializable is snapshot isolation (third party) |
| **SQL Server** | Read Committed | Yes, possible (third party) | Repeatable Read and Serializable; not Snapshot (third party) |
| **SQLite** | Serializable | Not inside one transaction (run) | Always (run) |

**How they do it**
- **PostgreSQL** (PG `transaction-iso`): Read Committed takes a new snapshot for each statement. Repeatable Read keeps the snapshot of its first query, and allows no phantoms. Serializable adds checks that do not block, then aborts one transaction. Read Uncommitted behaves as Read Committed.
- **MySQL 8.4.9:** default at `sys_vars.cc:5001-5005`. Reads in a transaction share one snapshot, but an `UPDATE` works on the latest row and reports no conflict. Serializable turns plain `SELECT`s into locking reads (`ha_innodb.cc`, near 19005); conflicts end as deadlocks, SQLSTATE 40001.
- **MariaDB differs from MySQL:** from 11.6.2 `innodb_snapshot_isolation` is on by default and rejects an update of a row changed since the snapshot (error 1020).
- **Oracle:** Serializable fails with ORA-08177, "can't serialize access for this transaction". Its docs show a lost update at Read Committed.
- **SQL Server:** Read Committed uses shared locks by default; Azure SQL Database uses row versions. Snapshot conflicts give error 3960.
- **SQLite:** one writer at a time. A transaction that read old data cannot start writing (`SQLITE_BUSY_SNAPSHOT`).

**The same level name means different things. The scenario must name its database: PostgreSQL.**

### 3. Lost update, statement by statement (Doc and Test, not run on PostgreSQL)
Stock is 10. Worker 1 sells 3, worker 2 sells 2. The application reads, subtracts and writes the result. Correct end: **5**.

| Step | Worker 1 | Worker 2 | Stored, committed |
|---|---|---|---|
| 1 | `BEGIN; SELECT qty` → 10 | | 10 |
| 2 | | `BEGIN; SELECT qty` → 10 | 10 |
| 3 | `UPDATE … SET qty = 7` | | 10 |
| 4 | | `UPDATE … SET qty = 8` **waits** | 10 |
| 5 | `COMMIT` | | 7 |

Then the paths separate:

| Path | What happens to worker 2 | End |
|---|---|---|
| **Read Committed** (default) | The `UPDATE` continues and succeeds. No error | **8: wrong**, 3 sold items are lost |
| **Repeatable Read** | `ERROR: could not serialize access due to concurrent update`. Roll back, run again: reads 7, writes 5 | **5** |
| **Read Committed + `SELECT … FOR UPDATE`** | Its *read* waits in step 2 and returns 7, then it writes 5. No error, no retry | **5** |
| **Read Committed + `SET qty = qty - 2`** | The `UPDATE` waits, then calculates from 7 | **5** |

**Evidence**
- Waiting, then working on the updated row: PG `transaction-iso`; test `eval-plan-qual`. Balance 600, first −200, second +450 waits, result **850**. If the first rolls back, 1050.
- The error text and SQLSTATE **40001**: `nodeModifyTable.c:2585`; PG `errcodes-appendix` (`serialization_failure`).
- `FOR UPDATE` waits and returns the updated row: PG `explicit-locking`. At Repeatable Read it fails instead if the row changed.
- Third party: PostgreSQL Read Committed loses the update, Repeatable Read stops it.
- With `FOR UPDATE` the steps differ from step 2 on. **So the choice point must come before the first read**, or the path must start again from there.

**Run, on SQLite** (`08_sqlite_tx.log`), same numbers:
- Both inside transactions: worker 2 is refused, retries, ends at 5.
- Reading *before* the transaction starts: **8**, even in a Serializable database. The level protects only what is inside the transaction.
- `qty = qty - 2`: 5.

### 4. Non-repeatable read in a report
- Accounts A and B hold 500 each, and 200 moves from A to B between the report's two reads. Run on SQLite: two separate reads gave B = 500 and A = 300, total **800**; inside one transaction 1000.
- PostgreSQL (Doc): Read Committed can give 800, because each *statement* has its own snapshot. Repeatable Read gives 1000. One single `SELECT sum(…)` is right at either level.
- Read-only Repeatable Read transactions never get serialization conflicts (PG `transaction-iso`).
- Quiz q23 already covers this kind of read.

### 5. Write skew
Rule: at least one doctor on call. Ana and Ben are both on call. Each transaction counts 2, then takes *itself* off.

| Level | End |
|---|---|
| Read Committed | Nobody on call |
| Repeatable Read | **Nobody on call**, no error: different rows, so no update conflict |
| Serializable | One gets `could not serialize access due to read/write dependencies among transactions` (40001). After a retry it counts 1 and must stay |

Evidence: PG `transaction-iso`; `predicate.c:4666`; test `simple-write-skew` (overlapping: the second `COMMIT` fails; one after the other: both succeed); third party for Repeatable Read. Run on SQLite: the second writer is refused, and its retry sees 1. `FOR UPDATE` on both rows should also work, but not with `count(*)`: PostgreSQL does not allow it with aggregates (PG `sql-select`).

### 6. What the application must do (Doc)
- After 40001, "retry the complete transaction, including all logic" (PG `mvcc-serialization-failure-handling`). That includes the read and the calculation, not only the failed statement.
- PostgreSQL has no automatic retry. After the error the transaction is aborted and must be rolled back first (`postgres.c:1137`).
- A retry can fail again. Deadlocks (40P01) also deserve a retry.
- For one row, an atomic `UPDATE` or `FOR UPDATE` is simpler than a higher level.

### 7. Common wrong beliefs (my list; frequency not measured)
1. `BEGIN … COMMIT` alone prevents lost updates.
2. A higher level makes the database repair the conflict. It aborts; the application retries.
3. Repeatable Read prevents all anomalies, or means the same everywhere.
4. Serializable runs transactions one after another.
5. With MVCC nobody waits. Two writers of one row still do.
6. Retrying means repeating the last statement.

### 8. The page today
`S/TransactionsACID.tsx` explains the four letters and shows `TransactionACID2D` (line 129; also the "acid" tab of Visualization). Isolation gets one paragraph.

I ran the old tool (`site_probe.log`). Transaction 2 only reads, so there is never a write conflict. It mentions isolation in the text of one step, but offers no choice and always ends the same way. Midway through the *successful* run it shows "Total $1300 ✗ Inconsistent!".

### 9. Wrong or misleading statements
| Where | Says | Correction |
|---|---|---|
| `S/TransactionsACID.tsx:84-86` | Transactions run "as if they were the only one running" | Only Serializable promises that |
| `S/TransactionsACID.tsx:89-93` | Tx1 "still sees $500 until it commits" | Not at Read Committed, the default in PostgreSQL, Oracle and SQL Server |
| `S/TransactionsACID.tsx:138-139` | "Instead of locking rows" | Writers still lock rows |
| `V/TransactionACID2D.tsx:54, 63, 101` | Log entries for `READ` | The log records changes; `S/StorageEngine.tsx:373-374` says so too |
| `V/TransactionACID2D.tsx:66-83` | "Inconsistent!" in a normal transfer | No other transaction sees this state |
| `S/StorageEngine.tsx:234-235` | Each transaction sees a snapshot from its start | Read Committed: one per statement. Repeatable Read: from the first query |
| `S/StorageEngine.tsx:355`; quiz q13's explanation | PostgreSQL aborts "the youngest" on deadlock | The victim is "difficult to predict" (PG `explicit-locking`) |
| `V/MVCCComparison2D.tsx:83-104` | A row version is "dead" while T150 still reads it | It is dead only when nobody can see it (inferred, check when editing) |
| Report 232 | Repeatable Read can have phantoms | The standard allows it; PostgreSQL does not have them |
| Report 233 | Serializable means "absolute sequential execution" and lock contention | The result equals some order; PostgreSQL's checks do not block |
| Report 231 | Read Committed is "the default level for most databases" | Name MySQL as the exception: Repeatable Read |

**The research report lacks** lost update, write skew, 40001, retry and `FOR UPDATE`; for #275 it lacks page counts, the table page read and write cost. Both stories need an approved addition to it.

### 10. Does depth mean anything in 3D?
**No. 2D only.** There are two transactions, time, and one stored row. Two lanes with the row between them show everything; a third axis would be decoration.

### 11. Candidate scenarios
1. **"Two orders, one stock": lost update. Recommended.** Every number is visible, the default gives a silent wrong result, and each choice really changes the ending.
   - Cast: worker 1, worker 2 and the database. Each worker is drawn with the value it holds, and the database with the committed and the uncommitted row.
   - One choice point, before the first read: "How do both workers run?" Paths: Read Committed (8) · Repeatable Read with retry (5) · Read Committed with `FOR UPDATE` (5).
   - The paths never rejoin, as ADR 0003 requires. At most 24 beats in total; 4 to 6 per path fits.
2. **"Who is on call?": write skew.** The only one where Repeatable Read fails and Serializable helps. A good second scenario, too hard as the first.
3. **"The report that lost 200."** Easiest, but quiz q23 and the old tool already cover the idea.

**Owner decisions**
1. Lost update, with PostgreSQL named? *Yes.*
2. Two paths or three? *Three. The third shows that a higher level is not the only answer.*
3. The atomic `UPDATE`: path or text? *Text in the takeaway, with the result 5.*
4. Write skew: text or its own ticket? *One paragraph now, a ticket later.*
5. Replace `TransactionACID2D`? *Its crash run shows atomicity and recovery, which the scenario does not cover. Keep it, corrected, or replace it only when something covers the crash.*
6. Run the outcomes on a real PostgreSQL before the spec is approved? *Yes, if the owner allows it. It is the main gap in this research.*

---

## Shared notes

**Quiz** (`quiz-banks/database.quiz.json`): 35 questions, last id `database-q35`, so new ones start at **q36**.
- Related to #275: q19, q20 (log growth, "about 30 comparisons"), q21 (hash or B-tree), q29, q07-q09 (planner).
- Related to #276: q13 (deadlock, with the "youngest" error), q14, q15, q22, q23 (second read), q24, q25. q22 and q23 refer to the Visualization section, so check them if a tool goes.
- Nothing yet on page counts, the table page read, when a scan wins, write cost, leftmost column, lost update, write skew, retry or `FOR UPDATE`.

**Reuse**
- `src/shared/snapshot/types.ts` holds stacks, heaps and queues. It fits neither story; each needs its own snapshot.
- `src/shared/components/viz/` (controls, view toggle, code panel, `ScenarioGallery`) fits both. The database Visualization page has no scenario gallery yet.
- 3D for #275: `src/shared/viz3d/` camera, `frameShot` and labels. `commitgraph` is made for Git, but its slabs and arrows on a floor grid are close to pages and references.
- Git's `shipAFeatureScenario.ts` is the only existing scenario to copy the structure from.

## Not established
- **Any live behaviour of PostgreSQL, MySQL, Oracle or SQL Server.** The PostgreSQL outcomes rest on its docs, source and tests; the exact stock example was never run there.
- Current MySQL, Oracle and SQL Server behaviour for lost update and write skew where the table says "third party": those runs are on old versions.
- The SQL standard's own text; I read it only through PostgreSQL, Oracle and Berenson et al.
- The MySQL manual's wording (403), and measured InnoDB page counts.
- SQL Server's page size: I did not find the sentence in the page I fetched.
- A general break-even percentage. The measured ones hold for that table only.
- That missing indexes are the main cause of slow databases, as the page and the report say.
- How common any of the wrong beliefs are.
- How the pages look in a browser: the old tools were run in a simulated DOM, not looked at.
