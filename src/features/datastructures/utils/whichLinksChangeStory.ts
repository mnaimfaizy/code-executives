/**
 * Which Links Change?: one beat model, rendered by a 2D (SVG) view only.
 * Spec: docs/stories/datastructures/which-links-change.md
 *
 * One key is inserted into a binary search tree and three are deleted. Every beat is a full
 * snapshot: `root`, both slots of every node, and the code's variables, taken after the beat's
 * line has run. The test runs STORY_CODE and compares.
 */

/** 2D only, and the whole drawing always shows: a shot only says where to look. */
export type ShotId = 'overview' | 'left-side' | 'right-side';
export type Key = 10 | 20 | 30 | 40 | 50 | 55 | 60 | 70;
export type Side = 'left' | 'right';
export type VariableName = 'parent' | 'node' | 'added' | 'successor' | 'successorParent';

export interface TreeNode {
  key: Key;
  left: Key | null;
  right: Key | null;
  /** The row it is drawn in, or `aside` for the deleted node. The column comes from the key. */
  row: 0 | 1 | 2 | 3 | 'aside';
}

export interface StoryBeat {
  id: string;
  title: string;
  /** Code in a caption or title stands in backticks. */
  caption: string;
  /** 1-based line in STORY_CODE. */
  line: number;
  shot: ShotId;
  /** The call that is running. Absent on beat 1. */
  call?: string;
  root: Key;
  nodes: TreeNode[];
  /** Only the variables that exist at this line. */
  variables: Partial<Record<VariableName, Key | null>>;
  /** `root`, a node (`50`), a slot (`50.right`) or a variable (`successor`). */
  focus: string[];
}

/** The whole program. The Playground example is this same string. */
export const STORY_CODE = `let root = null;

function insert(key) {
  let parent = null, node = root;
  while (node) {
    parent = node;
    node = key < node.key ? node.left : node.right;
  }
  const added = { key, left: null, right: null };
  if (!parent) root = added;
  else if (key < parent.key) parent.left = added;
  else parent.right = added;
}

function relink(parent, oldNode, newNode) {
  if (!parent) root = newNode;
  else if (parent.left === oldNode) parent.left = newNode;
  else parent.right = newNode;
}

function remove(key) {
  let parent = null, node = root;
  while (node && node.key !== key) {
    parent = node;
    node = key < node.key ? node.left : node.right;
  }
  if (!node) return;
  if (!node.left || !node.right) {
    relink(parent, node, node.left ?? node.right);
    return;
  }
  let successor = node.right, successorParent = node;
  while (successor.left) {
    successorParent = successor;
    successor = successor.left;
  }
  if (successorParent !== node) {
    successorParent.left = successor.right;
    successor.right = node.right;
  }
  successor.left = node.left;
  relink(parent, node, successor);
}

for (const key of [40, 20, 60, 10, 30, 50, 70]) insert(key);
insert(55);
remove(10);
remove(20);
remove(40);`;

/** The part of the program that the code panel shows. */
export interface Excerpt {
  /** First and last line, both 1-based and included. */
  from: number;
  to: number;
}

const EXCERPTS: Excerpt[] = [
  { from: 45, to: 49 },
  { from: 3, to: 13 },
  { from: 15, to: 31 },
  { from: 32, to: 43 },
];

/** The part of the program that holds this beat's line. */
export const excerptFor = (beat: Pick<StoryBeat, 'line'>): Excerpt =>
  EXCERPTS.find(({ from, to }) => beat.line >= from && beat.line <= to)!;

/** Lines of the longest excerpt: the panel keeps this height, so the drawing never jumps. */
export const EXCERPT_LINES = Math.max(...EXCERPTS.map(({ from, to }) => to - from + 1));

const node = (key: Key, left: Key | null, right: Key | null, row: TreeNode['row']): TreeNode => ({
  key,
  left,
  right,
  row,
});

/** The tree after each change. On beats 8 to 10 the rows are still those of beat 7. */
const TREES = {
  start: [
    node(40, 20, 60, 0),
    node(20, 10, 30, 1),
    node(60, 50, 70, 1),
    node(10, null, null, 2),
    node(30, null, null, 2),
    node(50, null, null, 2),
    node(70, null, null, 2),
  ],
  inserted: [
    node(40, 20, 60, 0),
    node(20, 10, 30, 1),
    node(60, 50, 70, 1),
    node(10, null, null, 2),
    node(30, null, null, 2),
    node(50, null, 55, 2),
    node(70, null, null, 2),
    node(55, null, null, 3),
  ],
  without10: [
    node(40, 20, 60, 0),
    node(20, null, 30, 1),
    node(60, 50, 70, 1),
    node(30, null, null, 2),
    node(50, null, 55, 2),
    node(70, null, null, 2),
    node(55, null, null, 3),
    node(10, null, null, 'aside'),
  ],
  without20: [
    node(40, 30, 60, 0),
    node(30, null, null, 1),
    node(60, 50, 70, 1),
    node(50, null, 55, 2),
    node(70, null, null, 2),
    node(55, null, null, 3),
    node(20, null, 30, 'aside'),
  ],
  twoChildren: [
    node(40, 30, 60, 0),
    node(30, null, null, 1),
    node(60, 50, 70, 1),
    node(50, null, 55, 2),
    node(70, null, null, 2),
    node(55, null, null, 3),
  ],
  linked55: [
    node(40, 30, 60, 0),
    node(30, null, null, 1),
    node(60, 55, 70, 1),
    node(50, null, 55, 2),
    node(70, null, null, 2),
    node(55, null, null, 3),
  ],
  linkedRight: [
    node(40, 30, 60, 0),
    node(30, null, null, 1),
    node(60, 55, 70, 1),
    node(50, null, 60, 2),
    node(70, null, null, 2),
    node(55, null, null, 3),
  ],
  linkedLeft: [
    node(40, 30, 60, 0),
    node(30, null, null, 1),
    node(60, 55, 70, 1),
    node(50, 30, 60, 2),
    node(70, null, null, 2),
    node(55, null, null, 3),
  ],
  done: [
    node(50, 30, 60, 0),
    node(30, null, null, 1),
    node(60, 55, 70, 1),
    node(55, null, null, 2),
    node(70, null, null, 2),
    node(40, 30, 60, 'aside'),
  ],
} satisfies Record<string, TreeNode[]>;

/** `remove(40)` from the moment its successor is found: no variable changes after that. */
const SUCCESSOR: StoryBeat['variables'] = {
  parent: null,
  node: 40,
  successor: 50,
  successorParent: 60,
};

export const STORY_BEATS: StoryBeat[] = [
  {
    id: 'starting-tree',
    title: 'A tree with seven keys',
    caption:
      '`root` links to 40. Each node has a key and two slots, `left` and `right`. A slot links to another node or holds `null`. Everything to the left of a node is smaller, and everything to the right is larger. We will insert one key and then delete three. Which links change?',
    line: 45,
    shot: 'overview',
    root: 40,
    nodes: TREES.start,
    variables: {},
    focus: ['root', '40', '10.left', '10.right'],
  },
  {
    id: 'search-ends',
    title: 'The search ends at an empty slot',
    caption:
      '55 is larger than 40, so the search goes right to 60. It is smaller than 60, so left to 50. It is larger than 50, so right again, but `50.right` is `null`. The loop ends with `parent` at 50 and `node` at `null`. No link has changed yet.',
    line: 5,
    shot: 'right-side',
    call: 'insert(55)',
    root: 40,
    nodes: TREES.start,
    variables: { parent: 50, node: null },
    focus: ['40.right', '60.left', '50.right', 'parent'],
  },
  {
    id: 'insert-one-link',
    title: 'One existing link changes',
    caption:
      'The code makes a node for 55 with two empty slots. Then `50.right` changes from `null` to 55. That is the only existing link that changes. No other node is touched, because a new node always goes where the search ended.',
    line: 12,
    shot: 'right-side',
    call: 'insert(55)',
    root: 40,
    nodes: TREES.inserted,
    variables: { parent: 50, node: null, added: 55 },
    focus: ['50.right', '55', 'added'],
  },
  {
    id: 'delete-no-children',
    title: 'Delete 10, a node without children',
    caption:
      'The search stops with `node` at 10 and `parent` at 20. 10 has no children, so `node.left ?? node.right` is `null`, and `relink` puts that into `20.left`. One link changes. Nothing in the tree links to 10 any more, so 10 is no longer part of it.',
    line: 29,
    shot: 'left-side',
    call: 'remove(10)',
    root: 40,
    nodes: TREES.without10,
    variables: { parent: 20, node: 10 },
    focus: ['20.left', '10', 'parent'],
  },
  {
    id: 'delete-one-child',
    title: 'Delete 20, a node with one child',
    caption:
      'The same line runs again. 20 has one child, 30, so `40.left` now links to 30 instead of 20. Again, one link changes. 30 is drawn one level higher, but its own slots are the same. If it had children, they would still be linked to it.',
    line: 29,
    shot: 'left-side',
    call: 'remove(20)',
    root: 40,
    nodes: TREES.without20,
    variables: { parent: 40, node: 20 },
    focus: ['40.left', '30', '20', 'parent'],
  },
  {
    id: 'two-children',
    title: '40 has two children',
    caption:
      'Now delete 40. Until now, one link was enough: it changed to the deleted node’s only child, or to `null`. But 40 has two children, 30 and 60, and `root` can link to only one node. The condition on this line is false, so the code goes on to its second part.',
    line: 28,
    shot: 'overview',
    call: 'remove(40)',
    root: 40,
    nodes: TREES.twoChildren,
    variables: { parent: null, node: 40 },
    focus: ['root', '40.left', '40.right', 'node'],
  },
  {
    id: 'find-successor',
    title: '50 will take the place of 40',
    caption:
      'Go right once, to 60. Then go left as far as possible, to 50. That is the smallest key on the right side of 40, so it is the next larger key. 50 can’t have a left child, or the search would have gone on. Such a node is easy to take out.',
    line: 33,
    shot: 'right-side',
    call: 'remove(40)',
    root: 40,
    nodes: TREES.twoChildren,
    variables: SUCCESSOR,
    focus: ['50', '50.left', 'successor', 'successorParent'],
  },
  {
    id: 'successor-leaves',
    title: 'First, 60 links to 55',
    caption:
      '50 has one child, 55, so this works like deleting 20: `60.left` changes from 50 to 55. For now, nothing in the tree links to 50. The variable `successor` still points to it, so the code can use it on the next lines.',
    line: 38,
    shot: 'right-side',
    call: 'remove(40)',
    root: 40,
    nodes: TREES.linked55,
    variables: SUCCESSOR,
    focus: ['60.left', '55', '50', 'successor'],
  },
  {
    id: 'right-side-linked',
    title: '50 gets the right side of 40',
    caption:
      '`50.right` changes from 55 to 60. 55 is still in the tree: it is the left child of 60 now. For the moment, `40.right` links to 60 too. The code reads the slots of 40, but it never changes them.',
    line: 39,
    shot: 'right-side',
    call: 'remove(40)',
    root: 40,
    nodes: TREES.linkedRight,
    variables: SUCCESSOR,
    focus: ['50.right', '60', 'successor'],
  },
  {
    id: 'left-side-linked',
    title: '50 gets the left side of 40',
    caption:
      '`50.left` was empty. Now it changes from `null` to 30, the node that `40.left` links to. So 50 has the same two children as 40. One link is still missing: `root` links to 40, and nothing in the tree links to 50.',
    line: 41,
    shot: 'overview',
    call: 'remove(40)',
    root: 40,
    nodes: TREES.linkedLeft,
    variables: SUCCESSOR,
    focus: ['50.left', '30', 'successor'],
  },
  {
    id: 'root-to-successor',
    title: '`root` links to 50 now',
    caption:
      'The last change: `root` links to 50 instead of 40. Nothing in the tree links to 40 any more, although its own slots still hold 30 and 60. The keys are still in order: 30, 50, 55, 60, 70. Four links changed, and 30, 60 and 70 stayed where they were.',
    line: 42,
    shot: 'overview',
    call: 'remove(40)',
    root: 50,
    nodes: TREES.done,
    variables: SUCCESSOR,
    focus: ['root', '50', '40'],
  },
];

const SIDES: readonly Side[] = ['left', 'right'];

const nodeOf = (beat: StoryBeat, key: Key): TreeNode | undefined =>
  beat.nodes.find((n) => n.key === key);

/** Every key's fixed column: key order, left to right. */
const COLUMNS: readonly Key[] = [10, 20, 30, 40, 50, 55, 60, 70];
export const columnOf = (key: Key): number => COLUMNS.indexOf(key);

/** The level that the links give each key; a key that `root` does not lead to is not in it. */
function levels(beat: StoryBeat): Map<Key, number> {
  const found = new Map<Key, number>();
  const visit = (key: Key | null, level: number) => {
    const at = key === null ? undefined : nodeOf(beat, key);
    if (!at || found.has(at.key)) return;
    found.set(at.key, level);
    visit(at.left, level + 1);
    visit(at.right, level + 1);
  };
  visit(beat.root, 0);
  return found;
}

/** The keys that `root` leads to. */
export const inTree = (beat: StoryBeat): Key[] => [...levels(beat).keys()];
export const isInTree = (beat: StoryBeat, key: Key): boolean => levels(beat).has(key);
/** The level that the links give, or undefined outside the tree. */
export const levelOf = (beat: StoryBeat, key: Key): number | undefined => levels(beat).get(key);

/** The keys in the tree, in in-order. */
export function inOrder(beat: StoryBeat): Key[] {
  const visit = (key: Key | null): Key[] => {
    const at = key === null ? undefined : nodeOf(beat, key);
    return at ? [...visit(at.left), at.key, ...visit(at.right)] : [];
  };
  return visit(beat.root);
}

/** `root`, or a slot such as `50.right`. */
export type LinkId = 'root' | `${Key}.${Side}`;

export interface Link {
  id: LinkId;
  to: Key | null;
}

/** `root` and every node's two slots, empty ones and a deleted node's included. */
export const allLinks = (beat: StoryBeat): Link[] => [
  { id: 'root', to: beat.root },
  ...beat.nodes.flatMap((n) =>
    SIDES.map((side): Link => ({ id: `${n.key}.${side}`, to: n[side] }))
  ),
];

/** The slots in the tree, and `root`, that link to this node. */
export const linksTo = (beat: StoryBeat, key: Key): LinkId[] =>
  allLinks(beat)
    .filter(({ id, to }) => {
      if (to !== key) return false;
      return id === 'root' || isInTree(beat, Number(id.split('.')[0]) as Key);
    })
    .map(({ id }) => id);

export interface LinkChange {
  id: LinkId;
  from: Key | null;
  to: Key | null;
}

/**
 * The links that differ from the beat before. The slots of a node that has just been made are
 * not changes: they did not exist.
 */
export function changedLinks(index: number): LinkChange[] {
  if (index === 0) return [];
  const before = new Map(allLinks(STORY_BEATS[index - 1]).map(({ id, to }) => [id, to]));
  return allLinks(STORY_BEATS[index]).flatMap(({ id, to }) => {
    const from = before.get(id);
    return from === undefined || from === to ? [] : [{ id, from, to }];
  });
}

/** The change line, for example `60.left: 50 → 55`. Undefined when no link has changed. */
export function changeText(index: number): string | undefined {
  const [change] = changedLinks(index);
  return change && `${change.id}: ${change.from} → ${change.to}`;
}

/** Right once, then left as far as possible. */
export function successorOf(beat: StoryBeat, key: Key): Key | undefined {
  let next = nodeOf(beat, key)?.right ?? null;
  while (next !== null) {
    const { left }: TreeNode = nodeOf(beat, next)!;
    if (left === null) return next;
    next = left;
  }
  return undefined;
}

/** Nodes still stand where their old links put them, until the operation has finished. */
export const rowsWait = (beat: StoryBeat): boolean =>
  beat.nodes.some((n) => n.row !== 'aside' && levelOf(beat, n.key) !== n.row);

/** Not in the tree for the moment, and not deleted either: the successor on its way. */
export const isDetached = (beat: StoryBeat, key: Key): boolean =>
  !isInTree(beat, key) && nodeOf(beat, key)?.row !== 'aside';

export const isFocused = (beat: StoryBeat, key: string): boolean => beat.focus.includes(key);
