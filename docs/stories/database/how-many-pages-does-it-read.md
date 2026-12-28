# How Many Pages Does It Read?

- Module / section: database › Indexing & Optimization
- Story id: `how-many-pages-does-it-read`
- Question: How does a database find one row without reading the whole table, and when is reading the whole table better?
- Sources: `docs/RESEARCH/Database and DBMS Explained for All.md` › "The Mechanics of Retrieval: Indexing and the Query Optimizer" (full table scan, B-tree with leaf pages, sorted keys, ranges). The report says nothing about table pages after the index or about a scan that wins, see "Prerequisites". PostgreSQL's documentation and source code, and runs of a small model, supply the rest, see "Claim sources". Quiz: two new questions, `database-q36` and `database-q37`.
- Status: approved by the owner on 2026-12-28
- Ticket: #275

## Decided by the owner

1. The story is about **finding one row without reading the whole table, and when the full scan is better**.
2. **PostgreSQL's layout**: a table (the heap) and a separate index. The page names it, with one sentence that MySQL (InnoDB) stores its tables differently.
3. **36 rows on 12 table pages, and an index with 3 levels** (1 + 2 + 6 pages). The page says that this is a tiny model. Real pages hold far more entries, so two to four levels cover millions of rows. The point where a scan wins is different in real tables.
4. **The drawing** shows every page with its row numbers, with the index above the table. Arrows show the path. A page is marked when it is read. A counter shows the pages read, with the scan's 12 beside it.
5. **It ends with growth**: 36, 108 and 324 rows. A scan reads 12, 36 and 108 pages, a lookup 4, 5 and 6. This is calculated, not drawn page by page. A sentence below the story gives the measured result for 10 million rows in SQLite, labelled as SQLite with a different layout.
6. **2D first, then 3D.** 2D is the default. In 3D, the table pages lie flat and the index levels stand above them. Row numbers show in 3D only on the pages that are being read. Beats and counts are the same.
7. The story **replaces the old tool `BTreeIndex2D` in both places** and the tool is deleted. The page links to B-Trees in Data Structures for how the tree splits and grows. No Playground example, because the code is SQL.
8. **Two quiz questions**, q36 and q37.
9. **One pull request with corrections to the Database page comes first**, shared with #276. It also replaces the made-up times in the Big-O indexing tool with page counts.

The owner also approved the outline: the 11 beats below, the working title, and the takeaway.

**The takeaway**, shown under the story: "An index leads to a row's location in a few pages, and each row still has to be fetched from the table. For a few rows in a big table, that saves almost everything. For many scattered rows, reading the whole table can take fewer pages."

## Prerequisites

The corrections pull request (decision 9) is merged before the story is built. The lines were checked against `origin/main` at 41308fb. `S/` is `src/features/database/components/sections/`.

**Text that this story would contradict:**

| Where | Line | It says | Correct |
|---|---|---|---|
| `S/IndexingOptimization.tsx` | 40-42 | A full scan is "catastrophically slow — the #1 cause of poor database performance" | No source was found. A scan is slow for one row in a big table, and right for a small table or for many matching rows |
| `S/IndexingOptimization.tsx` | 49 | "Instantaneous" | A few pages of the index, then the page with the row |
| `S/IndexingOptimization.tsx` | 100 | 1 billion rows, "~30 comparisons" | True for comparisons, but the cost that matters here is pages. Calculated for PostgreSQL with 8-byte keys: 4 levels |
| `S/StorageEngine.tsx` | 39 | Pages are "typically 8 KB" | It depends on the system: 8 KB in PostgreSQL, 16 KB in InnoDB, 4 KB in SQLite |
| `S/StorageEngine.tsx` | 133 | Heap rows are stored "in insertion order" | A row can be on any page |
| `S/QueryProcessor.tsx` | 108 | "random I/O ~4× slower" | 4.0 is a setting of the planner, and it already assumes that many pages are in memory |
| `S/OracleVsPostgreSQL.tsx` | 394 | "Index-only scans; no heap access" | Only for pages that are marked as visible to all transactions |
| Report | 134 | A full scan is "the primary cause of catastrophic application performance degradation" | As for lines 40-42 |

**The Big-O tool**, `src/features/bigo/components/visualizations/2d/casestudies/DatabaseIndexingVisualization.tsx`:

| Line | It says | Correct |
|---|---|---|
| 35, 43, 51, 59 | 10 ms per record, 5 ms per comparison, 2 ms per level, 1 ms | Invented. Replace the times with the measured pages below |
| 51-52 | One B-tree level per doubling of the rows (19.9 for a million) | A million rows took 3 index levels in SQLite |
| 110 | "transforms O(n) table scans into O(1) lookups" | A B-tree lookup is O(log n) |
| 154, 163, 176 | The unit is "ms" | The unit is pages |
| 199-200 | Hash indexes are "used in primary key lookups and unique constraints" | In PostgreSQL, only a B-tree index can be unique |
| 211-213 | "10 seconds", "0.001 seconds", "10,000x" | Invented. Remove |

The numbers that replace them were measured in SQLite, full scan and then lookup: 100 rows 4 and 3, 1,000 rows 25 and 4, 10,000 rows 234 and 4, 100,000 rows 2,333 and 6, a million rows 23,315 and 6. The tool must name SQLite. Its bars for "Binary Search" and "Hash Index" were not measured in pages, so they go, or show comparisons only.

More lines on this page are wrong but do not depend on the story. They fit in the same pull request:

- `S/IndexingOptimization.tsx`, 77, 100 and 132: `$O(\log n)$` and `$O(1)$` show as raw text.
- `S/IndexingOptimization.tsx`, 87: `LIKE 'Pat%'` can use a PostgreSQL B-tree only with the C locale or a special operator class. Report, line 140, says the same.
- `src/features/datastructures/components/sections/BTrees.tsx`, 291-292: no source was found for B-trees "in hardware for SSD controllers".

Mistakes inside `BTreeIndex2D` and in lines 60-61, which introduce it, need no correction, because the story deletes them.

**Text the report needs.** In line 134, the last part of the third sentence, "and it is the primary cause of catastrophic application performance degradation", becomes: "and it is slow when a large table has only a few matching rows."

New, after line 140:

> **Pages.** Every table and index is stored as pages of a fixed size, usually 8 KB in PostgreSQL. A row can be on any page of its table ([PostgreSQL 18, "Database Page Layout"](https://www.postgresql.org/docs/18/storage-page-layout.html)). The number of pages read is a useful measure of a query's work. A page that is read may already be in memory.
>
> **Without an index**, the system has to scan the entire table, row by row, to find all matching entries ([Introduction to indexes](https://www.postgresql.org/docs/18/indexes-intro.html)). It cannot stop at the first match, because there may be more. With `LIMIT 1` it can.
>
> **With an index.** In PostgreSQL, each index is stored separately from the table. A lookup reads one page on each level of the index. The leaf page holds the key and the location of the row, not the row itself. So an ordinary index scan also fetches each row from the table ([Index-only scans](https://www.postgresql.org/docs/18/indexes-index-only-scans.html)). Leaf pages are linked, so a range goes down the tree once and then along the leaves ([B-tree structure](https://www.postgresql.org/docs/18/btree.html)). InnoDB, in MySQL, differs: an entry in a secondary index leads to a record in another index, the clustered index.
>
> **When a full scan is better.** The index entries of a range are close together, but the rows may be anywhere in the table. For many scattered rows, fetching them one by one can read more pages than the whole table has. In PostgreSQL's own example, a table with 10,000 rows, a query for 7,000 rows uses a full scan although an index exists, and a query for one row uses the index ([Using EXPLAIN](https://www.postgresql.org/docs/18/using-explain.html)). There is no percentage that holds for every table. It depends on the order of the rows, on memory, and on the cost of random reads.

## Code

```sql
CREATE TABLE orders (
  order_no integer,
  customer text
);
-- 36 rows are added here

SELECT * FROM orders
WHERE order_no = 125;

CREATE INDEX orders_by_number
ON orders (order_no);

SELECT * FROM orders
WHERE order_no = 125;

SELECT * FROM orders
WHERE order_no BETWEEN 118 AND 125;
```

17 lines, the longest has 35 characters. The panel shows the whole script on every beat.

**What `line` means here.** SQL says what is wanted, not which steps to take. So several beats belong to one statement, and `line` cannot move from step to step as it does in JavaScript. `line` marks the statement that is running: its `WHERE` line, or the line with `CREATE INDEX`.

| Beats | Line | Statement |
|---|---|---|
| 1 | 5 | The table and its rows exist |
| 2, 3 | 8 | The query for one order, without an index |
| 4 | 10 | `CREATE INDEX` |
| 5 to 8 | 14 | The same query, now with an index |
| 9, 10 | 17 | The query for eight orders |
| 11 | 14 | The query for one order again, on larger tables |

- **The table has no primary key**, on purpose. PostgreSQL creates a unique index for a primary key or a unique constraint, and then there would be an index from the start.
- **The index is not unique.** It would allow a second order 125. On beats 7 and 8, see "The walk".
- `SELECT *` matters: `customer` is not in the index, so the table page has to be read.
- `StoryCodePanel` needs no change. The first-line prop of #273 is not needed.

### Checked on 2026-12-28

The scripts and logs are in the session's scratchpad, in `run275/spec/`. The story's page counts come from the model. PostgreSQL 18.1 was run after the spec was approved, see "Run in PostgreSQL". Everything else about it comes from its documentation and its source code, version 18.1.

- **Every beat's state** comes from `snapshots.mjs`. It builds the index from the 12 table pages and walks it. Nothing was written by hand.
- **Every order number**: a lookup takes 4 pages for all 36.
- **Ranges of 8**: neighbouring numbers take 12 or 13 pages, depending on where the range starts. 118 to 125 takes 13. See "When the scan wins".
- **The script** (`sql.log`) ran in SQLite 3.49.1 and returned 1, 1 and 8 rows. This checks the SQL and the results only. SQLite's page counts and plans say nothing about this story's layout.
- **Growth**: for 36, 108 and 324 rows, every single number was looked up. The results are 4, 5 and 6 pages without exception.

### Run in PostgreSQL

Added on 2026-12-28 with the owner's approval. PostgreSQL 18.1, the official `postgres:18.1-alpine` image. The table had the story's 36 rows. A `customer` text of 2,500 characters put three rows on each page, and `ctid` showed the same rows on the same 12 pages as in "The model". The page counts are the buffers in `EXPLAIN (ANALYZE, BUFFERS)`.

| Query | Plan | Index pages | Table pages | Story |
|---|---|---|---|---|
| Order 125, no index | Full scan | | **12** | 12 |
| Order 125, no index, `LIMIT 1` | Full scan, stopped early | | 2 | not in the story |
| Order 125 | Index scan, PostgreSQL's own choice | 1 | **1** | 3 and 1 |
| 118 to 125 | **Full scan, PostgreSQL's own choice** | | **12** | 12 |
| 118 to 125, full scan switched off | Plain index scan | 1 | **8** | 5 and 8 |
| 118 to 125, only a bitmap scan allowed | Bitmap scan | 1 | **8** | 5 and 8 |

- **This confirms the table part**: 12 pages for the scan, one page for one row, and 8 pages for the 8 rows.
- **It does not test the index part.** All 36 real entries fit on one index page, so there were no upper pages. The story's 9 index pages come from the model only.
- **The planner weighs cost, not only pages.** For 118 to 125 it chose the full scan, although the index would have read 9 pages instead of 12. This holds for this one table. The story must not turn it into a rule.
- The two queries and `CREATE INDEX` run in PostgreSQL without a change.

## The model

**Table pages**, in this order. Three rows on each page:

| 1 | 2 | 3 | 4 | 5 | 6 |
|---|---|---|---|---|---|
| 132, 125, 111 | 106, 130, 128 | 109, 124, 115 | 113, 129, 123 | 135, 116, 101 | 120, 131, 108 |

| 7 | 8 | 9 | 10 | 11 | 12 |
|---|---|---|---|---|---|
| 122, 136, 114 | 103, 134, 107 | 117, 102, 119 | 112, 133, 118 | 127, 105, 104 | 126, 110, 121 |

**Index pages.** An upper page holds the first number below each branch. A bottom page holds six order numbers, each with the table page of its row (`p1` is table page 1):

| Page | Content |
|---|---|
| top | 101, 119 |
| middle 1 | 101, 107, 113 |
| middle 2 | 119, 125, 131 |
| bottom 1 | 101 p5, 102 p9, 103 p8, 104 p11, 105 p11, 106 p2 |
| bottom 2 | 107 p8, 108 p6, 109 p3, 110 p12, 111 p1, 112 p10 |
| bottom 3 | 113 p4, 114 p7, 115 p3, 116 p5, 117 p9, 118 p10 |
| bottom 4 | 119 p9, 120 p6, 121 p12, 122 p7, 123 p4, 124 p3 |
| bottom 5 | 125 p1, 126 p12, 127 p11, 128 p2, 129 p4, 130 p2 |
| bottom 6 | 131 p6, 132 p1, 133 p10, 134 p8, 135 p5, 136 p7 |

What the model simplifies:

- A real location is a page **and** a position on that page. The drawing shows only the page.
- PostgreSQL stores no value for the first branch of an upper page. The drawing shows 101 and 119 there, because that is easier to read.
- The index has one more page, the metapage. PostgreSQL normally does not read it for each search, because every connection keeps a copy. So the story does not count it, and "nine pages" means the pages of the tree.

### The walk

- **Down**: on an upper page, the search takes the last branch whose first number is not greater than the number it looks for.
- **Along**: on the bottom level, it reads on until it meets a greater number.
- **At the end of a bottom page**, a non-unique index raises a question: could the next page hold the same number again? A simple program would read one more page for 106, 112, 118, 124 and 130. PostgreSQL does not need to. Each page also stores an upper limit, called the high key, and the search checks it before it goes on. The script follows PostgreSQL. **The story does not depend on this**: after 125 comes 126 on the same page, both for the lookup and for the range.

### When the scan wins

Beat 10 compares **page counts only**. It never says what PostgreSQL's planner would choose for the table in the drawing. A real index for 36 rows has one page, not nine, and the planner weighs more than the number of pages. See "Run in PostgreSQL".

- 118 to 125 is one of the ranges where all 8 rows are on different table pages. For other ranges of 8 the count can be 12, a tie with the scan. The caption says "these 8 rows".
- **A bitmap scan** is PostgreSQL's way to fetch many rows. It first collects the locations from the index, sorts them by page, and reads each table page once. For 118 to 125, it would count 13 pages as well: 5 index pages and 8 different table pages. Its order would be table page 1, 3, 4, 6, 7, 9, 10, 12. For other ranges of 8, it can be as low as 10 pages. The 5 index pages are calculated. The 8 table pages were also seen in the run.

### Types

The shared snapshot (`src/shared/snapshot`) holds stacks, heaps and queues, so it does not fit. The story has its own small types in `src/features/database/utils/howManyPagesDoesItReadStory.ts`:

```ts
export type ShotId = 'overview' | 'table' | 'index' | 'growth';
/** `table.1` to `table.12`, `top`, `middle.1`, `middle.2`, `bottom.1` to `bottom.6`. */
export type PageId = string;

export interface TablePage { id: PageId; rows: number[] }
export interface Branch { firstKey: number; child: PageId }
export interface UpperPage { id: PageId; branches: Branch[] }
export interface Entry { key: number; tablePage: PageId }
export interface BottomPage { id: PageId; entries: Entry[]; next?: PageId }
export interface Index { top: UpperPage; middle: UpperPage[]; bottom: BottomPage[] }
export interface Growth { rows: number; scan: number; lookup: number }

export interface StoryBeat {
  id: string;
  title: string;
  caption: string;
  line: number;
  shot: ShotId;
  focus: string[];
  table: TablePage[];
  /** Absent until the index exists. */
  index?: Index;
  query?: { kind: 'scan' | 'lookup'; from: number; to: number };
  /** Every page this query has read so far, in the order that the story counts them. */
  read: PageId[];
  /** The page that the last page read leads to, if it has not been read yet. */
  leadsTo?: PageId;
  /** Only on the last beat, which draws no pages. */
  growth?: Growth[];
}
```

`focus` holds page ids, or a number on a page such as `bottom.5.125`. The number of pages read is always `read.length`, never a field of its own.

## Shots

| Shot | Must keep in frame | Used on |
|---|---|---|
| overview | all 9 index pages and all 12 table pages | 4, 7, 8, 10 |
| table | all 12 table pages | 1 to 3 |
| index | all 9 index pages | 5, 6, 9 |
| growth | the six bars and their text | 11 |

The 2D view always shows the whole drawing. There, `focus` sets the emphasis.

## Beats

Each beat is the state **after** the pages in `read` have been read. The new pages of a beat are marked one after the other.

| # | id | Line | Shot | Focus | Title | Caption (≤ 60 words) |
|---|---|---|---|---|---|---|
| 1 | table-pages | 5 | table | all table pages | 36 orders on 12 pages | The table `orders` has 36 rows. A database stores a table in pages of a fixed size. Here, each page holds three rows. The numbers are order numbers, and they are in no particular order. How many pages must the database read to find order 125? |
| 2 | first-match | 8 | table | `table.1`, `table.1.125` | Found, but not finished | There is no index, so the database reads the table page by page. Page 1 already holds order 125. But nothing says that this is the only row with that number, and the query asks for all matching rows. So the scan goes on. |
| 3 | full-scan | 8 | table | `table.1.125` | Twelve pages for one row | The scan has now read all 12 pages and found one row. This is a full table scan. How many pages it reads depends on the size of the table, not on the number of matches. A number that is not in the table would also take 12. |
| 4 | create-index | 10 | overview | all index pages | The index has its own pages | `CREATE INDEX` builds a tree with nine pages of its own: one at the top, two in the middle and six at the bottom. The bottom pages hold all 36 order numbers, now sorted. The table has not changed. The same rows are still on the same 12 pages. |
| 5 | top-page | 14 | index | `top.119`, `middle.2` | Start at the top page | The same query again, now with the index. The search starts at the top page. It holds two numbers, 101 and 119. Each is the first number below its branch. 125 is greater than 119, so the search takes the right branch. That is one page read. |
| 6 | middle-page | 14 | index | `middle.2.125`, `bottom.5` | The middle page leads down | This page holds 119, 125 and 131. The branch that starts with 125 leads to the fifth bottom page. The search never reads the pages below the other branches. That is two pages read. |
| 7 | location | 14 | overview | `bottom.5.125`, `table.1` | A location, not the row | This page holds 125, but not the order itself. Next to the number is a location: table page 1. The query also asks for the customer, and that is only in the table. The next number is 126, so there is no second 125. That is three pages read. |
| 8 | fetch-row | 14 | overview | `table.1`, `table.1.125` | Four pages instead of twelve | The database reads table page 1 and returns the row. That makes 4 pages: three from the index and one from the table. The full scan read 12 pages for the same row. The index did not hold the row, but it showed which page to read. |
| 9 | range | 17 | index | `bottom.3.118`, `bottom.4`, `bottom.5.125` | Eight orders, side by side | Now the query asks for orders 118 to 125. The search goes down the tree once, to 118. The bottom pages are sorted and linked, so it continues through the next two. We count these 5 index pages first. A plain index scan reads table pages in between, but the total is the same. |
| 10 | scan-wins | 17 | overview | the 8 entries, their 8 table pages | 13 pages against 12 | In the table, these 8 rows are on 8 different pages, so 8 more pages are read. That makes 13. A full scan answers the same query with 12. So using an index does not always mean fewer pages. In a real table, the point where a scan wins is different. |
| 11 | growth | 14 | growth | all bars | Three times the rows | These numbers are calculated for larger tables of the same kind. With three times the rows, a full scan reads three times as many pages: 12, 36, 108. A lookup of one row reads only one more page each time: 4, 5, 6. So the difference grows with the table. |

11 beats. The scan is beats 1 to 3, the lookup is 4 to 8, the range is 9 and 10, and growth is 11.

### Full snapshots

From `snapshots.log`. The table is the same on beats 1 to 10. The index is the same on beats 4 to 10.

| # | Index | Pages read, in the story's order | Counter | Leads to | Matching rows |
|---|---|---|---|---|---|
| 1 | no | | 0 | | |
| 2 | no | table 1 | 1 | | 125 |
| 3 | no | table 1 to 12 | 12 | | 125 |
| 4 | yes | | 0 | | |
| 5 | yes | top | 1 | middle 2 | |
| 6 | yes | top, middle 2 | 2 | bottom 5 | |
| 7 | yes | top, middle 2, bottom 5 | 3 | table 1 | |
| 8 | yes | top, middle 2, bottom 5, table 1 | 4 | | 125 |
| 9 | yes | top, middle 1, bottom 3, bottom 4, bottom 5 | 5 | | |
| 10 | yes | as 9, then table 10, 9, 6, 12, 7, 4, 3, 1 | 13 | | 118 to 125 |
| 11 | not drawn | | | | scan 12, 36, 108; lookup 4, 5, 6; index levels 3, 4, 5 |

A plain index scan would read the pages of beat 10 in this order: top, middle 1, bottom 3, table 10, bottom 4, table 9, 6, 12, 7, 4, 3, bottom 5, table 1. Also 13.

## Aha beats

| Beat | Naive model it breaks | Helper that proves it |
|---|---|---|
| **#2 `first-match`** | "The database stops when it has found the row" | `scanPages(beat)` gives 12 pages, although `tablePageOf(beat, 125)` is the first of them |
| **#7 `location`**, with #8 | "The index holds the row, so finding the number finishes the lookup" | An `Entry` has a number and a table page, nothing else. `lookupPages(beat, 125, 125)` ends with a table page, and its length is 4 |
| **#10 `scan-wins`** | "An index always means fewer pages" | `lookupPages(beat, 118, 125)` has 13 pages, `scanPages(beat)` has 12. The 8 table pages are all different |

Helpers, all pure:

- `buildIndex(table)`: the index of a table, with 6 entries on a bottom page and 3 branches on an upper page.
- `scanPages(beat)`: all table pages, in order.
- `lookupPages(beat, from, to)`: index pages first, then one table page for each match.
- `tablePageOf(beat, key)`, `matchesOnReadPages(beat)`, `pathLinks(beat)`, `isFocused(beat, key)`.
- `growthFor(rows)`: builds a table and its index, and counts.

## What the beat model's tests must prove

Besides the usual checks (11 beats, unique ids, valid lines, existing focus keys, titles of at most 8 words and captions of at most 60):

1. One test per aha beat, as in the table above.
2. **The index belongs to the table.** `buildIndex(table)` equals `index` on beats 4 to 10. All 36 numbers are on the bottom level, sorted, each with its true table page.
3. **`read` is a real walk.** On beats 2 and 3 it is the start of `scanPages`. On beats 5 to 10 it is the start of `lookupPages`. `leadsTo` is the next page of that walk.
4. **Every number**: `lookupPages` has 4 pages for all 36.
5. **The table never changes** from beat 1 to beat 10.
6. **Growth**: `growthFor` gives the numbers of beat 11, and its first row equals the counts of beats 3 and 8.
7. **Captions**: every count in a caption equals what the helpers give.
8. **Lines**: each beat's `line` is in the statement that its query names.

## The 2D view on desktop and on a phone

A new view, `HowManyPagesDoesItRead2D.tsx`, with its positions in `howManyPagesDoesItReadGeometry.ts`. Both layouts are the same picture: the top page, the two middle pages, the six bottom pages in a row, and the table in two rows of six pages.

| Units | Desktop | Phone |
|---|---|---|
| `viewBox` | 590 × 352 | 410 × 416 |
| Margin, and gap between boxes | 6 and 6 | 4 and 6 |
| Top page | 80 × 26 | 66 × 26 |
| Middle page, for example `119 125 131` | 104 × 26 | 92 × 26 |
| Bottom page, six lines | 91 × 104 | 62 × 104 |
| A line on a bottom page | `125 page 1` | `125 p1` |
| Table page | 91 × 40, numbers side by side | 62 × 72, numbers below each other |
| Heading of a table page | `page 1` | `page 1` |
| Free band between index and table | 44 | 44 |

**The six bottom pages with six numbers each fit on a phone**, one number per line, with its table page. Nothing is dropped.

- **Text** is 12 units, nothing smaller, in the code font. The fullest box is a bottom page on a desktop, where `118 page 10` uses 93% of the space inside the padding. The longest line on a phone's bottom page, `118 p10`, needs 51 of 62 units.
- **Counter**, top right, two lines: `pages read: 4` and `full scan: 12`. On beats 1 and 4 it shows 0.
- **Names**: `index: 9 pages` at the top left, `table: 12 pages` above the table on the right. On beats 1 to 3, the index area is empty and says `no index yet`. So nothing moves when the index appears.
- **A read page** has a thick outline and a filled heading, not only another colour. The matching number has a frame of its own.
- **Arrows** from the upper pages to their children are thin, and thick where the search went. On beat 9 and 10, two short arrows link bottom pages 3, 4 and 5. On beats 7 and 8, an arrow runs from bottom page 5 through the free band to table page 1. It is dashed on beat 7, because the page has not been read yet.
- **Beat 10 has no arrows to the table.** Eight straight arrows would cross in 20 of 28 pairs, and seven times an arrow would run over another table page. Instead, the 8 entries (`118 p10`) and the 8 pages (`page 10`, with 118 framed) are marked. See approved decision 1.
- **Beat 11** replaces the pages with three groups: `36 rows`, `108 rows`, `324 rows`. Each has two bars to the same scale, `full scan: 108` and `lookup: 6`.

**Checked by calculation** (`layout.log`), from the generated snapshots: 11 drawings per layout. No box or text overlaps another, every text fits its box, nothing leaves the drawing, and no arrow crosses a box, a text or another arrow.

**Label size**, with the formulas in `storyLayout.ts`, `inset: 2`, and no fixed height for the viewer box. These sizes are **computed, not rendered**:

| Page width | Layout | 12-unit label | Drawing |
|---|---|---|---|
| 360 | phone | 10.0px | 342 × 347px |
| **375** | phone | **10.4px** | **357 × 362px** |
| 390 | phone | 10.9px | 372 × 377px |
| 640 | desktop | 10.0px | 492 × 294px |
| 681 | desktop | 10.8px | 533 × 318px |
| 745 | desktop | 12.1px | 597 × 356px |
| 1024 | desktop | 12.3px | 604 × 360px |
| 1280 | desktop | 17.5px | 860 × 513px |
| 1536 (code beside the drawing) | desktop | 13.9px | 684 × 408px |

`storyLayout.ts` has no formula for 640 to 1023px. There, the page has no sidebar and takes 146px from the width: `sm:px-6` in `App.tsx`, `sm:p-6` in `DatabasePage.tsx`, and the story's own padding and border.

**The story needs the full page width.** In the page's main column, two thirds wide from 1024px up, labels would be about 7.6px at 1024.

Requirements:

1. 12-unit labels are at least 10px at every width in the table. No exception is needed.
2. The `viewBox` is the same on all 11 beats.
3. On a phone, the whole drawing shows without scrolling inside it. The page does not scroll sideways. Below `sm`: `usePhoneScreen` and `STORY_PHONE_BLEED`.
4. By calculation, the code needs 315px, so it fits a phone without scrolling.

**Not measured:** text widths in a browser, and whether the drawing and its caption fit on one phone screen.

**Both layouts:** motion follows `useReducedMotion`. The drawing has `role="img"` and a label with the query, the pages read in order, the counter and the scan's 12. Text keeps a contrast of at least 4.5:1, also on pages that are not in focus.

## The 3D view

Built after the 2D view, as `HowManyPagesDoesItRead3D.tsx` with its positions in a three-free layout file. It renders the same `StoryBeat`.

**Why depth carries meaning.** The scene uses height for the level of the tree. A lookup goes down through three levels and ends on one table page. A scan stays on the floor and passes over all of it. The reference from the index to the table crosses from one region to the other. The 2D view shows the same counts, so it stays the default.

**Regions**, in world units (x to the right, y up, z to the viewer):

| Region | Place | Size of one page |
|---|---|---|
| Table | Floor, y = 0. 6 columns, 1.1 apart, centred on x = 0. 2 rows at z = -1.35 and 1.35. Page 1 is at the back left, as in 2D | 0.96 × 0.12 × 2.3 |
| Bottom pages | y = 3.2, z = 0, above the six columns | 0.96 × 0.24 × 0.7 |
| Middle pages | y = 4.7, above the second and the fifth column | 1.6 × 0.24 × 0.7 |
| Top page | y = 6.2, x = 0 | 1.4 × 0.24 × 0.7 |

The isometric preset uses the direction `[1.2, 9, 11]`, through the `directions` prop of `StoryCamera`. The kit's default, `[2.5, 10, 11]`, is more from the side. With it, two label problems remain in the check below.

**Labels**, all 11px or larger, on the kit's `Label`:

| Beats | Labels |
|---|---|
| 1 | `p1` to `p12` |
| 2, 3, 8 | The same. A page that has been read also lists its three numbers |
| 4 | `p1` to `p12` |
| 5, 6 | The numbers of each upper page that has been read |
| 7, 8 | As 6, and `125 p1` on bottom page 5 |
| 9 | Upper pages as before. On the bottom pages `118`, `119–124` and `125` |
| 10 | As 9, `p1` to `p12`, and the matching number on each of the 8 pages |
| 11 | One label per group, for example `324 rows: scan 108, lookup 6` |

- `INDEX` and `TABLE` name the regions (`RegionLabel`). On the `index` shot the table's labels are left out, and on the `table` shot the index's.
- On beat 7, table page 1 shows only `p1`. Its numbers appear on beat 8, when it is read.
- **The counter** is not in the scene. It is a DOM box at the top left of the viewer, with the same two lines as in 2D. The shots keep 62px free for it.
- **A read page** rises a little and changes colour. The page that `leadsTo` names has the amber pad.
- **Links**: the path only, as arrows from page to page. The other branches are thin lines. Beat 10 has no arrows to the table, as in 2D.
- **Beat 11** shows six low bars on the floor, to the same scale as in 2D.

**Label budget.** The standard gives no number. It asks that every label is readable on every preset shot. The earlier stories worked with at most nine objects, and the beat model recommends at most 4 × 3 cells in a region. This story has 21 pages and, on beat 10, 19 labels. See approved decision 3.

**Checked by calculation** (`layout3d.log`), with the site's own `frameShot`: all 11 beats, in viewers of 342 × 420, 357 × 420 and 372 × 420 (a phone), and 492, 597, 604 and 860 × 500. No label covers another label, the counter or the toolbar's 44px, no label leaves the frame, and no path line runs behind the label of another page. **Not checked:** the thin lines, the solids themselves, how it looks, and real text widths. Arrows were checked as straight lines.

**What a phone shows**: the same scene and labels in a viewer 420px high, as in the Event Loop story. No label is dropped.

**From the shared kit** (`src/shared/viz3d`): `StoryCamera`, `LabelFramer`, `frameShot`, `boundsOf`, `Label`, `RegionLabel`, `useLabelHost` and `damp`. From `commitgraph/`: `Arrow`, `ArrowHead` and `FocusPad`, and `GraphCanvas` for canvas and light. `CommitBlock` and the commit colours are about Git, so the pages are a small new block. `StackHeapView3D` and `EventLoopView3D` don't fit.

**Loading**: `React.lazy`, only when the learner chooses 3D. three.js never reaches the entry bundle, and `manualChunks` gets no rule for it. The section uses `useViewChoice`, `ViewToggle`, `Viewer3DToolbar`, `View3DBoundary` and `useStoryViewer`, as the Event Loop story does. While 3D loads or if it fails, the 2D view shows. Without WebGL the 3D button is disabled. With reduced motion, camera and pages change without animation. Switching keeps the beat.

## What changes on the page

**`S/IndexingOptimization.tsx`:**

- The card "Interactive B-Tree Index" (lines 56 to 64) and the import in line 7 go.
- **The story stands below the hero, across the full width.** The page uses `SectionLayout` with a sidebar (lines 196 to 201), so it needs the optional full-width prop that #273 introduces. If this story is built first, its pull request adds the prop as #273 describes it.
- The story's intro: "Each box is a page. The upper boxes are the index, the lower boxes are the table. Watch how many pages each query reads. The layout is PostgreSQL's: the index is separate from the table."
- Below the story, the takeaway, then this text:
  - "This is a tiny model. Real pages hold far more entries, often hundreds, so two to four levels cover millions of rows. In real tables, the point where a full scan wins is different."
  - "MySQL's InnoDB stores its tables differently: an entry in an index like this one leads to a record in another index, so these counts do not apply to it."
  - "Measured in SQLite, which also has a different layout: with 10 million rows, a full scan read 233,198 pages and a lookup through an index read 8."
  - "A page that is read may already be in memory. So the number of pages is not a time."
  - "With `LIMIT 1`, a scan can stop at the first match. A primary key or a unique constraint creates an index in PostgreSQL. This table has neither."
- Two links: "How does the tree split and grow? See B-Trees in Data Structures" (`/datastructures?section=B-Trees`), and "How does the database choose a plan? See Query Processor" (`/database?section=Query%20Processor`).

**`S/Visualization.tsx`:** the "B-Tree Index" tab goes: lines 18, 29 and 89, and the icon `Layers` (line 10), which only this tab uses. In line 59, "9" becomes "8".

**Deleted:** `src/features/database/components/visualizations/2d/BTreeIndex2D.tsx` (376 lines). Only these two pages import it, and it has no tests. What learners lose is inserting a number into a tree. The B-Trees page has that, with splits, which the old tool never showed.

**Not changed:** `Sidebar.tsx`, `moduleNavigation.ts` and the section label. No Playground example and no link to the Playground.

**Tests:** the section test holds the label sizes above, the phone `viewBox` below `sm`, that switching to a mocked 3D view keeps the beat, and that 2D shows without WebGL. A page test checks the texts and both links. A test of the Visualization page checks that it says 8 and has 8 tabs.

## Checked: does anything else become wrong or break?

- **Tests.** The Database module has no tests today. No test in `src` names the old tool or its tab.
- **Quiz.** All 35 questions were searched, and none describes the old tool. q20 gives about 30 comparisons for a billion rows. That stays true, and the story counts pages, not comparisons. q22, q23, q34 and q35 refer to the Visualization section, but to other tabs. q22 and q23 matter for #276, not here.
- **`S/Introduction.tsx`**, line 27, says "7+" visualizations. That stays true with 8. Lines 314 to 318 link to this section by its label, as `S/DBMSArchitecture.tsx:256`, `S/DatabaseModels.tsx:257` and `S/SQLvsNoSQLvsVector.tsx:712` do.
- **`S/StorageEngine.tsx`**, lines 137 to 143, on sequential and bitmap scans, agrees with the story. So does `BTrees.tsx`, lines 235 to 240, on B+ trees.
- **Home.** `src/pages/Home.tsx` says "96+" in lines 319, 343 and 376. One tool goes and one story comes. The total was not counted.
- **Overlap.** The Big-O tool stays, corrected.

## Deliberately left out

- What an index costs when rows are written. It fits in the text of the page, not in this story.
- Index-only scans, where the query needs only columns that are in the index. In PostgreSQL, even these visit the table page unless it is marked as visible to all.
- Bitmap scans as a beat. The count is under "When the scan wins".
- How the planner decides. The page links to Query Processor.
- Row versions, free space, the metapage, and pages that are half full.
- Where a scan starts. PostgreSQL may start a scan of a large table in the middle, if another scan is running. It still reads every page.
- An index on two columns, and conditions that cannot use an index.
- How the tree is built, splits and grows. The B-Trees page shows it.
- The name "B+ tree". PostgreSQL's documentation says "B-tree".

## Claim sources

"Report" is `docs/RESEARCH/Database and DBMS Explained for All.md`. "Run" is one of the runs under "Checked on 2026-12-28". "Research" is the research for this ticket. "PG" is the [PostgreSQL 18 documentation](https://www.postgresql.org/docs/18/), with the page name. Source code is PostgreSQL [REL_18_1](https://github.com/postgres/postgres/tree/REL_18_1) and MySQL [8.4.9](https://github.com/mysql/mysql-server/tree/mysql-8.4.9). All were read on 2026-12-28.

| Beat | Claim | Source |
|---|---|---|
| 1 | A table is stored in pages of a fixed size, and a row can be on any page | PG `storage-page-layout`: "Every table and index is stored as an array of pages of a fixed size", "a particular item (row) can be stored in any page" |
| 2 | Without an index, the whole table is read for all matches | PG `indexes-intro`: "the system would have to scan the entire test1 table, row by row, to find all matching entries" |
| 2 | The scan does not stop at the first match | [execMain.c, lines 1709 to 1714](https://github.com/postgres/postgres/blob/REL_18_1/src/backend/executor/execMain.c#L1709-L1714): the loop ends when the plan returns no more rows |
| 3 | The number of pages does not depend on the number of matches | Run. PG `using-explain`, on a `WHERE` clause: "the scan will still have to visit all 10000 rows" |
| 4 | The index is separate from the table | PG `indexes-index-only-scans`: "each index is stored separately from the table's main data area" |
| 4 | `CREATE INDEX` builds a tree, a B-tree by default | PG `indexes-types`: "By default, the CREATE INDEX command creates B-tree indexes" |
| 4 | 1 + 2 + 6 pages, sorted, and the table unchanged | Run. PG `btree`, "B-Tree Structure": leaf pages are the lowest level, all others are internal pages |
| 5, 6 | Upper pages lead one level down | PG `btree`: "Each internal page contains tuples that point to the next level down in the tree" |
| 5, 6 | A number equal to the first one of a branch leads into that branch | Run. [nbtsearch.c, lines 807 to 822](https://github.com/postgres/postgres/blob/REL_18_1/src/backend/access/nbtree/nbtsearch.c#L807-L822): "The search will descend right instead" |
| 7 | A bottom page holds locations | PG `btree`: "Each leaf page contains tuples that point to table rows" |
| 7, 8 | The row still has to be fetched | PG `indexes-index-only-scans`: "each row retrieval requires fetching data from both the index and the heap" |
| 8 | 4 pages, and 12 for the scan | Run. In PostgreSQL: 12 for the scan, and one table page for the lookup |
| 9 | Bottom pages are linked | PG `btree`: "each level of the tree can be used as a doubly-linked list of pages" |
| 9 | A plain index scan reads table pages in between | [indexam.c, lines 720 to 746](https://github.com/postgres/postgres/blob/REL_18_1/src/backend/access/index/indexam.c#L720-L746): it takes one location from the index, then fetches that row |
| 9, 10 | 5 and 13 pages, in both orders | Run. In PostgreSQL: 8 table pages |
| 10 | Index entries are close together, rows are not | PG `indexes-index-only-scans`: the rows "might be anywhere in the heap" |
| 10 | In a real table the point is different | Research, a run in SQLite with 100,000 rows: from about 3% of the rows with a small cache, about 10% with a large one |
| 11 | All numbers | Run |
| Model | No extra page at the end of a bottom page | nbtsearch.c, [lines 1831 to 1832](https://github.com/postgres/postgres/blob/REL_18_1/src/backend/access/nbtree/nbtsearch.c#L1831-L1832): "We don't need to visit page to the right when the high key indicates that no more matches will be found there" |
| Model | The first branch has no stored value | nbtsearch.c, [lines 683 to 689](https://github.com/postgres/postgres/blob/REL_18_1/src/backend/access/nbtree/nbtsearch.c#L683-L689) |
| Model | The metapage is not counted | [nbtpage.c, lines 356 to 360](https://github.com/postgres/postgres/blob/REL_18_1/src/backend/access/nbtree/nbtpage.c#L356-L360): the cached copy "normally saves one buffer access per index search" |
| Model | A bitmap scan sorts the locations first | PG `using-explain`: it "sorts the row locations identified by the index into physical order before reading them" |
| Page | A primary key or unique constraint creates an index | PG `indexes-unique`: "PostgreSQL automatically creates a unique index when a unique constraint or primary key is defined" |
| Page | `LIMIT` stops a scan | [nodeLimit.c, lines 153 to 160](https://github.com/postgres/postgres/blob/REL_18_1/src/backend/executor/nodeLimit.c#L153-L160). Run in PostgreSQL: 2 pages instead of 12 for order 125. The model gives 1, so no text may give a number |
| Page | InnoDB | [row0sel.cc, lines 794 to 797](https://github.com/mysql/mysql-server/blob/mysql-8.4.9/storage/innobase/row/row0sel.cc#L794-L797): "Retrieves the clustered index record corresponding to a record in a non-clustered index" |
| Page | Hundreds of entries, two to four levels | Research, calculated for PostgreSQL with 8-byte keys: about 366 entries on a leaf page, 3 levels for a million rows. Measured in SQLite: 3 levels for a million, 4 for 10 million |
| Page | 233,198 and 8 | Research, a run in SQLite 3.49.1: 4 index pages and 4 table pages for the lookup |
| Page | A page may already be in memory | PG `sql-explain`: "A hit means that a read was avoided because the block was found already in cache when needed" |

## Quiz

Two questions for `quiz-banks/database.quiz.json`. The bank has 35 questions and ends at `database-q35`. Both are single-choice and reference `Indexing & Optimization`, an exact label in `moduleNavigation.ts`. They use none of the story's numbers.

**database-q36** (`intermediate`)

- Scenario: "A PostgreSQL table `users` has a B-tree index on `email` only. The query `SELECT name FROM users WHERE email = 'kim@example.com'` uses this index and has just found the email on a leaf page."
- Prompt: "What does the database read next to get the name?"
- Options:
  1. "Nothing more, because the leaf page holds the whole row"
  2. "Every page of the table, from the first to the last"
  3. "The root page of the index again, this time to search for the name"
  4. **"The table page that the index entry points to"** (correct, index 3)
- Explanation: "In PostgreSQL, an index is stored separately from the table. A leaf page holds the email and the location of the row, not the row itself. `name` is not in the index, so the database reads the table page at that location. If the index also held `name`, the query could sometimes be answered from the index alone."
- Tags: `b-tree`, `indexing`, `heap`, `table-page`

**database-q37** (`advanced`)

- Scenario: "A large PostgreSQL table `tickets` has an index on `status`. A query asks for all columns of the tickets with the status `closed`. That is 70% of the rows, and they are spread over all pages of the table. The statistics are up to date. The plan shows a full table scan (`Seq Scan`)."
- Prompt: "What does this plan tell you?"
- Options:
  1. "The index is damaged and has to be built again"
  2. **"Nothing is wrong: for this many scattered rows, reading the whole table can cost less than using the index"** (correct, index 1)
  3. "The query must be rewritten, because a full table scan is always a mistake"
  4. "A B-tree index cannot search for text, so the database ignores it"
- Explanation: "The matching rows are on all pages, so every table page has to be read in any case. Going through the index would add its own pages. For a query that matches only a few rows, the same index can save almost all of the reads. PostgreSQL's documentation shows this with a table of 10,000 rows: a full scan for 7,000 of them, and the index for one."
- Tags: `full-table-scan`, `indexing`, `query-planner`, `selectivity`

## UNSOURCED

- Until the corrections pull request adds the proposed text, beats 2, 3 and 7 to 11 are outside the report. They rest on the runs and on the sources above.
- **The story's 9 index pages in a real PostgreSQL.** They come from the model. The run had one index page. No text may say what the planner would choose for the table in the drawing.
- That these counts do not apply to InnoDB is a conclusion from its source code. Its page counts were not measured.
- How common the wrong ideas under "Aha beats" are. They are not measured.

## Approved decisions

The owner approved these with the spec on 2026-12-28:

1. **Beat 10 has no arrows to the table.** Eight arrows would cross 20 times and run over other pages. Instead, the 8 entries and their 8 pages are marked, and they carry the same page number.
2. **Beat 9 counts the index pages first.** A plain index scan goes back and forth between index and table. The total is 13 in both cases, and this order shows both parts clearly. The caption says that the real order differs.
3. **3D shows up to 19 labels.** Earlier 3D stories had at most nine objects. By calculation, all labels fit, also on a phone, but nobody has seen it yet. The look is decided in the 3D pull request. If it is too crowded there, the page numbers `p1` to `p12` stay only on the pages that are read.
