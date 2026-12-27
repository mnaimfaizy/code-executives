# What Does a Commit Write?

- Module / section: git › Object Model (and the "Object Model" entry on the Visualization page)
- Story id: `what-does-a-commit-write`
- Question: You change one line in one file and commit. What does Git write, and what does it reuse?
- Sources: `docs/RESEARCH/Git 20_80 Learning Guide.md` › "Git's Content-Addressable Database". The report explains the object types, but not which objects a second commit writes and which it reuses, see "Prerequisites". The Git documentation and Pro Git supply the rest, see "Claim sources". Quiz ids it supports: git-q16 (new blob, new trees, new commit), git-q06 (the same content is one blob), git-q23 (what each object holds; objects never change), plus one new question (see "Quiz").
- Status: approved by the owner on 2026-12-27
- Ticket: #270

The story "Which Version Is Where?" (#269) shows which version a command takes. This story shows what Git stores when it does: small objects that point to each other, and that the next commit can use again.

## Decided by the owner

1. **The story is about what Git writes and what it reuses** when one line changes, over two commits.
2. **Two folders**: `docs/guide.md` and `src/app.py`. The change is one line in `src/app.py`.
3. **2D only.** The ticket's prerequisite, the 3D kit, therefore does not apply.
4. **It ends with `git show` working out the change.** Packing (packfiles and deltas) is left out. The text never claims that Git doesn't store differences, see "The wording about differences".
5. The story **replaces `ObjectModel2D` in both places**: the Object Model section and the "Object Model" entry on the Git Visualization page. The old diagram is then deleted. The four buttons (Blob, Tree, Commit, Tag) and their details panel on the Object Model page stay, so tags are still explained there.
6. A **separate pull request with Git text corrections** is merged first. It corrects the wrong ids and statements on this page and in the report, and adds the missing report text.
7. The quiz gets **one new question**, git-q34, on snapshot versus difference.

The owner also approved the outline: these 10 beats, the number of objects after each, and the aha beats 4, 8 and 10.

### The wording about differences

Decision 4 has a technical reason. After `git gc`, Git may keep one version of a file as a difference from another version, inside a packfile ([Pro Git, Packfiles](https://git-scm.com/book/en/v2/Git-Internals-Packfiles)). The research saw it happen: an older blob became an 11-byte delta, while its id and the content that Git returned stayed the same. So these sentences are the rule for the captions, the page and the quiz:

- **Say:** "A commit points to a complete snapshot." "Git compares two snapshots when you ask for the change." "Unchanged files are reused."
- **Never say:** "Git never stores differences." "Git stores a full copy of every file in each commit."

## Prerequisites

The correction pull request (decision 6) must be merged before the story is built. Line numbers are from `origin/main` at 41308fb.

**Statements this story depends on:**

| Where | Line | It says | Correct |
|---|---|---|---|
| `ObjectModel.tsx` | 18, 19 | The blob `hello world\n` has the id `ce013625…` | That is the id of `hello\n`. `hello world\n` is `3b18e512dba79e4c8300dd08aeb37f8e728b8dad` |
| `ObjectModel.tsx` | 64, 70, 76 | The hashing steps end in the same wrong id | `3b18e512…`, as above |
| `ObjectModel.tsx` | 30, 31 | A tree with two entries has the id `4b825dc6…`, and so does its own `src` folder. The entry for `hello.txt` uses `ce01362…` | `4b825dc6…` is the id of an empty tree. A tree cannot contain itself |
| `ObjectModel.tsx` | 41, 42 | A commit holds the tree, parents, author and message | It also holds the committer |
| `ObjectModel.tsx` | 43, 54 | `a94a8fe5…` is a commit id | It is the plain SHA-1 of the text `test`, not the id of a commit |
| `ObjectModel.tsx` | 54 | The tag example has no `type` line | A tag object has `type commit` |
| `CoreWorkflow.tsx` | 67 | The commit object is created "with staged changes" | Beats 7 to 9: it points to a complete snapshot |
| `Workflow2D.tsx` | 50 | A commit is a "snapshot of staged changes" | The same |
| Report | 58 | A tag is a "permanent, named reference to a specific commit" | True for a lightweight tag only. An annotated tag is an object of its own |
| Report | 62 | Git stores "full project snapshots instead of a collection of linear diffs" | It can be read as "Git never stores differences". Proposed: "Each commit points to a full snapshot of the project, and Git works out the differences between commits when you ask for them" |

The page files are in `src/features/git/components/sections/`, and `Workflow2D.tsx` is in `../visualizations/2d/`. The spec for #269 already lists the lines in `CoreWorkflow.tsx` and `Workflow2D.tsx`, and line 78 of the report, which says that `git add` moves files. Beats 2 and 6 depend on that one too. `ObjectModel2D.tsx` has mistakes too (line 25: the empty tree's id; lines 334 and 404: loose words about commits and tags). The story deletes that file, so correcting it first is optional.

`Architecture.tsx` line 359 mentions "Delta compression". That is correct and stays.

**Text the report needs.** Proposed for the end of "Git's Content-Addressable Database", after line 64, with links in the text, as the report's later Git sections do:

> **What a commit writes, and what it reuses.** `git add` writes a blob for each file content that Git does not have yet. `git commit` then turns the list of files in the index into trees, one for each directory, and points the new commit at the top one ([gitdatamodel, The Index](https://git-scm.com/docs/gitdatamodel)). File names are in the trees. A blob holds only the content ([Pro Git, Git Objects](https://git-scm.com/book/en/v2/Git-Internals-Git-Objects)).
>
> Objects never change after they are created ([gitdatamodel, Objects](https://git-scm.com/docs/gitdatamodel)). When one file changes, Git writes a new blob, a new tree for every directory from that file up to the top, and a new commit. Everything else is reused: the new trees list the ids of objects that already exist. If a file has not changed, Git "doesn't store the file again, just a link to the previous identical file it has already stored" ([Pro Git, What is Git?](https://git-scm.com/book/en/v2/Getting-Started-What-is-Git%3F)).
>
> A commit object holds the id of its top tree, its parents, the author, the committer and the message. When `git show` displays a commit, it "calculates the diff from its parent on the fly" ([gitdatamodel, commit](https://git-scm.com/docs/gitdatamodel)). This describes what a commit points to, not how the bytes lie on the disk: to save space, Git can pack objects and keep some of them as deltas ([Pro Git, Packfiles](https://git-scm.com/book/en/v2/Git-Internals-Packfiles)).

## Code

```sh
mkdir docs src
echo '# Welcome' > docs/guide.md
printf 'name = "Ada"\nprint(name)\n' > src/app.py
git add .
git commit -m "first"
git ls-tree --abbrev HEAD:src
printf 'name = "Sam"\nprint(name)\n' > src/app.py
git add .
git commit -m "second"
git rev-parse HEAD~1:docs HEAD:docs
git show HEAD~1:src/app.py
git show
```

12 lines, for bash or zsh, in a new repository after `git init`. A `printf … > src/app.py` line stands for "write the file and save it". The file has **two** lines and only the first one changes, so beat 6 can show that the new blob holds the whole file.

### Checked on 2026-12-27

All 12 lines were run in this order in a new repository, with Git 2.54.0 (Apple Git-157) on macOS, an empty `HOME` and no system or global configuration. After each line, `git cat-file --batch-all-objects` counted the objects.

| Line | Beat | Blobs | Trees | Commits | Objects | New |
|---|---|---|---|---|---|---|
| 3 | 1 | 0 | 0 | 0 | 0 | 0 |
| 4 | 2 | 2 | 0 | 0 | 2 | 2 |
| 5 | 3 | 2 | 3 | 1 | 6 | 4 |
| 6 | 4 | 2 | 3 | 1 | 6 | 0 |
| 7 | 5 | 2 | 3 | 1 | 6 | 0 |
| 8 | 6 | 3 | 3 | 1 | 7 | 1 |
| 9 | 7 | 3 | 5 | 2 | 10 | 3 |
| 10 | 8 | 3 | 5 | 2 | 10 | 0 |
| 11 | 9 | 3 | 5 | 2 | 10 | 0 |
| 12 | 10 | 3 | 5 | 2 | 10 | 0 |

Every row matches the approved outline.

**The ids are real.** The sequence was run twice, with another author and another date the second time. The eight blob and tree ids were the same in both runs. Both commit ids were different. A short Node script also computed the eight ids from the contents, names and modes alone, without Git, and got the same result.

| Object | Id, first 7 characters | Holds |
|---|---|---|
| blob, `docs/guide.md` | `f82f58e` | `# Welcome` |
| blob, `src/app.py`, first version | `4a35a8c` | `name = "Ada"` / `print(name)` |
| blob, `src/app.py`, second version | `8e96698` | `name = "Sam"` / `print(name)` |
| tree, `docs` | `cda839a` | `guide.md` → `f82f58e` |
| tree, `src`, first | `be75f0f` | `app.py` → `4a35a8c` |
| tree, `src`, second | `16d7f4e` | `app.py` → `8e96698` |
| tree, top folder, first | `9d8c512` | `docs` → `cda839a`, `src` → `be75f0f` |
| tree, top folder, second | `d7661ed` | `docs` → `cda839a`, `src` → `16d7f4e` |

These ids hold for a SHA-1 repository, which is the default ([git-init](https://git-scm.com/docs/git-init)). A run with `--object-format=sha256` gave the same counts and other ids. Git plans to make SHA-256 the default in version 3.0 ([BreakingChanges](https://git-scm.com/docs/BreakingChanges)). The ids on the page then need a new look.

### How the page names commits

A commit's id depends on the author and the time, so the page cannot print an id that a learner will also get. **No commit id is shown anywhere.** A commit card shows its message instead: `commit "first"` and `commit "second"`. The parent line reads `parent "first"`, although the real object holds the parent's id there. The section's intro says both things, see "What changes on both pages". The view must not invent an id or show the ones from this run.

### The output on the page

An output stands below the code on beats 4, 8, 9 and 10. All of it is copied from the run.

Beat 4, `git ls-tree --abbrev HEAD:src`:

```
100644 blob 4a35a8c	app.py
```

Beat 8, `git rev-parse HEAD~1:docs HEAD:docs`:

```
cda839a1a182157433e61f5246380cf86f85ca3f
cda839a1a182157433e61f5246380cf86f85ca3f
```

Beat 9, `git show HEAD~1:src/app.py`:

```
name = "Ada"
print(name)
```

Beat 10, `git show`, without its first lines:

```
diff --git a/src/app.py b/src/app.py
index 4a35a8c..8e96698 100644
--- a/src/app.py
+++ b/src/app.py
@@ -1,2 +1,2 @@
-name = "Ada"
+name = "Sam"
 print(name)
```

- On beat 10, Git first prints the commit id, the author, the date and the message. The page replaces them with one line in another style: `(first: commit id, author, date, message)`. The rest is complete.
- `git commit` prints a summary with a commit id. The page leaves it out. The other lines print nothing.
- Beat 4 uses `git ls-tree --abbrev` and not `git cat-file -p HEAD:src`, which was run for the outline. Both print the same entry, but `cat-file` prints a 40-character id, so on a phone the name `app.py` would be outside the panel. See approved decision 2.
- Beat 8 prints the full ids, because `git rev-parse --short` refuses two names (`fatal: Needed a single revision`). The picture shows the first 7 characters.

## Regions and entities

**Region `files`, "YOUR FILES"**: the two files as they are in the project folder.

| Id | Path | Cell |
|---|---|---|
| `file-app` | `src/app.py` | 0,0 |
| `file-guide` | `docs/guide.md` | 1,0 |

**Region `objects`, "STORED BY GIT"**: a grid of 3 columns and 4 rows. The title also shows the number of objects, for example `STORED BY GIT: 7 OBJECTS`.

| | Column 0 | Column 1 | Column 2 |
|---|---|---|---|
| Row 0 | `commit-1` | (empty, the parent arrow crosses it) | `commit-2` |
| Row 1 | `top-tree-1` | (empty) | `top-tree-2` |
| Row 2 | `src-tree-1` | `docs-tree` | `src-tree-2` |
| Row 3 | `app-blob-1` | `guide-blob` | `app-blob-2` |

- The first commit is on the left, the second on the right, and **what they share is in the middle**. No two arrows cross.
- The grid has 4 rows, one more than the beat-model skill suggests, but the same 12 cells. Each row is one kind of object, and the label sizes below are computed for it.

**Cards.** A card shows what the object holds:

- blob: `blob 4a35a8c`, then its lines
- tree: `tree be75f0f`, then one line per entry, name and id: `app.py 4a35a8c`
- commit: `commit "second"`, then `tree d7661ed` and `parent "first"`. The first commit has no parent line.

A tree card does not say which folder it is. That name is in the tree above it, or, for the top tree, nowhere. A small label over it says `top tree`.

**Arrows**: one for each entry of a tree, one from a commit to its top tree, and one from the second commit to its parent with the label `parent`. Blobs that no tree lists yet (beats 2 and 6) have no arrow. No arrow goes from a file to a blob.

**Tags** on cards, in words: `new` on an object that was written on this beat; `reused` on beat 8, on the `docs` tree and its blob; `not in Git` on a file whose content Git has not stored (beats 1 and 5).

### Types: a snapshot of its own

The story needs trees and blobs, which `branchPointersStory.ts` does not have, and nothing from `src/shared/snapshot`. For `src/features/git/utils/whatDoesACommitWriteStory.ts`:

```ts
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
  focus: string[];
}
```

Focus keys are the file and object ids, and `<owner>.<slot>`: `<file>.lines`, `<blob>.lines`, `<tree>.<entry name>`, `<commit>.tree` and `<commit>.parent`. A slot that points to something also stands for its arrow.

## Shots

| Shot | Must keep in frame | Used on |
|---|---|---|
| overview | both regions | 2, 3 |
| files | both files and the object count | 1, 5 |
| src-line | `src-tree-1`, `app-blob-1` and the arrow between them | 4 |
| second | the new objects and what they point to | 7 |
| shared | both top trees, `docs-tree`, `guide-blob` and their arrows | 8 |
| first | `commit-1` and everything it points to | 9 |
| blobs | `app-blob-1` and `app-blob-2` | 6, 10 |

In 2D everything always shows, so a shot only decides which cards get the heavier outline. `overview` draws them alike.

## Beats

Each beat is the snapshot **after** its line has run.

| # | id | Line | Shot | Focus | Title | Caption (≤ 60 words) |
|---|---|---|---|---|---|---|
| 1 | two-files | 3 | files | `file-app`, `file-guide` | Two files, and nothing in Git yet | You have two files in two folders: `docs/guide.md` and `src/app.py`. You have not run `git add`, so Git has stored nothing. Watch the number of objects in the picture. An object is a piece of data that Git stores under its own id. |
| 2 | add-writes-blobs | 4 | overview | `app-blob-1`, `guide-blob` | git add writes one blob per file | `git add` stores the content of each file as a blob. A blob is an object that holds a file's content and nothing else. Two files with different content give two blobs. Git works out the id from the content, so the same content always gives the same blob. |
| 3 | commit-writes-trees | 5 | overview | `docs-tree`, `src-tree-1`, `top-tree-1`, `commit-1` | git commit writes trees and a commit | A tree is an object that lists one folder: each name in it, and the id that belongs to the name. Git writes three trees: for `docs`, for `src` and for the top folder. Then it writes the commit, which points to the top tree. From there, the arrows lead to every file. |
| 4 | name-is-in-the-tree | 6 | src-line | `src-tree-1.app.py`, `app-blob-1` | The file's name is in the tree | `HEAD:src` means the `src` folder in the newest commit. Its tree lists the name `app.py` and the id of a blob. Now look at that blob: it holds two lines of code, but no name. A blob is only the content. The tree gives it a name. |
| 5 | edit-one-line | 7 | files | `file-app.lines` | You edit, and Git stores nothing new | You change one line in `src/app.py`: "Ada" becomes "Sam". Only your file is different now. Git still has the same six objects, and its blob still holds "Ada". Saving a file does not store anything in Git. |
| 6 | add-writes-one-blob | 8 | blobs | `app-blob-2`, `app-blob-1` | git add writes one new blob | Only `src/app.py` has new content, so Git writes only one blob. It holds the whole file, both lines, not just the line you changed. The old blob is still there, with "Ada" in it. An object never changes. New content gets a new object with a new id. |
| 7 | new-ids-up-to-the-top | 9 | second | `src-tree-2.app.py`, `top-tree-2.src`, `commit-2.tree`, `commit-2.parent` | A new id means a new tree | The new blob has a new id. The `src` tree must list that id, so Git writes a new `src` tree. The top tree must list the new `src` tree, so it is new too. The new commit points to the new top tree, and to its parent, the first commit. |
| 8 | docs-is-reused | 10 | shared | `top-tree-1.docs`, `top-tree-2.docs`, `docs-tree`, `guide-blob` | Both commits use the same docs tree | `HEAD~1` is the first commit and `HEAD` is the second. Git prints the id of the `docs` tree in each, and it is the same id. So there is only one `docs` tree, and both top trees point to it. Nothing in `docs` changed, so Git reused it. It made no copy. |
| 9 | first-commit-complete | 11 | first | `commit-1`, `top-tree-1`, `src-tree-1`, `app-blob-1`, `docs-tree`, `guide-blob` | The first commit is still complete | Ask the first commit for `src/app.py`, and you get the old file, with "Ada". The second commit did not overwrite anything. Follow the arrows from the first commit: they still lead to both files, as they were then. A commit points to a complete snapshot of the project. |
| 10 | show-compares | 12 | blobs | `app-blob-1.lines`, `app-blob-2.lines`, `commit-2` | git show works out what changed | `git show` prints the line that changed. Where does it come from? The commit object holds no list of changes: it points to a snapshot and a parent. So Git compares this snapshot with the parent's when you ask. The two ids after `index` are the two blobs in the picture. |

10 beats. Lines 1 and 2 have no beat of their own: beat 1 is the state after the first three lines.

### Full snapshots

`files` on every beat: `file-guide` holds `# Welcome`. `file-app` holds "Ada" on beats 1 to 4 and "Sam" on beats 5 to 10, always with `print(name)` as its second line.

| # | Objects present | Count | New |
|---|---|---|---|
| 1 | none | 0 | none |
| 2 | `guide-blob`, `app-blob-1` | 2 | both |
| 3 | as 2, plus `docs-tree`, `src-tree-1`, `top-tree-1`, `commit-1` | 6 | those four |
| 4 | as 3 | 6 | none |
| 5 | as 3 | 6 | none |
| 6 | as 3, plus `app-blob-2` | 7 | `app-blob-2` |
| 7 | as 6, plus `src-tree-2`, `top-tree-2`, `commit-2` | 10 | those three |
| 8, 9, 10 | as 7 | 10 | none |

An object's fields are the same on every beat:

| Object | Slots |
|---|---|
| `commit-1` | message `first`, tree `top-tree-1`, no parent |
| `commit-2` | message `second`, tree `top-tree-2`, parent `commit-1` |
| `top-tree-1` | `docs` → `docs-tree`, `src` → `src-tree-1` |
| `top-tree-2` | `docs` → `docs-tree`, `src` → `src-tree-2` |
| `docs-tree` | `guide.md` → `guide-blob` |
| `src-tree-1` | `app.py` → `app-blob-1` |
| `src-tree-2` | `app.py` → `app-blob-2` |

The blobs' lines and all ids are in the table under "Checked on 2026-12-27". Every object that appears stays to the end, so there is no `state` field. "New" is derived.

## Aha beats

| Beat | Naive model it breaks | Helper that proves it |
|---|---|---|
| **#4 `name-is-in-the-tree`** | "A blob is a file, with its name." | `namesOf(beat, 'app-blob-1')` is `['app.py']`, and it is read from `src-tree-1`. No line of any blob contains `app.py` or `guide.md`. |
| **#8 `docs-is-reused`** | "A commit copies the whole project." | `sharedObjects(beat)` is exactly `docs-tree` and `guide-blob`. The `docs` entry of both top trees has the same target, and `writtenOn(6)` does not contain it. |
| **#10 `show-compares`** | "A commit stores the lines that changed." | `changedFiles(beat, 'commit-1', 'commit-2')` finds one path, `src/app.py`, from the two snapshots alone. The lines it finds are the `-` and `+` lines in the beat's output. `commit-2` has only a message, a tree and a parent. |

Helpers, all pure. `index` counts from 0, so `writtenOn(6)` is beat 7:

- `getObject(beat, id)`.
- `getReferences(beat)`: every arrow, with its slot key, from tree entries, `tree` and `parent`.
- `writtenOn(index)`: the ids that are on this beat and not on the one before.
- `snapshotOf(beat, commitId)`: the commit and everything its **tree** leads to. It does not follow `parent`, or the second commit would contain the first.
- `filesIn(beat, commitId)`: path → lines, found by walking the trees and joining the names.
- `sharedObjects(beat)`: the ids in the snapshots of both commits. Empty before beat 7.
- `namesOf(beat, blobId)`: the names that trees give this blob.
- `changedFiles(beat, from, to)`: the paths whose content differs, with the lines only in one of them.
- `isStored(beat, fileId)`: true when a blob holds exactly the file's lines.
- `tagFor(index, id)`: `new`, `reused`, `not in Git` or nothing.
- `isFocused(beat, key)`.

## What the beat model's tests must prove

Besides the usual checks (10 beats, unique ids, valid lines, existing reference targets and focus keys, no two entities in one cell of a region, titles of at most 8 words and captions of at most 60):

1. One test per aha beat, as in the table above.
2. **The counts.** 0, 2, 6, 6, 6, 7, 10, 10, 10, 10 objects, and the numbers of blobs, trees and commits from the run.
3. **Objects never change.** An object that is on two beats has the same fields on both, and none disappears.
4. **Beat 7 is one chain.** `writtenOn(6)` is `src-tree-2`, `top-tree-2` and `commit-2`, and each of them points to an object that was new on beat 6 or 7.
5. **The first commit is complete.** `filesIn(beat, 'commit-1')` gives the same two files with the same lines on beats 3 to 10, "Ada" included. Its `src/app.py` equals the output of beat 9.
6. **The ids are right.** The test computes every blob and tree id from the model's own content, names and targets (SHA-1 of the type, the size, a zero byte and the content) and compares the first 7 characters. A typing mistake in an id then fails.
7. **The output agrees.** The id and name on beat 4 are those of `src-tree-1`. The two lines on beat 8 are equal and start with the `docs` tree's id. The `index` line on beat 10 holds the ids of the two app blobs.
8. **No commit id.** No beat text or output contains a commit id: the word `commit` is never followed by 7 or more hexadecimal characters.
9. **The wording.** No caption says that Git "never" or "doesn't" store differences.
10. **Tags.** `not in Git` is on both files on beat 1, on `file-app` on beat 5, and on no other beat. `reused` is on beat 8 only.

The test suite does not start Git. The states come from the run recorded above.

## The 2D view on desktop and on a phone

A new view, `WhatDoesACommitWrite2D.tsx`, with its positions in `whatDoesACommitWriteGeometry.ts`. The grid of objects is the same on both. On desktop the files are a column to the left of it. On a phone they are a row above it, with `src/app.py` over the column of its first blob.

| Units | Desktop | Phone |
|---|---|---|
| `viewBox` width | 640 | 444 |
| Outer margin, left and right | 10 | 8 |
| Files | a column of 112, then a gap of 40 | above the grid |
| Object column width | 132 | 132 |
| Gap between object columns | 36 | 16 |
| Sum | 20 + 112 + 40 + 396 + 72 = 640 | 16 + 396 + 32 = 444 |
| `viewBox` height | at most 400 | at most 490 |

**The height is reachable.** A card has 12 units of padding and 16 for each line. The four rows are 60, 60, 44 and 60 high (3, 3, 2 and 3 lines), with three gaps of 32: 320 in total.

- Desktop: margin 10, title 20, tag 16, grid 320, tag 16, margin 10 = 392.
- Phone: margin 8, files 96 (title 20, card 60, tag 16), gap 12, title 20, tag 16, grid 320, tag 16, margin 8 = 496. That is 6 too many, so the phone's gaps between the rows are 30 instead of 32: **490**.

**Text.** All text is 12 units, nothing smaller. Ids, names and content use the code font. Estimated with 0.6 of the size for each character of the code font, and 6 units of padding on each side of a card:

| Text | Characters | Needs | Has |
|---|---|---|---|
| `guide.md f82f58e` (longest tree entry) | 16 | 115.2 | 120 |
| `commit "second"` | 15 | 108 | 120 |
| `name = "Ada"` | 12 | 86.4 | 120, or 100 in a desktop file card |
| `docs/guide.md` (desktop file card) | 13 | 93.6 | 100 |

The tree entry has only 4.8 units to spare, so it is the first text to check in a browser. If it does not fit, make the padding smaller, not the text.

**Tags** do not fit beside the ids. `new` stands above the right end of its card and `reused` below the right end, in the gap between the rows. Arrows arrive at the middle of a card's top and leave from the middle of its bottom, so they do not touch the tags. The label `top tree` stands above the **left** end of the top tree. The tightest place is beat 3 on a phone: the arrow from the top tree to the `docs` tree passes about 2 units above the `new` tag of the first `src` tree.

**Label size**, computed with `labelPx` and `storyContentWidth` from `storyLayout.ts`, `inset: 2`, and no fixed height for the viewer box:

| Page width | Object Model section | Visualization page | Drawing height, section |
|---|---|---|---|
| 360 | 9.2px | 9.2px | 377px |
| 390 | 10.1px | 10.1px | 411px |
| 1024 | 11.3px | 10.4px | 378px |
| 1280 | 16.1px | 15.2px | 538px |
| 1536 (code beside the drawing) | 12.8px | 12.3px | 427px |

Requirements:

1. 12-unit labels are **at least 10px** at 390, 1024, 1280 and 1536, on **both** pages, with all 10 objects and their ids shown. At 360 they are at least 9px, as in the other stories. The Visualization column assumes approved decision 1, and the padding of that page, which takes 48px more.
2. The `viewBox` is the same on all 10 beats, and no card moves. Empty cells stay empty until their object appears.
3. On a phone the drawing is at most 372 × 411px at 390, so all 10 objects show at once.
4. Below `sm`: `usePhoneScreen` and `STORY_PHONE_BLEED`, as in the other stories. The page does not scroll sideways.
5. No text leaves its card. No arrow crosses a card, a tag, a label or another arrow.
6. The output panel shows every output without scrolling sideways at 360. The longest line has 40 characters, about 300px at the code panel's 12.5px, and the panel has about 318px inside. The code itself may scroll sideways in its own panel.

**Known exception:** between 640px and about 745px the desktop drawing is used without the sidebar, and labels are below 10px (at 640, about 9.2px in the section and 8.3px on the Visualization page). This comes from the shared breakpoint.

**Not measured:** all numbers here are computed, not read from a browser. The text widths, the real height on a phone, whether the drawing and its caption fit on one phone screen, and how much of a low laptop screen the 538px at 1280 take must be checked when the view is built.

**Both:**

- The three kinds of objects differ by the word on the card, not by colour alone. Text has a contrast of at least 4.5:1, also on cards that are not in focus.
- New objects appear in the order in which they point to each other: on beat 7 first the `src` tree, then the top tree, then the commit. Old objects do not move or fade away.
- On beat 8, the two arrows into the `docs` tree stand out together.
- On beat 10, the changed lines of the two blobs have a `-` and a `+` in front. They come from `changedFiles`.
- Motion follows `useReducedMotion`: without motion, new objects show at once with their tag.
- The drawing has `role="img"` and a label that names the number of objects, the new ones and the reused ones on this beat.
- The section shell is the Branch Pointers one, without the 2D/3D switch and without a stored view: code, caption, controls, arrow keys, full screen. The output panel below the code is the one that the story for #269 needs too. Whichever is built first adds it.

## What changes on both pages

**Object Model section** (`ObjectModel.tsx`):

- The block "Object Relationships" (lines 156 to 162) becomes the story, without the white card around it. The shell brings its own frame.
- The story's intro: "You change one line in one file and commit it. What does Git write, and what does it use again?" Below it, small: "Blob and tree ids are real: with the same files you get the same ones. A commit's id also depends on the author and the time, so yours would be different. The picture shows a commit's message instead, also for its parent."
- The four buttons and the details panel stay, with their state `selectedObject`. The panel now always shows: only clicks in the old diagram could select something that it did not know.
- All other text stays as the correction pull request leaves it. That includes the tag, which the story does not show.

**Git Visualization page** (`Visualization.tsx`):

- The entry stays, with its key `objects` and its name "Object Model". Its description becomes "What a commit writes and what it reuses".
- The story takes the place of `ObjectModel2D` (lines 206 to 208), wrapped in `max-sm:-mx-6` like the scenario on this page. The whole card around it goes, see approved decision 1.
- The three "Learning Objectives" lines of this entry (lines 257 to 263) go with it.

**Deleted:** `src/features/git/components/visualizations/2d/ObjectModel2D.tsx`. Only these two pages import it (searched on 2026-12-27), and it has no test.

**Not changed:** `Sidebar.tsx` (line 208) and `moduleNavigation.ts` (line 244). The section label stays "Object Model", so quiz references and links keep working.

**Tests:** the section test holds the label sizes above, the portrait `viewBox` below `sm`, and that beat and view stay together when the phone is turned. One test per page checks that the story shows there, and one that the four buttons still change the details panel.

## Deliberately left out

- Packing: packfiles, deltas, compression and `git gc`.
- Tags. The buttons on the page explain them.
- What the staging area holds. #269 shows it. On beats 2 and 6 it is what remembers the file names until the commit, and the picture does not draw it.
- Branches, HEAD as a file and the chain of parents. The Branch Pointers story shows them.
- How an id is computed. The page's hashing panel shows it.
- File modes such as `100644`. The output shows one, and nothing explains it.
- Renaming a file, two names for one blob (git-q06), empty commits and merges.
- Unreachable objects and when Git deletes them.

## Claim sources

"Report" is `docs/RESEARCH/Git 20_80 Learning Guide.md`. "Run" is the run under "Checked on 2026-12-27", in Git 2.54 on this computer. The documentation pages were read on or before 2026-12-27. They describe a newer release (2.98) than the one that was run.

| Beat | Claim | Source |
|---|---|---|
| 1, 5 | Saving a file stores nothing in Git | Run: 0 objects on beat 1, still 6 on beat 5 |
| 1 | An object is stored under its own id | Report, line 49; [gitdatamodel](https://git-scm.com/docs/gitdatamodel): "every object has an ID" |
| 2, 6 | `git add` writes the blobs | Run: 2, then 1, before any commit |
| 2, 4 | A blob holds only the content, no name | Report, line 55; [Pro Git, Git Objects](https://git-scm.com/book/en/v2/Git-Internals-Git-Objects): "you aren't storing the filename in your system — just the content"; git-q23. Run: `git cat-file -p` on the blob |
| 2 | The same content gives the same blob | Report, line 55; git-q06. Run: same ids in two repositories |
| 3 | A tree lists the names in one folder and their ids | gitdatamodel, tree: "how Git represents a directory"; git-q05. Run |
| 3 | The commit writes three trees and a commit | gitdatamodel, The Index: "Git converts the list of files in the index to a directory tree". Run |
| 3, 7 | A commit points to the top tree | Report, line 57; git-q23. Run: `git cat-file -p HEAD` |
| 4 | `app.py` is in the `src` tree | gitdatamodel, tree: "The filename". Run |
| 6 | The new blob holds the whole file | gitdatamodel, blob: "Git stores the full contents of each file that you changed as a blob". Run |
| 6 | An object never changes | gitdatamodel: "Git objects never change after they're created"; git-q23 |
| 7 | New `src` tree, new top tree, new commit | git-q16. Run, and the research's own run with other files |
| 7 | The commit points to its parent | Report, line 57; git-q23. Run |
| 8 | Both top trees point to the same `docs` tree | Run: the same id twice |
| 8 | Unchanged content is reused, not copied | [Pro Git, What is Git?](https://git-scm.com/book/en/v2/Getting-Started-What-is-Git%3F): "just a link to the previous identical file it has already stored"; gitdatamodel, blob |
| 9 | The first commit still gives the old file | Run |
| 9 | A commit points to a complete snapshot | Report, line 57; gitdatamodel, commit: "The full directory structure of all the files in that version of the repository and each file's contents" |
| 10 | The commit object holds no list of changes | Run: `git cat-file -p HEAD` prints tree, parent, author, committer and message only |
| 10 | Git works out the change when you ask | gitdatamodel, commit: "it calculates the diff from its parent on the fly" |
| 10 | The ids after `index` are the two blobs | Run: `4a35a8c..8e96698` |

## Quiz

One question for `quiz-banks/git.quiz.json`, described here and worded later by the quiz specialist. The bank on `origin/main` ends at git-q31, and #269 reserves git-q32 and git-q33. It is single-choice and references `Object Model`.

- **git-q34: where do the unchanged files come from?** A commit changes one line in one file of a project with many files. Someone opens the project at that commit. Correct: the commit's tree points to the unchanged files too, and reuses the same objects as the commit before. Wrong answers: Git starts from the first commit and applies the differences of each later commit; the commit holds a new copy of every file; Git takes them from the files that are in the project folder now.

The explanation says that the commit points to a complete snapshot, and that unchanged files are the same objects, used again. It follows "The wording about differences": it says that Git does not **rebuild a snapshot from the differences between commits**, not that Git never stores differences. The question may not use `docs/guide.md`, `src/app.py` or the names in them. It differs from git-q16, which asks what is written; this one asks where the rest comes from.

## UNSOURCED

- Until the correction pull request adds the proposed text, the claims about reuse (beats 7 and 8) and about `git show` (beat 10) are outside the report. They rest on the Git documentation and the run.
- That the learner gets the same ids on **Windows** was not tested. Line endings can change a file's content, and then its id.

## Approved decisions

The owner approved these with the spec on 2026-12-27.

1. **The story replaces the whole white card on the Visualization page**, for this entry only, as in the spec for #269. The card's "Reset" and "Guide" buttons have no click handler, and its "How to Use" list describes clicking and hovering, which the story does not have. Inside both boxes, the labels would also be about 8.3px at 1024.
2. **Beat 4 uses `git ls-tree --abbrev HEAD:src`.** It prints the short id that the picture shows, and the name fits on a phone. `git cat-file -p HEAD:src` is better known, but prints 40 characters before the name.
3. **The picture names commits by their message, without an id**, with the sentence in the intro. The other way is a made-up id, as in Branch Pointers, but here it would stand among eight real ids.
