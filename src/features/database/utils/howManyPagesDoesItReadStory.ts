/**
 * How Many Pages Does It Read?: one beat model, rendered by a 2D (SVG) view and a 3D view.
 * Spec: docs/stories/database/how-many-pages-does-it-read.md
 *
 * A table of 36 rows on 12 pages, and a B-tree index with 9 pages of its own, laid out as
 * PostgreSQL does it. Three queries read some of these pages. Every beat is a full snapshot. The
 * test builds the index from the table, walks it, and compares.
 */

/** 2D always shows the whole drawing; 3D frames the shot. */
export type ShotId = 'overview' | 'table' | 'index' | 'growth';

/** `table.1` to `table.12`, `top`, `middle.1`, `middle.2`, `bottom.1` to `bottom.6`. */
export type PageId = string;

export interface TablePage {
  id: PageId;
  /** Order numbers. */
  rows: number[];
}

export interface Branch {
  /** The first number below this branch. */
  firstKey: number;
  child: PageId;
}

export interface UpperPage {
  id: PageId;
  branches: Branch[];
}

/** A number and the page of its row. It holds nothing else of the row. */
export interface Entry {
  key: number;
  tablePage: PageId;
}

export interface BottomPage {
  id: PageId;
  entries: Entry[];
  next?: PageId;
}

export interface Index {
  top: UpperPage;
  middle: UpperPage[];
  bottom: BottomPage[];
}

/** Pages read in a larger table of the same kind. */
export interface Growth {
  rows: number;
  scan: number;
  lookup: number;
}

export interface Query {
  kind: 'scan' | 'lookup';
  /** The order numbers that the query asks for, both included. */
  from: number;
  to: number;
}

export interface StoryBeat {
  id: string;
  title: string;
  /** Code in a caption stands in backticks. */
  caption: string;
  /** 1-based line in STORY_CODE: the statement that is running. */
  line: number;
  shot: ShotId;
  /** A page (`table.1`), a number on a page (`bottom.5.125`) or a group of bars (`growth.36`). */
  focus: string[];
  /** Empty only on the last beat, which draws no pages. */
  table: TablePage[];
  /** Absent until the index exists. */
  index?: Index;
  query?: Query;
  /** Every page this query has read so far, in the order that the story counts them. */
  read: PageId[];
  /** The page that the last page read leads to, if it has not been read yet. */
  leadsTo?: PageId;
  /** Only on the last beat. */
  growth?: Growth[];
}

/** The whole script. The code panel shows all of it on every beat. */
export const STORY_CODE = `CREATE TABLE orders (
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
WHERE order_no BETWEEN 118 AND 125;`;

const TABLE: TablePage[] = [
  { id: 'table.1', rows: [132, 125, 111] },
  { id: 'table.2', rows: [106, 130, 128] },
  { id: 'table.3', rows: [109, 124, 115] },
  { id: 'table.4', rows: [113, 129, 123] },
  { id: 'table.5', rows: [135, 116, 101] },
  { id: 'table.6', rows: [120, 131, 108] },
  { id: 'table.7', rows: [122, 136, 114] },
  { id: 'table.8', rows: [103, 134, 107] },
  { id: 'table.9', rows: [117, 102, 119] },
  { id: 'table.10', rows: [112, 133, 118] },
  { id: 'table.11', rows: [127, 105, 104] },
  { id: 'table.12', rows: [126, 110, 121] },
];

const INDEX: Index = {
  top: {
    id: 'top',
    branches: [
      { firstKey: 101, child: 'middle.1' },
      { firstKey: 119, child: 'middle.2' },
    ],
  },
  middle: [
    {
      id: 'middle.1',
      branches: [
        { firstKey: 101, child: 'bottom.1' },
        { firstKey: 107, child: 'bottom.2' },
        { firstKey: 113, child: 'bottom.3' },
      ],
    },
    {
      id: 'middle.2',
      branches: [
        { firstKey: 119, child: 'bottom.4' },
        { firstKey: 125, child: 'bottom.5' },
        { firstKey: 131, child: 'bottom.6' },
      ],
    },
  ],
  bottom: [
    {
      id: 'bottom.1',
      entries: [
        { key: 101, tablePage: 'table.5' },
        { key: 102, tablePage: 'table.9' },
        { key: 103, tablePage: 'table.8' },
        { key: 104, tablePage: 'table.11' },
        { key: 105, tablePage: 'table.11' },
        { key: 106, tablePage: 'table.2' },
      ],
      next: 'bottom.2',
    },
    {
      id: 'bottom.2',
      entries: [
        { key: 107, tablePage: 'table.8' },
        { key: 108, tablePage: 'table.6' },
        { key: 109, tablePage: 'table.3' },
        { key: 110, tablePage: 'table.12' },
        { key: 111, tablePage: 'table.1' },
        { key: 112, tablePage: 'table.10' },
      ],
      next: 'bottom.3',
    },
    {
      id: 'bottom.3',
      entries: [
        { key: 113, tablePage: 'table.4' },
        { key: 114, tablePage: 'table.7' },
        { key: 115, tablePage: 'table.3' },
        { key: 116, tablePage: 'table.5' },
        { key: 117, tablePage: 'table.9' },
        { key: 118, tablePage: 'table.10' },
      ],
      next: 'bottom.4',
    },
    {
      id: 'bottom.4',
      entries: [
        { key: 119, tablePage: 'table.9' },
        { key: 120, tablePage: 'table.6' },
        { key: 121, tablePage: 'table.12' },
        { key: 122, tablePage: 'table.7' },
        { key: 123, tablePage: 'table.4' },
        { key: 124, tablePage: 'table.3' },
      ],
      next: 'bottom.5',
    },
    {
      id: 'bottom.5',
      entries: [
        { key: 125, tablePage: 'table.1' },
        { key: 126, tablePage: 'table.12' },
        { key: 127, tablePage: 'table.11' },
        { key: 128, tablePage: 'table.2' },
        { key: 129, tablePage: 'table.4' },
        { key: 130, tablePage: 'table.2' },
      ],
      next: 'bottom.6',
    },
    {
      id: 'bottom.6',
      entries: [
        { key: 131, tablePage: 'table.6' },
        { key: 132, tablePage: 'table.1' },
        { key: 133, tablePage: 'table.10' },
        { key: 134, tablePage: 'table.8' },
        { key: 135, tablePage: 'table.5' },
        { key: 136, tablePage: 'table.7' },
      ],
    },
  ],
};

const INDEX_PAGES: PageId[] = [
  'top',
  'middle.1',
  'middle.2',
  'bottom.1',
  'bottom.2',
  'bottom.3',
  'bottom.4',
  'bottom.5',
  'bottom.6',
];

/** The query for orders 118 to 125: the index pages first, then a table page for each row. */
const RANGE_INDEX_PAGES: PageId[] = ['top', 'middle.1', 'bottom.3', 'bottom.4', 'bottom.5'];
const RANGE_TABLE_PAGES: PageId[] = [
  'table.10',
  'table.9',
  'table.6',
  'table.12',
  'table.7',
  'table.4',
  'table.3',
  'table.1',
];

export const STORY_BEATS: StoryBeat[] = [
  {
    id: 'table-pages',
    title: '36 orders on 12 pages',
    caption:
      'The table `orders` has 36 rows. A database stores a table in pages of a fixed size. Here, each page holds three rows. The numbers are order numbers, and they are in no particular order. How many pages must the database read to find order 125?',
    line: 5,
    shot: 'table',
    focus: TABLE.map((page) => page.id),
    table: TABLE,
    read: [],
  },
  {
    id: 'first-match',
    title: 'Found, but not finished',
    caption:
      'There is no index, so the database reads the table page by page. Page 1 already holds order 125. But nothing says that this is the only row with that number, and the query asks for all matching rows. So the scan goes on.',
    line: 8,
    shot: 'table',
    focus: ['table.1', 'table.1.125'],
    table: TABLE,
    query: { kind: 'scan', from: 125, to: 125 },
    read: ['table.1'],
  },
  {
    id: 'full-scan',
    title: 'Twelve pages for one row',
    caption:
      'The scan has now read all 12 pages and found one row. This is a full table scan. How many pages it reads depends on the size of the table, not on the number of matches. A number that is not in the table would also take 12.',
    line: 8,
    shot: 'table',
    focus: ['table.1.125'],
    table: TABLE,
    query: { kind: 'scan', from: 125, to: 125 },
    read: TABLE.map((page) => page.id),
  },
  {
    id: 'create-index',
    title: 'The index has its own pages',
    caption:
      '`CREATE INDEX` builds a tree with nine pages of its own: one at the top, two in the middle and six at the bottom. The bottom pages hold all 36 order numbers, now sorted. The table has not changed. The same rows are still on the same 12 pages.',
    line: 10,
    shot: 'overview',
    focus: INDEX_PAGES,
    table: TABLE,
    index: INDEX,
    read: [],
  },
  {
    id: 'top-page',
    title: 'Start at the top page',
    caption:
      'The same query again, now with the index. The search starts at the top page. It holds two numbers, 101 and 119. Each is the first number below its branch. 125 is greater than 119, so the search takes the right branch. That is one page read.',
    line: 14,
    shot: 'index',
    focus: ['top.119', 'middle.2'],
    table: TABLE,
    index: INDEX,
    query: { kind: 'lookup', from: 125, to: 125 },
    read: ['top'],
    leadsTo: 'middle.2',
  },
  {
    id: 'middle-page',
    title: 'The middle page leads down',
    caption:
      'This page holds 119, 125 and 131. The branch that starts with 125 leads to the fifth bottom page. The search never reads the pages below the other branches. That is two pages read.',
    line: 14,
    shot: 'index',
    focus: ['middle.2.125', 'bottom.5'],
    table: TABLE,
    index: INDEX,
    query: { kind: 'lookup', from: 125, to: 125 },
    read: ['top', 'middle.2'],
    leadsTo: 'bottom.5',
  },
  {
    id: 'location',
    title: 'A location, not the row',
    caption:
      'This page holds 125, but not the order itself. Next to the number is a location: table page 1. The query also asks for the customer, and that is only in the table. The next number is 126, so there is no second 125. That is three pages read.',
    line: 14,
    shot: 'overview',
    focus: ['bottom.5.125', 'table.1'],
    table: TABLE,
    index: INDEX,
    query: { kind: 'lookup', from: 125, to: 125 },
    read: ['top', 'middle.2', 'bottom.5'],
    leadsTo: 'table.1',
  },
  {
    id: 'fetch-row',
    title: 'Four pages instead of twelve',
    caption:
      'The database reads table page 1 and returns the row. That makes 4 pages: three from the index and one from the table. The full scan read 12 pages for the same row. The index did not hold the row, but it showed which page to read.',
    line: 14,
    shot: 'overview',
    focus: ['table.1', 'table.1.125'],
    table: TABLE,
    index: INDEX,
    query: { kind: 'lookup', from: 125, to: 125 },
    read: ['top', 'middle.2', 'bottom.5', 'table.1'],
  },
  {
    id: 'range',
    title: 'Eight orders, side by side',
    caption:
      'Now the query asks for orders 118 to 125. The search goes down the tree once, to 118. The bottom pages are sorted and linked, so it continues through the next two. We count these 5 index pages first. A plain index scan reads table pages in between, but the total is the same.',
    line: 17,
    shot: 'index',
    focus: ['bottom.3.118', 'bottom.4', 'bottom.5.125'],
    table: TABLE,
    index: INDEX,
    query: { kind: 'lookup', from: 118, to: 125 },
    read: RANGE_INDEX_PAGES,
  },
  {
    id: 'scan-wins',
    title: '13 pages against 12',
    caption:
      'In the table, these 8 rows are on 8 different pages, so 8 more pages are read. That makes 13. A full scan answers the same query with 12. So using an index does not always mean fewer pages. In a real table, the point where a scan wins is different.',
    line: 17,
    shot: 'overview',
    focus: [
      'bottom.3.118',
      'bottom.4.119',
      'bottom.4.120',
      'bottom.4.121',
      'bottom.4.122',
      'bottom.4.123',
      'bottom.4.124',
      'bottom.5.125',
      ...RANGE_TABLE_PAGES,
    ],
    table: TABLE,
    index: INDEX,
    query: { kind: 'lookup', from: 118, to: 125 },
    read: [...RANGE_INDEX_PAGES, ...RANGE_TABLE_PAGES],
  },
  {
    id: 'growth',
    title: 'Three times the rows',
    caption:
      'These numbers are calculated for larger tables of the same kind. With three times the rows, a full scan reads three times as many pages: 12, 36, 108. A lookup of one row reads only one more page each time: 4, 5, 6. So the difference grows with the table.',
    line: 14,
    shot: 'growth',
    focus: ['growth.36', 'growth.108', 'growth.324'],
    table: [],
    read: [],
    growth: [
      { rows: 36, scan: 12, lookup: 4 },
      { rows: 108, scan: 36, lookup: 5 },
      { rows: 324, scan: 108, lookup: 6 },
    ],
  },
];

const ENTRIES_PER_PAGE = 6;
const BRANCHES_PER_PAGE = 3;

/** An index as its levels, the top one first. The last level holds the entries. */
interface Levels {
  upper: UpperPage[][];
  bottom: BottomPage[];
}

const inGroups = <T>(items: T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, i) =>
    items.slice(i * size, (i + 1) * size)
  );

/** Builds from the bottom up, until one page is left. A level is named by its height. */
function buildLevels(table: TablePage[]): Levels {
  const entries = table
    .flatMap(({ id, rows }) => rows.map((key): Entry => ({ key, tablePage: id })))
    .sort((a, b) => a.key - b.key);
  const groups = inGroups(entries, ENTRIES_PER_PAGE);
  const bottom = groups.map((group, i): BottomPage => ({
    id: `level0.${i + 1}`,
    entries: group,
    ...(i < groups.length - 1 ? { next: `level0.${i + 2}` } : {}),
  }));
  const upper: UpperPage[][] = [];
  let below: Branch[] = bottom.map((page) => ({ firstKey: page.entries[0].key, child: page.id }));
  while (below.length > 1) {
    const level = inGroups(below, BRANCHES_PER_PAGE).map((branches, i): UpperPage => ({
      id: `level${upper.length + 1}.${i + 1}`,
      branches,
    }));
    upper.unshift(level);
    below = level.map((page) => ({ firstKey: page.branches[0].firstKey, child: page.id }));
  }
  return { upper, bottom };
}

/** The index of a table that needs three levels, with the names that the story uses. */
export function buildIndex(table: TablePage[]): Index {
  const { upper, bottom } = buildLevels(table);
  if (upper.length !== 2) throw new Error('The story’s index has three levels');
  const name = (id: PageId) =>
    id.startsWith('level0') ? id.replace('level0', 'bottom') : id.replace('level1', 'middle');
  const renamed = (page: UpperPage): UpperPage => ({
    id: name(page.id),
    branches: page.branches.map(({ firstKey, child }) => ({ firstKey, child: name(child) })),
  });
  return {
    top: { ...renamed(upper[0][0]), id: 'top' },
    middle: upper[1].map(renamed),
    bottom: bottom.map(({ id, entries, next }) => ({
      id: name(id),
      entries,
      ...(next ? { next: name(next) } : {}),
    })),
  };
}

/**
 * The index pages that a search reads for the numbers `from` to `to`, and what it finds.
 *
 * Down: the last branch whose first number is not greater than `from`. Along: the next bottom
 * page, unless it starts above `to`. A real page stores that limit itself, as its high key, so
 * looking costs no extra page.
 */
function search({ upper, bottom }: Levels, from: number, to: number) {
  const read: PageId[] = [];
  let id = (upper[0]?.[0] ?? bottom[0]).id;
  for (const level of upper) {
    const page = level.find((p) => p.id === id)!;
    read.push(page.id);
    const branch = page.branches.filter((b) => b.firstKey <= from).pop() ?? page.branches[0];
    id = branch.child;
  }
  const found: Entry[] = [];
  let page = bottom.find((p) => p.id === id);
  while (page) {
    read.push(page.id);
    found.push(...page.entries.filter(({ key }) => key >= from && key <= to));
    const next: BottomPage | undefined = bottom.find((p) => p.id === page!.next);
    page = next && next.entries[0].key <= to ? next : undefined;
  }
  return { read, found };
}

/** The pages of a full scan: all of the table, in order. */
export const scanPages = (beat: StoryBeat): PageId[] => beat.table.map((page) => page.id);

/** The pages of a lookup: the index pages first, then one table page for each match. */
export function lookupPages(beat: StoryBeat, from: number, to: number): PageId[] {
  if (!beat.index) return [];
  const { top, middle, bottom } = beat.index;
  const { read, found } = search({ upper: [[top], middle], bottom }, from, to);
  return [...read, ...found.map((entry) => entry.tablePage)];
}

/** A table of the story's kind: three rows on a page, in no particular order. */
function tableOf(rows: number): TablePage[] {
  // 25 shares no factor with 36, 108 or 324, so every number comes once
  const keys = Array.from({ length: rows }, (_, i) => 101 + ((i * 25 + 31) % rows));
  return inGroups(keys, 3).map((page, i) => ({ id: `table.${i + 1}`, rows: page }));
}

/** Builds a table with this many rows and its index, and counts the pages for every number. */
export function growthFor(rows: number): Growth & { lookups: number[] } {
  const table = tableOf(rows);
  const levels = buildLevels(table);
  const lookups = table
    .flatMap((page) => page.rows)
    .map((key) => {
      const { read, found } = search(levels, key, key);
      return read.length + found.length;
    });
  return { rows, scan: table.length, lookup: Math.max(...lookups), lookups };
}

/** The table page that holds a number. */
export const tablePageOf = (beat: StoryBeat, key: number): PageId | undefined =>
  beat.table.find((page) => page.rows.includes(key))?.id;

export const isIndexPage = (id: PageId): boolean => !id.startsWith('table.');

/** All index pages of a beat, top page first. */
export const indexPagesOf = (beat: StoryBeat): (UpperPage | BottomPage)[] =>
  beat.index ? [beat.index.top, ...beat.index.middle, ...beat.index.bottom] : [];

const inQuery = (beat: StoryBeat, key: number) =>
  beat.query !== undefined && key >= beat.query.from && key <= beat.query.to;

/** The matching rows on the table pages that have been read, in number order. */
export const matchesOnReadPages = (beat: StoryBeat): number[] =>
  beat.table
    .filter((page) => beat.read.includes(page.id))
    .flatMap((page) => page.rows.filter((key) => inQuery(beat, key)))
    .sort((a, b) => a - b);

export interface PageLink {
  id: string;
  from: PageId;
  to: PageId;
  /** From an upper page to a branch, along the bottom, or from an entry to the table. */
  kind: 'branch' | 'next' | 'row';
  /** For a branch: its number on the upper page. For a row: the entry's number. */
  key?: number;
  /** The search went this way, or goes there next. */
  followed: boolean;
  /** False while the page it leads to has not been read. */
  arrived: boolean;
}

/**
 * The arrows of a beat: every branch of the index, the bottom pages that the search went along,
 * and the way to the row of a lookup of one number. A range has no arrows to the table: they
 * would cross each other and run over other pages.
 */
export function pathLinks(beat: StoryBeat): PageLink[] {
  if (!beat.index) return [];
  const { top, middle, bottom } = beat.index;
  const isRead = (id: PageId) => beat.read.includes(id);
  const goesTo = (id: PageId) => isRead(id) || beat.leadsTo === id;
  // Along the bottom, a page is reached from its neighbour and not from the page above it
  const alongBottom = bottom.filter((page) => page.next && isRead(page.id) && isRead(page.next));
  const fromNeighbour = new Set(alongBottom.map((page) => page.next));
  const branches = [top, ...middle].flatMap((page) =>
    page.branches.map(({ firstKey, child }): PageLink => ({
      id: `${page.id}.${firstKey}`,
      from: page.id,
      to: child,
      kind: 'branch',
      key: firstKey,
      followed: isRead(page.id) && goesTo(child) && !fromNeighbour.has(child),
      arrived: isRead(child),
    }))
  );
  const along = alongBottom.map(({ id, next }): PageLink => ({
    id: `${id}.next`,
    from: id,
    to: next!,
    kind: 'next',
    followed: true,
    arrived: true,
  }));
  const rows = bottom.flatMap((page) =>
    !isRead(page.id) || !beat.query || beat.query.from !== beat.query.to
      ? []
      : page.entries
          .filter(({ key, tablePage }) => inQuery(beat, key) && goesTo(tablePage))
          .map(({ key, tablePage }): PageLink => ({
            id: `${page.id}.${key}`,
            from: page.id,
            to: tablePage,
            kind: 'row',
            key,
            followed: true,
            arrived: isRead(tablePage),
          }))
  );
  return [...branches, ...along, ...rows];
}

/** The two lines of the counter, on every beat that draws pages. */
export const counterText = (beat: StoryBeat): [string, string] => [
  `pages read: ${beat.read.length}`,
  `full scan: ${scanPages(beat).length}`,
];

/** `table.10` as the drawing writes it: `page 10`. */
export const pageNumber = (id: PageId): string => id.split('.')[1];

export const isFocused = (beat: StoryBeat, key: string): boolean => beat.focus.includes(key);
