# Which Version Is Where?

- Module / section: git › Three-Tree Model (and the "Three Tree Model" entry on the Visualization page)
- Story id: `which-version-is-where`
- Question: You staged a file, then edited it again. Which version does each Git command take, and where does it put it?
- Sources: `docs/RESEARCH/Git 20_80 Learning Guide.md` › "The Three-Tree Architecture" and "The Core Git Workflow: From Local to Remote". The report says that `git add` moves files, and it never mentions `git restore`, see "Prerequisite". The Git documentation and Pro Git supply the rest, see "Claim sources". Quiz ids it supports: git-q03 and git-q19 (a commit takes the staged version), git-q26 (`git add` copies), git-q14 (which visualization to open), plus two new questions (see "Quiz").
- Status: approved by the owner on 2026-12-27
- Ticket: #269

The Branch Pointers story starts where a commit is made. This story shows what happens before that: how one file can have three different versions at the same time, and which one a command takes.

## Decided by the owner

1. **One file with several versions**, so each place can hold a different one.
2. **Commit first, restore afterwards.**
3. **The picture shows only three places**: your file (working tree), the staging area (index) and the last commit (HEAD). Arrows show which way each command copies. Git's object storage is not drawn. It belongs to #270.
4. **2D only.** The ticket's prerequisite, the 3D kit, therefore does not apply.
5. The story **replaces `ThreeTree2D` in both places**: the Three-Tree Model section and the "Three Tree Model" entry on the Git Visualization page. The old tool is then deleted. Quiz question git-q14 must still make sense.
6. A **separate pull request with Git text corrections** is merged first. It corrects the wrong sentences on the Git pages and in the report, and adds the missing report text.
7. The quiz gets **two new questions** about restore, git-q32 and git-q33.

The owner also approved the outline: these 10 beats, the state after each, and the aha beats 5, 6 and 9.

## Prerequisite

The correction pull request (decision 6) must be merged before the story is built. Line numbers are from `origin/main` at 41308fb.

**Statements that contradict this story:**

| Where | Line | It says | The story shows |
|---|---|---|---|
| `ThreeTreeModel.tsx` | 19 | The staging area is a "snapshot of changes ready to commit" | Beat 6: a version of every tracked file |
| `ThreeTreeModel.tsx` | 35 | `git add` "moves changes" | Beats 3 and 7: it copies, and your file stays |
| `ThreeTreeModel.tsx` | 40 | `git commit` "moves staged changes" to the repository | Beats 5 and 6: it copies, and the staging area keeps its version |
| `ThreeTreeModel.tsx` | 45, 46 | `git reset` "moves changes backward through the trees", with the example `git reset HEAD filename.txt` | Beat 10: unstaging copies the last commit to the staging area, and your file is not touched. This form of reset does the same |
| `ThreeTreeModel.tsx` | 50, 51 | `git checkout -- filename.txt` updates the file "from Repository" | Beat 9: like `git restore`, that form copies from the staging area |
| `ThreeTreeModel.tsx` | 175, 176 | The staging area "holds a snapshot of changes" | Beat 6 |
| `ThreeTreeModel.tsx` | 251 | Git commands "move data between these three trees" | Every arrow is a copy |
| `CoreWorkflow.tsx` | 45 | `git add` "moves changes". Line 49 of the same file says "copies" | Beats 3 and 7 |
| `CoreWorkflow.tsx` | 67 | The commit object is created "with staged changes" | Beats 5 and 6: with the whole staging area |
| `Workflow2D.tsx` | 40 | `git add` "moves modified files" | Beats 3 and 7 |
| `Workflow2D.tsx` | 50 | A commit is a "snapshot of staged changes" | Beats 5 and 6 |
| `Troubleshooting.tsx` | 78 | `git rm --cached file.txt` unstages a file | Beat 10. For a file that is in the last commit, `rm --cached` stages its deletion |
| Report | 27, 78 | `git add` moves files to the staging area | Beats 3 and 7 |
| Report | 25, 42 | The staging area holds "the changes" for the next commit | Beat 6 |

The page files are in `src/features/git/components/sections/`, and `Workflow2D.tsx` is in `../visualizations/2d/`. `ThreeTree2D.tsx` has the same mistakes in lines 54 and 64. The story deletes that file, so correcting it first is optional.

**A difference in names, not a mistake.** The page (lines 24 to 26 and 197 to 201) and the report (lines 31 to 35 and 43) call the third tree the Git directory or repository. Pro Git's third tree is HEAD, the last commit. The story shows the last commit only. The page needs one sentence that connects the two, see approved decision 3.

**Text the report needs.** Proposed for the end of "The Three-Tree Architecture", after the table on line 43. It uses links in the text, as the report's later Git sections do:

> **Which version is where.** Pro Git describes the three trees as the working directory, the index and HEAD, the snapshot of the last commit ([Pro Git, Reset Demystified](https://git-scm.com/book/en/v2/Git-Tools-Reset-Demystified)). Each can hold a different version of the same file. Commands copy a version from one to another; the source keeps its own. `git add` copies the content the file has when the command runs, so a later edit is not staged until `git add` runs again ([git-add](https://git-scm.com/docs/git-add)). `git commit` records "the current contents of the index", not the newest edit in the working tree ([git-commit](https://git-scm.com/docs/git-commit)).
>
> The index is "a list of files and the contents of each file", not a list of changes ([gitdatamodel, The Index](https://git-scm.com/docs/gitdatamodel)). A commit does not empty it. "Nothing staged" means that the index and HEAD are the same.
>
> `git restore` copies the other way. `git restore <file>` copies from the index to the working tree, and `git restore --staged <file>` copies from HEAD to the index and leaves the working tree alone ([git-restore](https://git-scm.com/docs/git-restore)). The first form overwrites the file. Local changes that were never staged or committed are gone, because Git has no copy of them ([Pro Git, Undoing Things](https://git-scm.com/book/en/v2/Git-Basics-Undoing-Things)).

Lines 25, 27, 42 and 78 need their own small corrections in the same pull request.

## Code

```sh
echo "timeout: 10" > config.yml
git add config.yml
git commit -m "version 1"
echo "timeout: 20" > config.yml
git add config.yml
echo "timeout: 30" > config.yml
git commit -m "version 2"
git show :config.yml
git add config.yml
echo "timeout: 40" > config.yml
git restore config.yml
git restore --staged config.yml
```

12 lines, for bash or zsh, in a new repository after `git init`. An `echo … > config.yml` line stands for "edit the file and save it". It replaces the file's only line.

| Version | Content of `config.yml` | Written by line |
|---|---|---|
| `v1` | `timeout: 10` | 1 |
| `v2` | `timeout: 20` | 4 |
| `v3` | `timeout: 30` | 6 |
| `v4` | `timeout: 40` | 10 |

The version numbers are the story's own names. Git gives a file no version number, and the section's intro says so.

### Checked on 2026-12-27

All 12 lines were run in this order in a new repository, with Git 2.54.0 (Apple Git-157) on macOS, an empty `HOME` and no system or global configuration. After each step the three places were read with `cat config.yml`, `git show :config.yml` and `git show HEAD:config.yml`.

| Line | Beat | Your file | Staged | Last commit | `git status --short` |
|---|---|---|---|---|---|
| 3 | 1 | `timeout: 10` | `timeout: 10` | `timeout: 10` | nothing |
| 4 | 2 | `timeout: 20` | `timeout: 10` | `timeout: 10` | ` M config.yml` |
| 5 | 3 | `timeout: 20` | `timeout: 20` | `timeout: 10` | `M  config.yml` |
| 6 | 4 | `timeout: 30` | `timeout: 20` | `timeout: 10` | `MM config.yml` |
| 7 | 5 | `timeout: 30` | `timeout: 20` | `timeout: 20` | ` M config.yml` |
| 8 | 6 | `timeout: 30` | `timeout: 20` | `timeout: 20` | ` M config.yml` |
| 9 | 7 | `timeout: 30` | `timeout: 30` | `timeout: 20` | `M  config.yml` |
| 10 | 8 | `timeout: 40` | `timeout: 30` | `timeout: 20` | `MM config.yml` |
| 11 | 9 | `timeout: 30` | `timeout: 30` | `timeout: 20` | `M  config.yml` |
| 12 | 10 | `timeout: 30` | `timeout: 20` | `timeout: 20` | ` M config.yml` |

Every row matches the approved outline. The same run also showed:

- **Line 8 prints `timeout: 20`** and changes nothing.
- After line 11, Git has no object for version 4: `git cat-file -t` on its id answers `fatal: git cat-file: could not get object info`.
- `git restore` printed nothing and asked nothing.
- `git show HEAD~1:config.yml` still prints `timeout: 10` at the end, so version 1 is in the older commit.
- With a second committed file added after the story, `git ls-files` lists both files, although the second had no changes.

### The output on the page

Only beat 6 shows an output: `timeout: 20`, below the code. `git add`, `git restore` and the `echo` lines print nothing. `git commit` prints a summary with a commit id, which differs on every computer, so the page leaves it out.

**Why `git show :config.yml` on beat 6.** The colon in front of the path means "the version in the index" ([gitrevisions](https://git-scm.com/docs/gitrevisions)). The other two candidates were run at the same point:

| Command | Real output | Why not |
|---|---|---|
| `git ls-files -s` | `100644 3534c1de2c7592d348f89bca5f44c7b7661ec99d 0	config.yml` | It proves that the entry is there, but a learner cannot see that it is version 2 |
| `git status` | `Changes not staged for commit:` … `no changes added to commit` | It reports differences only, so it can look as if the staging area were empty. That is the mistake this beat corrects |

## Regions and entities

Three regions, one for each place, always in this order from left to right. Each holds one file card.

| Place id | Name | Git's name, below it | Cell |
|---|---|---|---|
| `file` | `YOUR FILE` | `working tree` | 0,0 |
| `staged` | `STAGING AREA` | `index` | 1,0 |
| `commit` | `LAST COMMIT` | `HEAD` | 2,0 |

- A card shows the file name `config.yml`, the words `version 2` and the content `timeout: 20`.
- With this order, `git add` and `git commit` copy to the right, and both restores copy to the left.
- The `commit` place always means the newest commit. The older commit is not drawn, because the picture has only three places. Beat 5 names it in words.

### Arrows and notes

- **Copy arrow**, on beats 3, 5, 7, 9 and 10: one arrow from the source place to the target place, with the command as its label. There is never more than one.
- **`you edit`**, on beats 2, 4 and 8: a tag on your file's card. No arrow, because nothing is copied.
- **`you look`**, on beat 6: a tag on the staging area's card. No arrow.
- **Leaving note**, on beats 5 and 9: a version that is in none of the three places any more gets a short note under the place it left. Beat 5, under the last commit: `version 1 is in the older commit`. Beat 9, under your file: `version 4 is gone`. The view derives both, see "Helpers". On the next beat the note is no longer there.

### Types: a snapshot of its own

The story has no commit graph, so it does not reuse the types of `branchPointersStory.ts`. It needs nothing from `src/shared/snapshot`. For `src/features/git/utils/whichVersionIsWhereStory.ts`:

```ts
export type ShotId = 'overview' | 'file' | 'staged' | 'file-staged' | 'staged-commit';
export type PlaceId = 'file' | 'staged' | 'commit';
export type VersionId = 'v1' | 'v2' | 'v3' | 'v4';

export interface Version {
  id: VersionId;
  /** Shown as "version 2". The story's own number: Git has none. */
  number: number;
  /** The whole content of config.yml. */
  content: string;
}

export interface Place {
  id: PlaceId;
  version: VersionId;
  cell: { col: number; row: number };
}

/** What happens on a beat. Every Git command here copies a version or only looks. */
export type Action =
  | { kind: 'copy'; from: PlaceId; to: PlaceId; label: string }
  | { kind: 'edit'; place: 'file' }
  | { kind: 'look'; place: PlaceId; output: string };

export interface StoryBeat {
  id: string;
  title: string;
  caption: string;
  line: number;
  shot: ShotId;
  /** Always all three. */
  places: Place[];
  /** Absent on beat 1 only. */
  action?: Action;
  focus: string[];
}

export const VERSIONS: Record<VersionId, Version>;
```

Focus keys are the place ids, `<place>.version`, and `copy` for the arrow.

## Shots

| Shot | Must keep in frame | Used on |
|---|---|---|
| overview | all three places | 1, 4 |
| file | your file | 2, 8 |
| staged | the staging area | 6 |
| file-staged | your file, the staging area and the arrow between them | 3, 7, 9 |
| staged-commit | the staging area, the last commit and the arrow between them | 5, 10 |

In 2D all three places always show, so a shot only decides which places get the heavier outline. `overview` draws them alike.

## Beats

Each beat is the snapshot **after** its line has run.

| # | id | Line | Shot | Focus | Title | Caption (≤ 60 words) |
|---|---|---|---|---|---|---|
| 1 | all-match | 3 | overview | `file`, `staged`, `commit` | One file, the same version in three places | `config.yml` is committed. Three places now hold a version of it: your file, the staging area and the last commit. All three hold version 1, `timeout: 10`. Each place keeps its own version, so from here on they can become different. |
| 2 | edit-file | 4 | file | `file.version` | You edit, and only your file changes | You change the timeout to 20 and save. That is version 2, and it is only in your file. The staging area and the last commit still hold version 1. Saving a file does not stage it. You have to tell Git to do that. |
| 3 | add-copies | 5 | file-staged | `file.version`, `staged.version`, `copy` | git add copies your file | `git add` copies version 2 from your file to the staging area. It is a copy, not a move: your file is still there and still holds version 2. The last commit has not changed. The staging area now holds what the next commit will record. |
| 4 | edit-again | 6 | overview | `file.version`, `staged.version`, `commit.version` | Three places, three versions | You change the timeout to 30 and save. `git add` copied the file as it was at that moment, so the staging area still holds version 2. Now every place is different: version 3 in your file, version 2 staged, version 1 in the last commit. Which one will a commit take? |
| 5 | commit-takes-staged | 7 | staged-commit | `staged.version`, `commit.version`, `copy` | The commit takes the staged version | `git commit` makes a new commit from the staging area. So the last commit now holds version 2, not your newest edit. Version 3 is still only in your file. Version 1 is not lost: it is still in the older commit. |
| 6 | staging-not-empty | 8 | staged | `staged`, `staged.version` | The staging area is not empty | `git show :config.yml` prints the staged version. It is still version 2: the commit copied it and left it there. The staging area is not a list of changes. It lists every file that Git tracks, with its content. "Nothing staged" only means that it matches the last commit. |
| 7 | add-version-3 | 9 | file-staged | `file.version`, `staged.version`, `copy` | git add replaces the staged version | `git add` copies version 3 from your file to the staging area, where it takes the place of version 2. Version 2 is not lost, because the last commit holds it. A commit now would record version 3, but you do not commit yet. |
| 8 | edit-version-4 | 10 | file | `file.version` | Version 4 is only in your file | You change the timeout to 40 and save. Version 4 is in one place only: your file. You have not run `git add`, so Git has no copy of it. The staging area holds version 3, and the last commit holds version 2. |
| 9 | restore-from-staged | 11 | file-staged | `staged.version`, `file.version`, `copy` | git restore brings back the staged version | `git restore` copies the other way, from the staging area to your file. You get version 3 back, not version 2 from the last commit. Version 4 is gone. You never ran `git add` on it, so Git has no copy to bring back. It did not ask you first. |
| 10 | unstage | 12 | staged-commit | `commit.version`, `staged.version`, `copy` | git restore --staged changes only the staging area | With `--staged`, the copy goes from the last commit to the staging area. Version 2 is staged again. Your file is not touched and still holds version 3. So plain `git restore` changes your file, and `git restore --staged` changes the staging area. |

10 beats. Lines 1 and 2 have no beat of their own: beat 1 is the state after the first three lines.

"Gone" on beat 9 means that **Git** cannot bring version 4 back. An editor may keep a history of its own. That is outside Git, and a short line under the story's intro says so.

### Full snapshots

| # | `file` | `staged` | `commit` | Action | Output | Note |
|---|---|---|---|---|---|---|
| 1 | v1 | v1 | v1 | none | | |
| 2 | **v2** | v1 | v1 | edit | | |
| 3 | v2 | **v2** | v1 | copy `file` → `staged`, `git add` | | |
| 4 | **v3** | v2 | v1 | edit | | |
| 5 | v3 | v2 | **v2** | copy `staged` → `commit`, `git commit` | | version 1 is in the older commit |
| 6 | v3 | v2 | v2 | look at `staged` | `timeout: 20` | |
| 7 | v3 | **v3** | v2 | copy `file` → `staged`, `git add` | | |
| 8 | **v4** | v3 | v2 | edit | | |
| 9 | **v3** | v3 | v2 | copy `staged` → `file`, `git restore` | | version 4 is gone |
| 10 | v3 | **v2** | v2 | copy `commit` → `staged`, `git restore --staged` | | |

Bold is what changed. The Output column repeats `action.output`, and the Note column is derived.

## Aha beats

| Beat | Naive model it breaks | Helper that proves it |
|---|---|---|
| **#5 `commit-takes-staged`** | "A commit saves my newest edit." | `versionIn(beat, 'commit')` equals `versionIn(previous, 'staged')`, which is `v2`, while `versionIn(beat, 'file')` is `v3`. |
| **#6 `staging-not-empty`** | "A commit empties the staging area." | `versionIn(beat, 'staged')` is `v2` on beats 4, 5 and 6, and `stagedMatchesCommit(beat)` is true. The output on beat 6 equals the content of that version. |
| **#9 `restore-from-staged`** | "`git restore` goes back to the last commit, and Git can always undo it." | `versionIn(beat, 'file')` equals `versionIn(previous, 'staged')` (`v3`) and not `versionIn(previous, 'commit')` (`v2`). `leftOn(index)` is `v4`, and `gitHasHad('v4', index)` is false. |

Helpers, all pure:

- `versionIn(beat, placeId)`: the version id in a place.
- `stagedMatchesCommit(beat)`: true when both hold the same version, which is what "nothing staged" means.
- `leftOn(index)`: the version, with the place it was in, that was in at least one place on the beat before and is in none now. Undefined on most beats.
- `gitHasHad(versionId, index)`: true when the version was in `staged` or `commit` on this beat or an earlier one.
- `isInOlderCommit(versionId, index)`: true when the version was in `commit` on an earlier beat and is not there now.
- `leavingNote(index)`: the text of the note, from the three helpers above.
- `isFocused(beat, key)`.

## What the beat model's tests must prove

Besides the usual checks (10 beats, unique ids, valid lines, existing focus keys, no two places in one cell, titles of at most 8 words and captions of at most 60):

1. One test per aha beat, as in the table above.
2. **Only the action changes anything.** For every beat after the first: on a copy, the target now holds what the source held on the beat before, and the source and the third place are unchanged. On an edit, only `file` changes. On a look, nothing changes.
3. **The commands copy the right way.** A label always goes with the same two places: `git add` from `file` to `staged`, `git commit` from `staged` to `commit`, `git restore` from `staged` to `file`, `git restore --staged` from `commit` to `staged`.
4. **The code agrees.** The line of each copy beat starts with the action's label. The line of each edit beat writes exactly the content of the new version. Beat 1's version is the one line 1 writes.
5. **Three versions once.** On beat 4 the three places hold three different versions.
6. **Notes.** `leavingNote` gives a text on beats 5 and 9 only, and the two texts are the ones above.
7. **Stable places.** All three places are on every beat, in the same cell.

The test suite does not start Git. The states come from the run recorded above.

## The 2D view on desktop and on a phone

A new view, `WhichVersionIsWhere2D.tsx`, with its positions in `whichVersionIsWhereGeometry.ts`. The arrangement is the same on both: three columns, with the arrow lane below them. So "to the left" means the same on a phone, and the drawing stays low enough to be seen together with its caption.

| Units | Desktop | Phone |
|---|---|---|
| `viewBox` width | 640 | 444 |
| Outer margin, left and right | 12 | 8 |
| Column width | 160 | 132 |
| Gap between columns | 68 | 16 |
| Sum | 24 + 480 + 136 = 640 | 16 + 396 + 32 = 444 |
| `viewBox` height | at most 300 | at most 300 |

**The height is reachable:** a margin of 10, a place of 176 (name 44, card 84, note 40, padding 8), an arrow lane of 60 and a margin of 10 come to 256.

**Text.** Content 14 units in the code font, everything else 12 units, nothing smaller. Estimated with 0.6 of the size for each character of the code font:

- `timeout: 20` (11 characters) needs about 92 units. The phone's card has 116 (132 less 8 on each side).
- The longest arrow label, `git restore --staged` (20 characters), needs about 144 units. It is wider than the gap, so it stands in the lane below the columns, centred between its two places. On a phone it covers 224 to 368 of 444.
- The notes take two lines, `version 1 is in` / `the older commit` and `version 4` / `is gone`.

**Label size**, computed with `labelPx` and `storyContentWidth` from `storyLayout.ts`, `inset: 2`, and no fixed height for the viewer box:

| Page width | Three-Tree Model section | Visualization page |
|---|---|---|
| 360 | 9.2px | 9.2px |
| 390 | 10.1px | 10.1px |
| 1024 | 11.3px | 10.4px |
| 1280 | 16.1px | 15.2px |
| 1536 (code beside the drawing) | 12.8px | 12.3px |

Requirements:

1. 12-unit labels are **at least 10px** at 390, 1024, 1280 and 1536, on **both** pages. At 360 they are at least 9px, as in the other stories. The Visualization column assumes what "What changes on both pages" says about its padding, which takes 48px more than the section page.
2. The `viewBox` is the same on all 10 beats, and no place moves.
3. On a phone the drawing is at most 372 × 252px at 390, so all three places and the arrow show at once.
4. Below `sm`: `usePhoneScreen` and `STORY_PHONE_BLEED`, as in the other stories. The page does not scroll sideways.
5. No text leaves its card, and no arrow or label crosses a card or a note.

**Known exception:** between 640px and about 730px the desktop drawing is used without the sidebar, and labels are below 10px (at 640, about 9.2px in the section and 8.3px on the Visualization page). This comes from the shared breakpoint.

**Not measured:** all numbers here are computed, not read from a browser. The text widths, the real height on a phone, and how much of the page shows around the drawing must be checked when the view is built.

**Both:**

- A version differs by its word and its content, not by colour alone. Text has a contrast of at least 4.5:1, notes included.
- On a copy, a duplicate of the card travels from the source to the target. **The source card stays visible the whole time**, because that is what the story teaches. The arrow points to the target.
- On beat 9, version 4 must be seen leaving your file, and its note appears there.
- Motion follows `useReducedMotion`: without motion, the cards change at once and the arrow still shows.
- The drawing has `role="img"` and a label that names the version in each place on this beat.
- The section shell is the Branch Pointers one, without the 2D/3D switch and without a stored view: code, caption, controls, arrow keys, full screen.

## What changes on both pages

**Three-Tree Model section** (`ThreeTreeModel.tsx`):

- The block "Interactive Three-Tree Flow" (lines 131 to 137) becomes the story, without the white card around it. The shell brings its own frame.
- The story's intro: "One file, four versions, three places. The version numbers are ours: Git does not number a file's versions." Below it, small: "When this story says a version is gone, Git cannot bring it back. Your editor may keep its own history."
- The three cards above it (lines 108 to 128) are clickable today only to set `activeStep`. Without the old tool nothing listens to that, so they become plain cards: no `onClick`, no pointer cursor, no `useState`.
- All other text stays as the correction pull request leaves it.

**Git Visualization page** (`Visualization.tsx`):

- The entry stays, with its key `threetree` and its name **"Three Tree Model"**. Its description becomes "Your file, the staging area and the last commit".
- When it is selected, the story takes the place of the **whole white card**, not only of the grey box inside it. The card's "Reset" and "Guide" buttons have no click handler, and inside both boxes the labels would be about 8.3px at 1024. See approved decision 2.
- The story is wrapped in `max-sm:-mx-6`, like the scenario on this page, because this page has its own `p-6`.
- The three "Learning Objectives" lines of this entry (lines 250 to 256) go.

**Deleted:** `src/features/git/components/visualizations/2d/ThreeTree2D.tsx`. Only these two pages import it (searched on 2026-12-27), and it has no test.

**Not changed:** `Sidebar.tsx` (line 207) and `moduleNavigation.ts` (line 243). The section label stays "Three-Tree Model", so quiz references and links keep working.

**Tests:** the section test holds the label sizes above, the portrait `viewBox` below `sm`, and that beat and view stay together when the phone is turned. One test per page checks that the story shows there.

## Deliberately left out

- Git's object storage, object ids and when content is stored (#270).
- Branches and the movement of `main` on a commit. The Branch Pointers story shows it.
- `git reset` in all its forms (#271), and `git checkout -- <file>`, the older command.
- `git restore --source=<commit>`, and `--staged --worktree` together.
- `git commit -a` and `git commit <file>`. They update the staging area first, which would hide the point of beat 5.
- New (untracked) files, deleted files, staging parts of a file, and merge conflicts.
- What `git status` prints on each beat.
- That version 3 was staged on beat 7 and unstaged on beat 10, so Git still has a stored copy. The learner's file holds version 3 anyway.

## Claim sources

"Report" is `docs/RESEARCH/Git 20_80 Learning Guide.md`. "Run" is the run under "Checked on 2026-12-27", in Git 2.54 on this computer. The documentation pages were read for the research on #269 to #272. They describe a newer release than the one that was run.

| Beat | Claim | Source |
|---|---|---|
| all | The three places are the working tree, the index and HEAD | Pro Git, [Reset Demystified](https://git-scm.com/book/en/v2/Git-Tools-Reset-Demystified) |
| 1 | After a commit all three can hold the same version | Reset Demystified: "all three trees are the same". Run |
| 2, 8 | Saving a file does not stage it | [git-add](https://git-scm.com/docs/git-add): "if you want subsequent changes included in the next commit, then you must run git add again". Run |
| 3, 7 | `git add` copies the file to the staging area, and the file stays | Reset Demystified: "take content in the working directory and copy it to the index"; git-q26. Run |
| 3 | The staging area holds what the next commit records | git-add: "what you use to prepare the contents of the next commit" |
| 4 | `git add` takes the file as it is at that moment | git-add: "only adds the content of the specified file(s) at the time the add command is run" |
| 5 | The commit takes the staged version, not the newest edit | [git-commit](https://git-scm.com/docs/git-commit): "containing the current contents of the index"; git-q03, git-q19. Run |
| 5 | Version 1 is still in the older commit | Report › Git's Content-Addressable Database (each commit is a full snapshot and points to its parent). Run: `git show HEAD~1:config.yml` |
| 6 | `:config.yml` names the staged version | [gitrevisions](https://git-scm.com/docs/gitrevisions): "A colon … followed by a path, names a blob object in the index". Run |
| 6 | A commit does not empty the staging area | Run, and the research's own run: `git ls-files -s` is identical before and after. Reset Demystified |
| 6 | It lists every tracked file with its content, not changes | [gitdatamodel](https://git-scm.com/docs/gitdatamodel): "a list of files and the contents of each file". Run, with a second file |
| 6 | "Nothing staged" means that the index and HEAD match | gitdatamodel: `git status` shows "changes between the index and HEAD" |
| 7 | The new version takes the old one's place in the staging area | Run |
| 8, 9 | Git has no copy of version 4 | Run: no object for its content |
| 9 | `git restore` copies from the staging area | [git-restore](https://git-scm.com/docs/git-restore): "restored from HEAD if --staged is given, otherwise from the index". Run |
| 9 | An edit that was never staged is gone | Pro Git, [Undoing Things](https://git-scm.com/book/en/v2/Git-Basics-Undoing-Things): "Any local changes you made to that file are gone" |
| 9 | Git does not ask first | Run |
| 10 | `--staged` copies from HEAD and changes only the staging area | git-restore: "Specifying --staged will only restore the index". Run |

## Quiz

**git-q14 still makes sense.** It asks which visualization to open to explain `git add` and `git commit`, and its answer is "Three-Tree Model". The section label and the entry's name stay, and the story shows exactly these two commands. Its explanation names the "repository", where the story says "last commit". That is still true, because a commit is stored in the repository, so no edit is needed.

Two questions for `quiz-banks/git.quiz.json`, described here and worded later by the quiz specialist. The bank on `origin/main` ends at git-q31. Both are single-choice and reference `Three-Tree Model` and `Core Workflow`.

- **git-q32: what does `git restore <file>` bring back?** A committed file was changed and staged, then changed again without staging. Then `git restore` is run on it, with no options. Correct: the working file holds the staged version. Wrong answers: it holds the version from the last commit; it keeps the newest edit, because only the staging area changes; the command stops, because the file has staged changes. The explanation says that the newest edit was never staged, so Git cannot bring it back.
- **git-q33: what does `git restore --staged <file>` change?** A file has one version staged and a newer one in the working directory. Correct: only the staging area, which now matches the last commit for this file. Wrong answers: the staging area and the working file; only the working file, which gets the staged version; the last commit, which loses the file.

Neither question may use `config.yml` or the timeout values. git-q33 must not suggest that the file becomes untracked, because that is what `git rm --cached` does.

## UNSOURCED

- Until the correction pull request adds the proposed text, the claims about `git restore` and about what the staging area lists are outside the report. They rest on the Git documentation and the run.
- "Git does not ask first" (beat 9) rests on the run only. No page that says so was looked for.
- "Your editor may keep its own history" (section intro): which editors do so was not checked.

## Approved decisions

The owner approved these with the spec on 2026-12-27.

1. **Beat 6 uses `git show :config.yml`.** It prints `timeout: 20`, so the learner sees at once that the staged version is version 2. `git ls-files -s` prints a 40-character id instead.
2. **The story replaces the whole white card on the Visualization page**, for this entry only. The card's "Reset" and "Guide" buttons do nothing, and the story has working controls of its own. The other entries stay as they are.
3. **The page keeps the name "Repository (.git)" for the third tree**, and the correction pull request adds one sentence there: "The story below shows one part of the repository: the last commit on your branch (HEAD)."
