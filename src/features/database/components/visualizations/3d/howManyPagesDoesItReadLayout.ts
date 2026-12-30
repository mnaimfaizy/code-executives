/**
 * Where the How Many Pages Does It Read? 3D scene puts things, and what its labels say. Pure
 * data: no React, no three.js, so the tests can check that no label covers another.
 *
 * The table lies on the floor. The levels of the index stand above it, so a lookup comes down
 * and a scan stays on the floor. World units: x to the right, y up, z to the viewer.
 */
import type { Box3, V3 } from '../../../../../shared/components/viz/viewerCamera';
import {
  indexPagesOf,
  isFocused,
  matchesOnReadPages,
  pageNumber,
  pathLinks,
  type PageId,
  type PageLink,
  type ShotId,
  type StoryBeat,
} from '../../../utils/howManyPagesDoesItReadStory';

const COLUMN = 1.1;
const ROW_Z = 1.35;
const columnX = (column: number) => (column - 2.5) * COLUMN;

export const PAGE_SIZE: Record<'table' | 'bottom' | 'middle' | 'top', V3> = {
  table: [0.96, 0.12, 2.3],
  bottom: [0.96, 0.24, 0.7],
  middle: [1.6, 0.24, 0.7],
  top: [1.4, 0.24, 0.7],
};

type PageKind = keyof typeof PAGE_SIZE;
const kindOf = (id: PageId) => id.split('.')[0] as PageKind;

export const pageSize = (id: PageId): V3 => PAGE_SIZE[kindOf(id)];

/** Centre of a page's base. */
export function pagePos(id: PageId): V3 {
  const i = id === 'top' ? 0 : Number(pageNumber(id)) - 1;
  switch (kindOf(id)) {
    case 'top':
      return [0, 6.2, 0];
    case 'middle':
      // Above the second and the fifth column
      return [columnX(1 + 3 * i), 4.7, 0];
    case 'bottom':
      return [columnX(i), 3.2, 0];
    case 'table':
      return [columnX(i % 6), 0, i < 6 ? -ROW_Z : ROW_Z];
  }
}

export function pageBox(id: PageId): Box3 {
  const [x, y, z] = pagePos(id);
  const [w, h, d] = pageSize(id);
  return [
    [x - w / 2, y, z - d / 2],
    [x + w / 2, y + h, z + d / 2],
  ];
}

/** The floor under the table. */
export const FLOOR: Box3 = [
  [-3.5, -0.06, -2.8],
  [3.5, 0, 2.8],
];

// ---- The last beat: bars on the floor -------------------------------------------------

/** The longest bar, for the most pages. */
const BAR_FULL = 6.4;
const BAR_LEFT = -BAR_FULL / 2;
const BAR_H = 0.22;
const BAR_D = 0.42;
const GROUP_Z = 1.95;

export interface Bar {
  id: string;
  kind: 'scan' | 'lookup';
  box: Box3;
}

export function barsOf(beat: StoryBeat): Bar[] {
  const growth = beat.growth ?? [];
  const most = Math.max(...growth.map((g) => g.scan));
  return growth.flatMap(({ rows, scan, lookup }, i) =>
    (
      [
        ['scan', scan],
        ['lookup', lookup],
      ] as const
    ).map(([kind, pages], j): Bar => {
      const z = (i - 1) * GROUP_Z + j * (BAR_D + 0.08);
      return {
        id: `growth.${rows}.${kind}`,
        kind,
        box: [
          [BAR_LEFT, 0, z],
          [BAR_LEFT + (BAR_FULL * pages) / most, BAR_H, z + BAR_D],
        ],
      };
    })
  );
}

// ---- Labels ---------------------------------------------------------------------------

export interface LabelLine {
  text: string;
  /** What the beat is about: bold, on amber. */
  strong: boolean;
}

export interface SceneLabel {
  id: string;
  position: V3;
  /** Which part of the card stands on its point. */
  anchor: 'centre' | 'above';
  lines: LabelLine[];
  focused: boolean;
}

const plain = (text: string): LabelLine => ({ text, strong: false });

function tableLabel(beat: StoryBeat, id: PageId): SceneLabel {
  const [x, y, z] = pagePos(id);
  const read = beat.read.includes(id);
  const page = beat.table.find((p) => p.id === id)!;
  const found = matchesOnReadPages(beat);
  // For the range, a page shows only the number that was asked for
  const numbers = !read
    ? []
    : beat.query && beat.query.from !== beat.query.to
      ? page.rows.filter((key) => found.includes(key))
      : page.rows;
  return {
    id,
    position: [x, y + pageSize(id)[1], z],
    anchor: 'centre',
    lines: [
      plain(`p${pageNumber(id)}`),
      ...numbers.map((key) => ({ text: String(key), strong: found.includes(key) })),
    ],
    focused: isFocused(beat, id),
  };
}

/** What a bottom page that has been read shows of its entries: the ones that were asked for. */
function bottomText(beat: StoryBeat, id: PageId): string | undefined {
  const page = beat.index!.bottom.find((p) => p.id === id)!;
  const { from, to } = beat.query!;
  const keys = page.entries.filter(({ key }) => key >= from && key <= to);
  if (keys.length === 0) return undefined;
  if (from === to) return `${keys[0].key} p${pageNumber(keys[0].tablePage)}`;
  return keys.length === 1 ? `${keys[0].key}` : `${keys[0].key}–${keys[keys.length - 1].key}`;
}

/** The labels of a beat, in the shot that it is seen in. */
export function labelsOf(beat: StoryBeat): SceneLabel[] {
  if (beat.growth)
    return beat.growth.map(({ rows, scan, lookup }, i) => ({
      id: `growth.${rows}`,
      position: [BAR_LEFT, BAR_H, (i - 1) * GROUP_Z - 0.1],
      anchor: 'above',
      lines: [plain(`${rows} rows: scan ${scan}, lookup ${lookup}`)],
      focused: false,
    }));

  const table = beat.shot === 'index' ? [] : beat.table.map((page) => tableLabel(beat, page.id));
  const index = indexPagesOf(beat).flatMap((page): SceneLabel[] => {
    if (!beat.read.includes(page.id)) return [];
    const text =
      'entries' in page
        ? bottomText(beat, page.id)
        : page.branches.map((branch) => branch.firstKey).join(' ');
    if (!text) return [];
    const [x, y, z] = pagePos(page.id);
    const [, h, d] = pageSize(page.id);
    return [
      {
        id: page.id,
        position: [x, y + h / 2 + ('entries' in page ? LABEL_UP : 0), z + d / 2],
        anchor: 'centre',
        lines: [{ text, strong: 'entries' in page }],
        focused: isFocused(beat, page.id),
      },
    ];
  });
  return [...index, ...table];
}

export interface RegionCaption {
  id: 'INDEX' | 'TABLE';
  position: V3;
}

/** The names of the two parts, each only in a shot that shows its labels. */
export function captionsOf(beat: StoryBeat): RegionCaption[] {
  if (beat.growth) return [];
  return [
    ...(beat.index && beat.shot !== 'table'
      ? [{ id: 'INDEX', position: [columnX(0) - 0.48, 3.1, 0.35] } as RegionCaption]
      : []),
    ...(beat.shot !== 'index'
      ? [{ id: 'TABLE', position: [columnX(0) - 0.48, 0, ROW_Z + 1.2] } as RegionCaption]
      : []),
  ];
}

// ---- Links ----------------------------------------------------------------------------

/** The head of an arrow: on the way that the search went, and on a branch it did not take. */
export const HEAD = { radius: 0.09, length: 0.24 };
export const SMALL_HEAD = { radius: 0.05, length: 0.14 };

export interface SceneLink {
  link: PageLink;
  start: V3;
  mid: V3;
  end: V3;
}

/** On a phone, the label of a bottom page is higher than the page. It stands a little up, */
const LABEL_UP = 0.08;
/** and the arrows under the pages stay this far below them, so that it covers no arrowhead. */
const UNDER_LABEL = 0.32;
/** How far below its two ends an arrow between bottom pages hangs. */
const HANG = 0.5;

const middle = (a: V3, b: V3): V3 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];

/** The branches and the way that the search went, as lines from page to page. */
export function linksOf(beat: StoryBeat): SceneLink[] {
  return pathLinks(beat).map((link): SceneLink => {
    const from = pagePos(link.from);
    const to = pagePos(link.to);
    const [w] = pageSize(link.from);
    if (link.kind === 'next') {
      // Under the two pages, which stand close together, and clear of their labels
      const start: V3 = [from[0] + w * 0.3, from[1] - UNDER_LABEL, 0.2];
      const end: V3 = [to[0] - w * 0.3, to[1] - UNDER_LABEL, 0.2];
      const [x, y, z] = middle(start, end);
      // The curve goes half of the way to its middle point
      return { link, start, mid: [x, y - 2 * HANG, z], end };
    }
    if (link.kind === 'row') {
      // To the back edge of the table page, clear of its label and of the page beside it
      const [pw, ph] = pageSize(link.to);
      const side = Math.sign(from[0] - to[0]) || 1;
      const start: V3 = [from[0], from[1], 0];
      const end: V3 = [to[0] + side * pw * 0.46, to[1] + ph + 0.05, to[2] - 0.75];
      return { link, start, mid: middle(start, end), end };
    }
    const upper = [...(beat.index ? [beat.index.top, ...beat.index.middle] : [])].find(
      (page) => page.id === link.from
    )!;
    const i = upper.branches.findIndex((branch) => branch.child === link.to);
    const start: V3 = [from[0] + w * ((i + 0.5) / upper.branches.length - 0.5), from[1], from[2]];
    const end: V3 = [to[0], to[1] + pageSize(link.to)[1] + 0.02, to[2]];
    return { link, start, mid: middle(start, end), end };
  });
}

// ---- Shots ----------------------------------------------------------------------------

/** The camera's direction for the isometric preset: more from the front than the kit's own. */
export const ISO: V3 = [1.2, 9, 11];

/** Height (px) that every shot keeps free at the top for the counter. */
export const COUNTER_ROOM = 62;

const TABLE_BOXES = Array.from({ length: 12 }, (_, i) => pageBox(`table.${i + 1}`));
const INDEX_BOXES = [
  'top',
  'middle.1',
  'middle.2',
  ...Array.from({ length: 6 }, (_, i) => `bottom.${i + 1}`),
].map(pageBox);
/** The room for the arrows between the bottom pages, which hang below the index. */
const NEXT_ARROWS: Box3 = [
  [columnX(0), pagePos('bottom.1')[1] - UNDER_LABEL - HANG, 0.2],
  [columnX(5), pagePos('bottom.1')[1], 0.2],
];

const SIDES = { left: 14, right: 10 };

/** What each shot frames, and the room (px) around it. `StoryCamera` adds the toolbar's. */
export const SHOTS: Record<
  ShotId,
  { boxes: Box3[]; pad: { left: number; right: number; top: number; bottom: number } }
> = {
  overview: {
    boxes: [...INDEX_BOXES, ...TABLE_BOXES],
    pad: { ...SIDES, top: COUNTER_ROOM, bottom: 24 },
  },
  table: { boxes: TABLE_BOXES, pad: { ...SIDES, top: COUNTER_ROOM, bottom: 28 } },
  index: { boxes: [...INDEX_BOXES, NEXT_ARROWS], pad: { ...SIDES, top: COUNTER_ROOM, bottom: 24 } },
  growth: {
    boxes: [
      [
        [BAR_LEFT, 0, -GROUP_Z - 0.6],
        [-BAR_LEFT, BAR_H, GROUP_Z + 2 * BAR_D + 0.1],
      ],
    ],
    pad: { ...SIDES, top: COUNTER_ROOM, bottom: 24 },
  },
};

/** Everything that can be drawn: panning stays inside it. */
export const SCENE_BOXES: Box3[] = [FLOOR, ...INDEX_BOXES];
