/**
 * What Does a Commit Write?: which objects Git writes for a one-line change, and which it uses
 * again. One beat model, drawn by the 2D view.
 * Spec: docs/stories/git/what-does-a-commit-write.md
 */

export type ShotId = 'overview' | 'files' | 'src-line' | 'second' | 'shared' | 'first' | 'blobs';
export type FileId = 'file-app' | 'file-guide';
export type BlobId = 'guide-blob' | 'app-blob-1' | 'app-blob-2';
export type TreeId = 'docs-tree' | 'src-tree-1' | 'src-tree-2' | 'top-tree-1' | 'top-tree-2';
export type CommitId = 'commit-1' | 'commit-2';
export type ObjectId = BlobId | TreeId | CommitId;

export interface Cell {
  col: number;
  row: number;
}

export interface ProjectFile {
  id: FileId;
  path: string;
  lines: string[];
  cell: Cell;
}

/** Holds content only. There is no field for a name, because a blob has none. */
export interface Blob {
  kind: 'blob';
  id: BlobId;
  /** First 7 characters of the real id. */
  gitId: string;
  lines: string[];
  cell: Cell;
}

export interface TreeEntry {
  name: string;
  target: BlobId | TreeId;
}

export interface Tree {
  kind: 'tree';
  id: TreeId;
  gitId: string;
  entries: TreeEntry[];
  cell: Cell;
}

/** Has no gitId on purpose: a commit's id depends on the author and the time. */
export interface Commit {
  kind: 'commit';
  id: CommitId;
  message: string;
  tree: TreeId;
  parent?: CommitId;
  cell: Cell;
}

export type GitObject = Blob | Tree | Commit;

export interface StoryBeat {
  id: string;
  title: string;
  caption: string;
  line: number;
  shot: ShotId;
  /** Always both. */
  files: ProjectFile[];
  objects: GitObject[];
  /** What the command printed. On beat 10, from the diff on. */
  output?: string;
  /** Beat 8 only: tag what both commits use. */
  marksShared?: true;
  /** File and object ids, and `<owner>.<slot>`: `lines`, an entry's name, `tree`, `parent`. */
  focus: string[];
}

export const STORY_CODE = `mkdir docs src
echo '# Welcome' > docs/guide.md
printf 'name = "Ada"\\nprint(name)\\n' > src/app.py
git add .
git commit -m "first"
git ls-tree --abbrev HEAD:src
printf 'name = "Sam"\\nprint(name)\\n' > src/app.py
git add .
git commit -m "second"
git rev-parse HEAD~1:docs HEAD:docs
git show HEAD~1:src/app.py
git show`;

const ADA = ['name = "Ada"', 'print(name)'];
const SAM = ['name = "Sam"', 'print(name)'];
const WELCOME = ['# Welcome'];

const files = (app: string[]): ProjectFile[] => [
  { id: 'file-app', path: 'src/app.py', lines: app, cell: { col: 0, row: 0 } },
  { id: 'file-guide', path: 'docs/guide.md', lines: WELCOME, cell: { col: 1, row: 0 } },
];

const blob = (id: BlobId, gitId: string, lines: string[], col: number): Blob => ({
  kind: 'blob',
  id,
  gitId,
  lines,
  cell: { col, row: 3 },
});

const tree = (id: TreeId, gitId: string, entries: TreeEntry[], cell: Cell): Tree => ({
  kind: 'tree',
  id,
  gitId,
  entries,
  cell,
});

// Both commits use the middle column; the first commit's own objects are left of it, the
// second's right of it.
const ADDED_FIRST: GitObject[] = [
  blob('app-blob-1', '4a35a8c', ADA, 0),
  blob('guide-blob', 'f82f58e', WELCOME, 1),
];
const FIRST_COMMIT: GitObject[] = [
  tree('docs-tree', 'cda839a', [{ name: 'guide.md', target: 'guide-blob' }], { col: 1, row: 2 }),
  tree('src-tree-1', 'be75f0f', [{ name: 'app.py', target: 'app-blob-1' }], { col: 0, row: 2 }),
  tree(
    'top-tree-1',
    '9d8c512',
    [
      { name: 'docs', target: 'docs-tree' },
      { name: 'src', target: 'src-tree-1' },
    ],
    { col: 0, row: 1 }
  ),
  {
    kind: 'commit',
    id: 'commit-1',
    message: 'first',
    tree: 'top-tree-1',
    cell: { col: 0, row: 0 },
  },
];
const ADDED_SECOND: GitObject[] = [blob('app-blob-2', '8e96698', SAM, 2)];
const SECOND_COMMIT: GitObject[] = [
  tree('src-tree-2', '16d7f4e', [{ name: 'app.py', target: 'app-blob-2' }], { col: 2, row: 2 }),
  tree(
    'top-tree-2',
    'd7661ed',
    [
      { name: 'docs', target: 'docs-tree' },
      { name: 'src', target: 'src-tree-2' },
    ],
    { col: 2, row: 1 }
  ),
  {
    kind: 'commit',
    id: 'commit-2',
    message: 'second',
    tree: 'top-tree-2',
    parent: 'commit-1',
    cell: { col: 2, row: 0 },
  },
];

const AFTER_ADD = ADDED_FIRST;
const AFTER_FIRST = [...AFTER_ADD, ...FIRST_COMMIT];
const AFTER_SECOND_ADD = [...AFTER_FIRST, ...ADDED_SECOND];
const AFTER_SECOND = [...AFTER_SECOND_ADD, ...SECOND_COMMIT];

const DOCS_ID = 'cda839a1a182157433e61f5246380cf86f85ca3f';

/** Each beat is the snapshot after its line has run. */
export const STORY_BEATS: StoryBeat[] = [
  {
    id: 'two-files',
    title: 'Two files, and nothing in Git yet',
    caption:
      'You have two files in two folders: `docs/guide.md` and `src/app.py`. You have not run `git add`, so Git has stored nothing. Watch the number of objects in the picture. An object is a piece of data that Git stores under its own id.',
    line: 3,
    shot: 'files',
    files: files(ADA),
    objects: [],
    focus: ['file-app', 'file-guide'],
  },
  {
    id: 'add-writes-blobs',
    title: 'git add writes one blob per file',
    caption:
      "`git add` stores the content of each file as a blob. A blob is an object that holds a file's content and nothing else. Two files with different content give two blobs. Git works out the id from the content, so the same content always gives the same blob.",
    line: 4,
    shot: 'overview',
    files: files(ADA),
    objects: AFTER_ADD,
    focus: ['app-blob-1', 'guide-blob'],
  },
  {
    id: 'commit-writes-trees',
    title: 'git commit writes trees and a commit',
    caption:
      'A tree is an object that lists one folder: each name in it, and the id that belongs to the name. Git writes three trees: for `docs`, for `src` and for the top folder. Then it writes the commit, which points to the top tree. From there, the arrows lead to every file.',
    line: 5,
    shot: 'overview',
    files: files(ADA),
    objects: AFTER_FIRST,
    focus: ['docs-tree', 'src-tree-1', 'top-tree-1', 'commit-1'],
  },
  {
    id: 'name-is-in-the-tree',
    title: "The file's name is in the tree",
    caption:
      '`HEAD:src` means the `src` folder in the newest commit. Its tree lists the name `app.py` and the id of a blob. Now look at that blob: it holds two lines of code, but no name. A blob is only the content. The tree gives it a name.',
    line: 6,
    shot: 'src-line',
    files: files(ADA),
    objects: AFTER_FIRST,
    output: '100644 blob 4a35a8c\tapp.py',
    focus: ['src-tree-1.app.py', 'app-blob-1'],
  },
  {
    id: 'edit-one-line',
    title: 'You edit, and Git stores nothing new',
    caption:
      'You change one line in `src/app.py`: "Ada" becomes "Sam". Only your file is different now. Git still has the same six objects, and its blob still holds "Ada". Saving a file does not store anything in Git.',
    line: 7,
    shot: 'files',
    files: files(SAM),
    objects: AFTER_FIRST,
    focus: ['file-app.lines'],
  },
  {
    id: 'add-writes-one-blob',
    title: 'git add writes one new blob',
    caption:
      'Only `src/app.py` has new content, so Git writes only one blob. It holds the whole file, both lines, not just the line you changed. The old blob is still there, with "Ada" in it. An object never changes. New content gets a new object with a new id.',
    line: 8,
    shot: 'blobs',
    files: files(SAM),
    objects: AFTER_SECOND_ADD,
    focus: ['app-blob-2', 'app-blob-1'],
  },
  {
    id: 'new-ids-up-to-the-top',
    title: 'A new id means a new tree',
    caption:
      'The new blob has a new id. The `src` tree must list that id, so Git writes a new `src` tree. The top tree must list the new `src` tree, so it is new too. The new commit points to the new top tree, and to its parent, the first commit.',
    line: 9,
    shot: 'second',
    files: files(SAM),
    objects: AFTER_SECOND,
    focus: ['src-tree-2.app.py', 'top-tree-2.src', 'commit-2.tree', 'commit-2.parent'],
  },
  {
    id: 'docs-is-reused',
    title: 'Both commits use the same docs tree',
    caption:
      '`HEAD~1` is the first commit and `HEAD` is the second. Git prints the id of the `docs` tree in each, and it is the same id. So there is only one `docs` tree, and both top trees point to it. Nothing in `docs` changed, so Git reused it. It made no copy.',
    line: 10,
    shot: 'shared',
    files: files(SAM),
    objects: AFTER_SECOND,
    output: `${DOCS_ID}\n${DOCS_ID}`,
    marksShared: true,
    focus: ['top-tree-1.docs', 'top-tree-2.docs', 'docs-tree', 'guide-blob'],
  },
  {
    id: 'first-commit-complete',
    title: 'The first commit is still complete',
    caption:
      'Ask the first commit for `src/app.py`, and you get the old file, with "Ada". The second commit did not overwrite anything. Follow the arrows from the first commit: they still lead to both files, as they were then. A commit points to a complete snapshot of the project.',
    line: 11,
    shot: 'first',
    files: files(SAM),
    objects: AFTER_SECOND,
    output: ADA.join('\n'),
    focus: ['commit-1', 'top-tree-1', 'src-tree-1', 'app-blob-1', 'docs-tree', 'guide-blob'],
  },
  {
    id: 'show-compares',
    title: 'git show works out what changed',
    caption:
      "`git show` prints the line that changed. Where does it come from? The commit object holds no list of changes: it points to a snapshot and a parent. So Git compares this snapshot with the parent's when you ask. The two ids after `index` are the two blobs in the picture.",
    line: 12,
    shot: 'blobs',
    files: files(SAM),
    objects: AFTER_SECOND,
    output: `diff --git a/src/app.py b/src/app.py
index 4a35a8c..8e96698 100644
--- a/src/app.py
+++ b/src/app.py
@@ -1,2 +1,2 @@
-name = "Ada"
+name = "Sam"
 print(name)`,
    focus: ['app-blob-1.lines', 'app-blob-2.lines', 'commit-2'],
  },
];

// Pure helpers shared by the view and the tests: derive facts, never store them twice.
// `index` counts from 0, so index 6 is beat 7.

export const isFocused = (beat: StoryBeat, key: string) => beat.focus.includes(key);

export const slotKey = (owner: string, slot: string) => `${owner}.${slot}`;

export const getObject = (beat: StoryBeat, id: ObjectId): GitObject | undefined =>
  beat.objects.find((o) => o.id === id);

export interface Reference {
  /** Also the focus key of the slot the arrow leaves from. */
  key: string;
  from: ObjectId;
  to: ObjectId;
  kind: 'entry' | 'tree' | 'parent';
}

/** Every arrow: tree entries, a commit's top tree and its parent. */
export const getReferences = (beat: StoryBeat): Reference[] =>
  beat.objects.flatMap((o): Reference[] => {
    if (o.kind === 'blob') return [];
    if (o.kind === 'tree')
      return o.entries.map((e) => ({
        key: slotKey(o.id, e.name),
        from: o.id,
        to: e.target,
        kind: 'entry',
      }));
    const refs: Reference[] = [
      { key: slotKey(o.id, 'tree'), from: o.id, to: o.tree, kind: 'tree' },
    ];
    if (o.parent)
      refs.push({ key: slotKey(o.id, 'parent'), from: o.id, to: o.parent, kind: 'parent' });
    return refs;
  });

/** The objects that are on this beat and not on the one before. */
export const writtenOn = (index: number): ObjectId[] => {
  const before = new Set(index > 0 ? STORY_BEATS[index - 1].objects.map((o) => o.id) : []);
  return STORY_BEATS[index].objects.map((o) => o.id).filter((id) => !before.has(id));
};

/** Every file of a tree, by path, walking down its entries. */
function walk(
  beat: StoryBeat,
  id: ObjectId,
  path: string,
  visit: (o: GitObject, p: string) => void
) {
  const object = getObject(beat, id);
  if (!object) return;
  visit(object, path);
  if (object.kind === 'tree')
    for (const e of object.entries)
      walk(beat, e.target, path ? `${path}/${e.name}` : e.name, visit);
}

/**
 * The commit and everything its tree leads to. It does not follow `parent`, or the second
 * commit would contain the first.
 */
export function snapshotOf(beat: StoryBeat, commit: CommitId): ObjectId[] {
  const object = getObject(beat, commit);
  if (object?.kind !== 'commit') return [];
  const ids: ObjectId[] = [commit];
  walk(beat, object.tree, '', (o) => ids.push(o.id));
  return ids;
}

/** A commit's files, path to lines. */
export function filesIn(beat: StoryBeat, commit: CommitId): Record<string, string[]> {
  const object = getObject(beat, commit);
  const found: Record<string, string[]> = {};
  if (object?.kind === 'commit')
    walk(beat, object.tree, '', (o, path) => {
      if (o.kind === 'blob') found[path] = o.lines;
    });
  return found;
}

/** What the snapshots of both commits contain. Empty before beat 7. */
export function sharedObjects(beat: StoryBeat): ObjectId[] {
  const second = snapshotOf(beat, 'commit-2');
  return snapshotOf(beat, 'commit-1').filter((id) => second.includes(id));
}

/** The names that trees give this blob. */
export const namesOf = (beat: StoryBeat, blobId: BlobId): string[] =>
  beat.objects.flatMap((o) =>
    o.kind === 'tree' ? o.entries.filter((e) => e.target === blobId).map((e) => e.name) : []
  );

export interface ChangedFile {
  path: string;
  /** Lines only in the older snapshot, and only in the newer one. */
  removed: string[];
  added: string[];
}

/** What differs between two commits, worked out from their snapshots alone. */
export function changedFiles(beat: StoryBeat, from: CommitId, to: CommitId): ChangedFile[] {
  const older = filesIn(beat, from);
  const newer = filesIn(beat, to);
  return [...new Set([...Object.keys(older), ...Object.keys(newer)])]
    .map((path) => ({
      path,
      removed: (older[path] ?? []).filter((l) => !newer[path]?.includes(l)),
      added: (newer[path] ?? []).filter((l) => !older[path]?.includes(l)),
    }))
    .filter((c) => c.removed.length > 0 || c.added.length > 0);
}

/** True when a blob holds exactly the file's lines. */
export const isStored = (beat: StoryBeat, id: FileId): boolean => {
  const file = beat.files.find((f) => f.id === id)!;
  return beat.objects.some(
    (o) => o.kind === 'blob' && o.lines.join('\n') === file.lines.join('\n')
  );
};

export type Tag = 'new' | 'reused' | 'not in Git';

/** The word on a card, if any. */
export function tagFor(index: number, id: FileId | ObjectId): Tag | undefined {
  const beat = STORY_BEATS[index];
  if (id === 'file-app' || id === 'file-guide')
    return isStored(beat, id) ? undefined : 'not in Git';
  if (writtenOn(index).includes(id)) return 'new';
  return beat.marksShared && sharedObjects(beat).includes(id) ? 'reused' : undefined;
}
