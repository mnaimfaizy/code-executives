# The fix that disappeared

- Module: git › Visualization (gallery), scenario id `the-fix-that-disappeared`
- Workflow: a customer on version 1.0 reports a bug. You fix it on the release tag, switch back to `main`, and the fix is gone. You find the commit and bring it back.
- Invisible effects it reveals: a commit that no branch or tag leads to still exists; HEAD's reflog lists it when `git log --all` does not; a new branch keeps the same commit, a cherry-pick makes another one.
- Concepts touched: Branching & Merging, History Management, Troubleshooting
- Sources: `docs/RESEARCH/Git 20_80 Learning Guide.md` › "HEAD, Detached HEAD, the Reflog, and Garbage Collection" (lines 104 to 114). The report does not mention the warning that Git prints when you leave, see "Prerequisites". The Git documentation, Git's source and a run supply the rest, see "Claim sources".
- Quiz ids it supports: git-q08 (`git branch` does not switch), git-q17 (the reflog helps with recovery; cherry-pick does not change the original), git-q21 and git-q24 (`git reflog` for a lost commit), plus one new question (see "Quiz")
- Status: approved by the owner on 2026-12-28
- Ticket: #272

Related specs: `ship-a-feature.md` and `branch-pointers.md` are on `main`. "Which Version Is Where?" (#269), "What Does a Commit Write?" (#270) and "Why the Bad Commit Comes Back" (#271) are approved, but not on `main` yet.

## Decided by the owner

1. **It is about rescuing a lost fix** that was made on a release tag. The ticket's own choice (branch now, or walk away) is not used.
2. **Git shows its real warning when you leave, and you miss it.** One commit is lost.
3. **One choice point, two endings**: a new branch, or `git cherry-pick`. The case where the reflog no longer lists the commit gets one sentence, which names `git fsck --lost-found`.
4. **The drawing** has one repository, with no server and no teammate:
   - the commits, with labels for `main`, the tags and HEAD. A detached HEAD points straight at a commit. The lost commit is faded.
   - the reflog, as a short list beside the commits, or below them on a phone. It gains a line whenever HEAD moves.
   - the one fixed file, as a line that shows what your folder has now.
   - the current command and Git's real output, including the warning.
5. **2D only.**
6. **It lives in the scenario gallery** on the Git Visualization page and replaces nothing. Troubleshooting gets a new entry with a link to it.
7. **One new quiz question**, git-q36.
8. **The Git text corrections come first**, in their own pull request.

The owner also approved the outline: the steps below and the takeaway.

**The takeaway.** Switching away did not delete the commit; the reflog still had it. A branch keeps that same commit on the old release. A cherry-pick copies its change onto `main`.

## How it differs from Branch Pointers

Beats 8 to 12 of Branch Pointers explain the mechanism: what a detached HEAD is, that a commit without a label stays until Git cleans up, and how it is deleted in the end. The rescue is only half a sentence there, and the drawing never shows it.

This scenario starts from the symptom. New here: the warning, a log that does not list the commit, reading the reflog, two real rescues, and which version gets the fix. It explains detached HEAD in one sentence. Expiry and deletion are not drawn.

## Prerequisites

The correction pull request (decision 8) is merged before the scenario is built. The lines were checked against `origin/main` at 41308fb.

**This scenario depends on these:**

| Where | Line | It says | Correct |
|---|---|---|---|
| `docs/stories/git/branch-pointers.md` | 103 | "The research found no documented warning when you switch away and leave detached commits behind" | Git prints one: "Warning: you are leaving 1 commit behind, not connected to any of your branches". It is in Git's source, but not in the manual pages that the research read. The story's beats stay correct |
| `Troubleshooting.tsx` | 382 | `git reflog` is the "Command history" | It lists where HEAD was. A command that does not move HEAD, such as `git branch`, adds no line |
| Report | 110 | Only the advice on *entering* the state is mentioned | Add the text below |

**Text for the report**, at the end of line 110:

> When you switch back and no branch or tag leads to your new commits, Git also prints "Warning: you are leaving 1 commit behind, not connected to any of your branches", with the commit's abbreviated id and a `git branch` command that would keep it ([builtin/checkout.c](https://github.com/git/git/blob/v2.54.0/builtin/checkout.c#L1073)).

**Same pull request, but this scenario does not depend on it:** `Troubleshooting.tsx` lines 77 to 79 are in the same category as the new entry. `git reset --soft HEAD~1` followed by `git commit --amend` rewrites the commit *before* the wrong one. The research lists the other corrections. The "~90 days" in `History2D.tsx` goes when #271 deletes that file.

## Checked on 2026-12-28

Both paths were run with Git 2.54.0 (Apple Git-157) on macOS, with an empty `HOME`, no system or global configuration, and fixed names and dates. A second run in another folder gave identical output. Script and logs: `run.sh`, `run-a.log`, `run-b.log`, and `side.sh` and `side.log` for the extra checks, in the session's `run272` folder, outside the repository.

**Before beat 1:** `invoice.js` holds `dueDays = 3` in the commit "Release 1.0", which has the tag `v1.0`. The commit "Add export" adds `export.js`. Before beat 3, you change the number in `invoice.js` to 30.

| Name | Id | Message | Parent | `dueDays` | `export.js` |
|---|---|---|---|---|---|
| `release` | `076f3f1` | Release 1.0 | none | 3 | no |
| `export` | `16be2d3` | Add export | `076f3f1` | 3 | yes |
| `fix` | `a51b077` | Fix due date | `076f3f1` | 30 | no |
| `copy` | `62a394f` | Fix due date | `16be2d3` | 30 | yes |

Your folder was clean after every command, so the file always equals the one in the commit that HEAD leads to.

The extra checks, with fresh dates:

- `git gc` and `git gc --prune=now` both kept the lost commit while the reflog listed it.
- A fresh clone had neither the commit nor these reflog lines.
- With the reflog file deleted, `git fsck --lost-found` printed `dangling commit` and the full id, and `git branch` brought the commit back.
- After the branch path, `git merge fix-1.0` and `git cherry-pick fix-1.0` on `main` both gave `dueDays = 30`.
- **In a terminal, Git adds labels to the log and the reflog**, such as `(HEAD -> main)` and `(tag: v1.0)`. The page shows the output without them, as #271 does, because the drawing has the labels.

**Ids.** The page shows the real ids from the run. A note says that the learner's would be different, as approved for #271.

## Cast

| id | Name tag | Role | Their copy (region) |
|---|---|---|---|
| you | You | developer | your repository of the invoicing app |

## Regions and entities

| Region | Heading | Holds |
|---|---|---|
| `commits` | `Your repository` | The file line, the commit cards, their parent arrows and the labels |
| `reflog` | `HEAD reflog, newest first` | 2 to 6 lines |

**Commit cards**, 3 columns and 2 rows. Each card shows the id and the message.

| | Column 0 | Column 1 | Column 2 |
|---|---|---|---|
| Row 0 | `release` | `export` | `copy` (cherry-pick path only) |
| Row 1 | | `fix` | |

- **Parent arrow**: from a card to the one it was made on top of.
- **Labels** stand on top of the card they point to: `main`, `fix-1.0`, `v1.0`, `v1.0.1`. Tags and branches differ in shape as well as in colour.
- **HEAD**: when it names a branch, one joined label, `HEAD → main`. When it is detached, a separate label `HEAD` directly on the commit.
- **Faded card with the words `no branch or tag`**: no branch, no tag and no HEAD leads to the commit. That is `fix` from main beat 4 to 6 and on the whole cherry-pick path. On main beat 3 HEAD still points to it, so it is not lost yet and not faded.
- **File line**: `invoice.js in your folder: dueDays = 3`.

**Reflog lines** look like `HEAD@{1}  a51b077  commit: Fix due date`. A new line goes on top and the numbers of the others go up by one, as in Git. The line that names `fix` as its commit gets a marker on the beats that focus it.

**Shortened in the drawing only:** Git prints the full 40-character id in `checkout: moving from a51b077cac38… to main`. The drawing shows the first 7 characters. The transcript shows the complete line, and it wraps.

### Types

For `src/features/git/utils/theFixThatDisappearedScenario.ts`. `Choice`, `ScenarioPath` and the shape of `SCENARIO` follow `shipAFeatureScenario.ts`. Its commits and regions are its own and are not reused.

```ts
export type ShotId = 'overview' | 'commits' | 'reflog' | 'commits-reflog';
export type CommitName = 'release' | 'export' | 'fix' | 'copy';
export type BranchName = 'main' | 'fix-1.0';
export type TagName = 'v1.0' | 'v1.0.1';

/** What a commit is. The same on every beat. */
export interface CommitInfo {
  /** First 7 characters of the id from the recorded run. */
  gitId: string;
  message: string;
  parent?: CommitName;
  dueDays: 3 | 30;
  hasExport: boolean;
  cell: { col: number; row: number };
}

export type Head = { branch: BranchName } | { commit: CommitName };

export interface ReflogLine {
  /** Stable; the number in `HEAD@{n}` is the index in the list. */
  id: string;
  commit: CommitName;
  /** The text after the number, with ids of 7 characters. */
  text: string;
}

export interface ScenarioBeat {
  // id, title, caption, shot, focus, actor, time, command, output?, choice?, outcome?
  commits: CommitName[];
  branches: Partial<Record<BranchName, CommitName>>;
  tags: Partial<Record<TagName, CommitName>>;
  head: Head;
  /** Newest first. */
  reflog: ReflogLine[];
}

export const COMMITS: Record<CommitName, CommitInfo>;
```

Whether a card is faded, and what the file line says, comes from the helpers, not from a field.

**Focus keys:** `commit.<name>`, `branch.<name>`, `tag.<name>`, `head`, `file`, `reflog.<line id>`.

## Shots

| Shot | Must keep in frame |
|---|---|
| overview | both regions |
| commits | the commit cards, their labels and the file line |
| reflog | the reflog |
| commits-reflog | the `fix` card and the reflog line that names it |

In 2D everything always shows, so a shot only decides which region gets the heavier outline.

## Paths

```
main (6) ──► choice "How do you bring the fix back?"
                 ├─► branch      (4) ──► ending: the same commit, on the old release
                 └─► cherry-pick (3) ──► ending: a copy of the change, on main
```

13 beats in total. **It fits the limits of ADR 0003:** `main` needs 5 to 10 beats, the other paths 3 to 6, and 24 are allowed. Steps 1 to 6 of the approved outline are `main`. Its steps 7 to 10 become `branch` 1 to 4, and 7 to 9 become `cherry-pick` 1 to 3. The paths never rejoin.

Each beat is the snapshot **after** its command.

### main (6 beats)

| # | id | Time | Command | Shot | Focus | Title | Caption (≤ 60 words) |
|---|---|---|---|---|---|---|---|
| 1 | bug-on-release | Mon 09:15 | `git log --oneline` | commits | `tag.v1.0`, `branch.main`, `file` | A customer finds a bug in version 1.0 | Your invoicing app gives customers 3 days to pay. It should be 30. A customer who uses version 1.0 reports it. The tag `v1.0` names the commit that you released. Your `main` is one commit further: "Add export" is not released yet. |
| 2 | check-out-release | Mon 09:16 | `git checkout v1.0` | commits | `head`, `commit.release` | You check out the release | You want to fix exactly what the customer has, so you check out the tag. A tag is not a branch, so HEAD now points straight at the commit "Release 1.0". That is called a detached HEAD. Git prints a long note about it. |
| 3 | commit-the-fix | Mon 09:20 | `git commit -am "Fix due date"` | overview | `commit.fix`, `head`, `file` | You commit the fix | You change `dueDays` to 30 and commit. The new commit is `a51b077`, on top of "Release 1.0". HEAD moves to it, but no branch does, because HEAD does not name one. The output says `detached HEAD` where the name of your branch would be. |
| 4 | leave-it-behind | Mon 09:30 | `git switch main` | overview | `commit.fix`, `head`, `file` | Git warns you, and you miss it | You go back to `main`. Git warns that you are leaving one commit behind, and prints its id. You read only the last line, `Switched to branch 'main'`. Now no branch, no tag and no HEAD leads to the fix. The file in your folder says 3 again. |
| 5 | not-in-the-log | Mon 09:32 | `git log --oneline --all` | commits | `commit.fix`, `branch.main`, `tag.v1.0` | The log does not list your fix | You notice the 3 and look for your commit. With `--all`, the log starts from every branch, every tag and HEAD, and follows each commit to its parent. None of these ways leads to `a51b077`, so the log lists only the other two. It looks as if Git deleted your fix. |
| 6 | in-the-reflog | Mon 09:33 | `git reflog` | commits-reflog | `reflog.commit-fix`, `commit.fix` | The reflog still lists it | `git reflog` lists where HEAD has been, newest first. The second line is your fix, with its id: `a51b077`. So the commit still exists. The list is only in this copy of the repository, and Git does not keep its lines forever. But now you have the id. How do you bring the fix back? |

Choice point at beat 6: "How do you bring the fix back?"

- `branch`: "Put a new branch on the lost commit, on top of Release 1.0" → path `branch`
- `cherry-pick`: "Copy its change onto main, on top of Add export" → path `cherry-pick`

Both are reasonable. The first suits a corrected version 1.0, the second suits the next version. Neither label says which one the customer needs.

### branch (4 beats)

| # | id | Time | Command | Shot | Focus | Title | Caption (≤ 60 words) |
|---|---|---|---|---|---|---|---|
| 1 | branch-on-the-fix | Mon 09:40 | `git branch fix-1.0 a51b077` | commits | `branch.fix-1.0`, `commit.fix` | A branch now points to your commit | `git branch` with an id puts a new branch on that commit. It is the same commit as before, with the same id. A branch leads to it now, so it is no longer faded. You are still on `main`: the file has not changed, and the reflog has no new line. |
| 2 | switch-to-the-fix | Mon 09:41 | `git switch fix-1.0` | overview | `head`, `file` | You have version 1.0 plus the fix | You switch to the new branch, and `dueDays` is 30. This time HEAD names a branch, so your next commit would move `fix-1.0` along. The folder has no `export.js`, because "Add export" is not part of this branch. You have what the customer has, plus the fix. |
| 3 | tag-the-fix | Mon 09:45 | `git tag v1.0.1` | commits | `tag.v1.0.1`, `tag.v1.0`, `commit.fix` | You tag version 1.0.1 | You tag this commit as `v1.0.1`. The old tag `v1.0` stays where it was. From here you can build a version for the customer that has the fix, but not the unreleased export. |
| 4 | main-still-wrong | Mon 09:46 | `git show main:invoice.js` | commits | `branch.main`, `commit.export` | main still has the bug | This command prints the file as it is on `main`, without switching. It says 3, because your new branch did not change `main`. If you built the next version from `main` now, the bug would be in it again. The fix has to go there too. |

Outcome (ending beat): The branch keeps the commit you made, on top of the old release, and version 1.0.1 can go to the customer without the export. `main` still needs the fix: merge `fix-1.0` into it, or cherry-pick the commit.

### cherry-pick (3 beats)

| # | id | Time | Command | Shot | Focus | Title | Caption (≤ 60 words) |
|---|---|---|---|---|---|---|---|
| 1 | copy-onto-main | Mon 09:40 | `git cherry-pick a51b077` | overview | `commit.copy`, `commit.fix`, `branch.main`, `file` | The same change, in a new commit | `git cherry-pick` takes the change from `a51b077` and records it on `main` as a new commit, on top of "Add export". The message is the same, but the id is new: `62a394f`. The file says 30. The original has not moved, and still no branch or tag leads to it. |
| 2 | release-still-wrong | Mon 09:42 | `git show v1.0:invoice.js` | commits | `tag.v1.0`, `commit.release` | Version 1.0 still has the bug | This command prints the file as it is in version 1.0. It says 3, because a commit does not move a tag. The customer gets the fix when you release a new version from `main`. That version will contain "Add export" too. |
| 3 | both-in-the-reflog | Mon 09:43 | `git reflog` | commits-reflog | `reflog.pick-copy`, `reflog.commit-fix`, `commit.copy`, `commit.fix` | The reflog lists both commits | The copy is on the top line, and your original is two lines below. `main` leads to the copy, so the fix is safe. Only the reflog leads to the original, and not forever. That is fine, unless you want version 1.0 with just the fix. Then give the original a branch. |

Outcome (ending beat): The fix is on `main`, as a copy with a new id, and will be in the next version together with "Add export". Version 1.0 has not changed, and no branch or tag leads to your original commit.

### Full snapshots

`main` points to `export` and `v1.0` to `release` on every beat, except where bold text says otherwise.

| Beat | Commits | HEAD | Other labels | File | Faded | Reflog, newest first |
|---|---|---|---|---|---|---|
| main 1 | release, export | `main` | | 3 | | R2 R1 |
| main 2 | release, export | **`release`** | | 3 | | **R3** R2 R1 |
| main 3 | + **fix** | **`fix`** | | **30** | | **R4** R3 R2 R1 |
| main 4 | release, export, fix | **`main`** | | **3** | **fix** | **R5** R4 R3 R2 R1 |
| main 5 | the same | `main` | | 3 | fix | the same |
| main 6 | the same | `main` | | 3 | fix | the same |
| branch 1 | the same | `main` | **`fix-1.0` → fix** | 3 | **none** | the same |
| branch 2 | the same | **`fix-1.0`** | `fix-1.0` → fix | **30** | | **R6b** R5 R4 R3 R2 R1 |
| branch 3 | the same | `fix-1.0` | `fix-1.0`, **`v1.0.1`** → fix | 30 | | the same |
| branch 4 | the same | `fix-1.0` | `fix-1.0`, `v1.0.1` → fix | 30 | | the same |
| cherry-pick 1 | + **copy** | `main` | **`main` → copy** | **30** | fix | **R6c** R5 R4 R3 R2 R1 |
| cherry-pick 2 | release, export, fix, copy | `main` | `main` → copy | 30 | fix | the same |
| cherry-pick 3 | the same | `main` | `main` → copy | 30 | fix | the same |

| Line | id | Commit | Text in the drawing |
|---|---|---|---|
| R1 | `commit-release` | `076f3f1` | `commit (initial): Release 1.0` |
| R2 | `commit-export` | `16be2d3` | `commit: Add export` |
| R3 | `checkout-release` | `076f3f1` | `checkout: moving from main to v1.0` |
| R4 | `commit-fix` | `a51b077` | `commit: Fix due date` |
| R5 | `switch-main` | `16be2d3` | `checkout: moving from a51b077 to main` |
| R6b | `switch-fix` | `a51b077` | `checkout: moving from main to fix-1.0` |
| R6c | `pick-copy` | `62a394f` | `cherry-pick: Fix due date` |

### The output in the transcript

Copied from the run. The warning on main 4 is complete.

| Beat | Output |
|---|---|
| main 1, main 5 | `16be2d3 Add export`<br>`076f3f1 Release 1.0` |
| main 3 | `[detached HEAD a51b077] Fix due date`<br>` 1 file changed, 1 insertion(+), 1 deletion(-)` |
| branch 1, branch 3 | none: Git prints nothing |
| branch 2 | `Switched to branch 'fix-1.0'` |
| branch 4, cherry-pick 2 | `dueDays = 3` |
| cherry-pick 1 | `[main 62a394f] Fix due date`<br>` Date: Mon Jan 5 09:20:00 2026 +0000`<br>` 1 file changed, 1 insertion(+), 1 deletion(-)` |

main 2. `…` marks the lines that are left out: how to keep commits, how to go back, and how to turn the note off.

```
Note: switching to 'v1.0'.

You are in 'detached HEAD' state. You can look around, make experimental
changes and commit them, and you can discard any commits you make in this
state without impacting any branches by switching back to a branch.
…
HEAD is now at 076f3f1 Release 1.0
```

main 4:

```
Warning: you are leaving 1 commit behind, not connected to
any of your branches:

  a51b077 Fix due date

If you want to keep it by creating a new branch, this may be a good time
to do so with:

 git branch <new-branch-name> a51b077

Switched to branch 'main'
```

main 6. On cherry-pick 3, `62a394f HEAD@{0}: cherry-pick: Fix due date` stands above these lines, and their numbers are one higher.

```
16be2d3 HEAD@{0}: checkout: moving from a51b077cac38c702a6d0b9acc37756af70a9e0ea to main
a51b077 HEAD@{1}: commit: Fix due date
076f3f1 HEAD@{2}: checkout: moving from main to v1.0
16be2d3 HEAD@{3}: commit: Add export
076f3f1 HEAD@{4}: commit (initial): Release 1.0
```

## Aha beats

| Beat | Naive model it breaks | Helper that proves it |
|---|---|---|
| main#6 `in-the-reflog` | "The log does not list it, so Git deleted it." | `isLost(beat, 'fix')` is true and `inReflog(beat, 'fix')` is true |
| branch#1 `branch-on-the-fix` | "A rescue makes the commit again." | `commits` is the same as on main 6. `isLost(beat, 'fix')` turned false, and only `branches` changed |
| cherry-pick#1 `copy-onto-main` | "Cherry-pick moves the lost commit to `main`." | `copy` and `fix` have the same message, and different ids and parents. `isLost(beat, 'fix')` is still true |

Helpers, all pure:

- `historyOf(name)`: a commit and all its parents, from `COMMITS`.
- `headCommit(beat)`: the commit that HEAD leads to, directly or through its branch.
- `isLost(beat, name)`: no branch, no tag and no HEAD leads to the commit. This decides which card is faded.
- `inReflog(beat, name)`: a reflog line names the commit.
- `fileInFolder(beat)`: the file line, from `headCommit`.
- `labelsOn(beat, name)`, `isDetached(beat)`, `isFocused(beat, key)`.
- `routeFor(picks)` and `getTranscript(route)`, as in the Git scenario.

## What the tests must prove

**Shape:** paths `main`, `branch` and `cherry-pick` with 6, 4 and 3 beats; unique ids; one choice, on the last beat of `main`; both options lead to an existing path whose `from` points back; both endings have an outcome. Titles have at most 8 words, captions at most 60.

**For both routes:**

1. `time` never goes backwards, every `actor` is in the cast, and every focus key exists on its beat.
2. HEAD, labels, file and reflog are those in the table of snapshots.
3. The reflog only grows, by at most one line per beat, and always at the top. The commit on its top line is `headCommit(beat)`.
4. It grows exactly when `head` or `headCommit` changes. So `git branch`, `git tag`, `git show`, `git log` and `git reflog` add no line.
5. `isLost` is true for `fix` on main 4 to 6 and on every cherry-pick beat, and for nothing else.
6. On main 1 and main 5, the output lists exactly the commits that `main` and `v1.0` lead to.
7. Every 7-character id in a command, a caption or an output is the `gitId` of a commit on that beat.
8. The output of main 4 contains the complete warning.
9. No beat text gives a number of days.

Plus one test for each aha beat. The test suite does not start Git; the states come from the recorded run.

**The page:** `?section=Visualization&scenario=the-fix-that-disappeared` opens the scenario. The gallery lists both Git scenarios, and Ship a Feature still opens.

## The view on desktop and on a phone

A new view, `TheFixThatDisappeared2D.tsx`, with its positions in `theFixThatDisappearedGeometry.ts`.

| Units | Desktop | Phone |
|---|---|---|
| `viewBox` | 660 × 256 | 410 × 396 |
| Commit region | 376 × 240, left | 396 × 240, top |
| Reflog region | 256 × 240, right | 396 × 134, below |
| Card | 108 × 40, gap 16 | 112 × 40, gap 20 |
| Width check | 8 + 376 + 12 + 256 + 8 = 660; 3 cards: 324 + 32 + 20 = 376 | 7 + 396 + 7 = 410; 3 cards: 336 + 40 + 20 = 396 |
| Reflog line | two rows: number and id, then the text. 34 high | one row, 17 high |

**Heights.** Commit region, both layouts: heading 24, file line 22, labels 20, card 40, gap 14, two rows of labels 40, card 40, `no branch or tag` 18, margins 16: 234 of 240. Reflog on desktop: 24 + 6 × 34 + 10 = 238 of 240. On a phone: 24 + 6 × 17 + 8 = 134. The phone drawing: 7 + 240 + 8 + 134 + 7 = 396.

**Text** is 12 units, nothing smaller. Widths were measured with the macOS system font and Menlo at size 12, not in a browser:

| Text | Needs | Has |
|---|---|---|
| `HEAD → fix-1.0`, bold, the widest label | 90.7, plus padding | 108 |
| `HEAD` and `v1.0` side by side, bold (main 2) | 34.6 + 24.6, plus padding | 108 |
| `no branch or tag` | 93.5 | 108 |
| `Fix due date`, the widest message | 69.2 | 108 |
| `checkout: moving from a51b077 to main`, desktop | 226.4 | 236 |
| The same with its number and id, phone | 122.8 + 226.4 = 349.2, plus a gap | 376 |
| File line | 134.0 + 86.7 = 220.7, plus a gap | 356 |

`v1.0.1` goes in a second row above `HEAD → fix-1.0`. The reflog text on desktop has less than 10 units to spare. Check it first in a browser. If it does not fit, make the commit region narrower, not the text.

**Label size** on the Visualization page, computed from `storyLayout.ts` with `inset: 2` and no fixed height for the viewer box. From 1024px, the page's own padding takes 48px more. These sizes are **computed, not rendered**:

| Page width | 12-unit label | Height of the drawing |
|---|---|---|
| 360 | 10.0px | 330px |
| **375** | **10.4px** | **345px** |
| 390 | 10.9px | 359px |
| 1024 | 10.1px | 216px |
| 1280 | 14.8px | 315px |
| 1536 (the viewer is at most 880px wide) | 16.0px | 341px |

**Known exception:** between 640px and about 745px the desktop drawing is used and labels are below 10px (about 8.1px at 640). It comes from the shared breakpoint, as in the spec for #271.

Requirements:

1. 12-unit labels are at least 10px at every width in the table.
2. On a phone, all of the drawing shows without scrolling inside it. The page does not scroll sideways: `usePhoneScreen`, `STORY_PHONE_BLEED` and the `max-sm:-mx-6` wrapper, as for Ship a Feature.
3. The `viewBox` is the same on all 13 beats and no card moves. Labels move; new reflog lines come in at the top.
4. **The warning must be seen.** On main 4 the transcript scrolls so that the entry *starts* at the top of the panel. Today the panel scrolls to the end of the current entry, and wrapped lines on a phone could push the warning out of sight. This applies to every entry that is higher than the panel.
5. The faded card differs by its words and a dashed outline, not by colour alone. Fade the outline and background, not the text: contrast is at least 4.5:1.
6. The two option buttons stand one above the other and are at least 44px high.
7. Motion follows `useReducedMotion`. The drawing has `role="img"` and a label that names where HEAD is, the file's number and whether the fix is lost.

**The shell.** Cast strip, controls, arrow keys, full screen, transcript, choice, outcome and "Try the other path" work as in `ShipAFeatureScenario.tsx`, without the 2D/3D switch and without a stored view. That file mixes them with its own data and its 3D view, so they have to be taken out to be shared. #264 needs the same shell. Whichever is built first does it, and Ship a Feature must not change.

Its intro line: "A scenario with one choice point. Ids are from a real run. Yours would be different, because an id depends on the author and the time. In a terminal, Git also shows labels such as `(HEAD -> main)`."

**Not measured:** text widths in a browser, the real height on a phone, and how the transcript scrolls.

## What changes on the pages

### Visualization

`Visualization.tsx` gets a second entry in `GIT_SCENARIOS`, after Ship a Feature, with its own wrapper. Nothing is replaced.

Summary for the card: "A customer on version 1.0 reports a bug. You fix it on the release tag and switch back to main, and the fix is gone. Find the commit, and choose how to bring it back."

`ScenarioGallery.tsx` line 70 says "Follow a whole workflow **with a team**, step by step". That is not true for this scenario. New text: "Follow a whole workflow step by step, and choose what happens next." The gallery is shared. On `main` only the Git page uses it, and the JavaScript page will with #264.

### Troubleshooting

**The new entry**, last under "History Issues":

| Field | Text |
|---|---|
| `problem` | Commits missing after leaving a detached HEAD |
| `symptoms` | `Your fix is not in git log, not even with --all`<br>`Warning: you are leaving 1 commit behind, not connected to any of your branches` |
| `cause` | You committed after checking out a tag or a commit instead of a branch. When you switched away, no branch led to the new commit. |
| `solution` | 1. Run git reflog and find the line with your commit message<br>2. Copy the id at the start of that line<br>3. To keep the commit where it was made, put a new branch on it<br>4. To get its change on your current branch, cherry-pick it<br>5. If the reflog no longer lists the commit, try git fsck --lost-found: as long as Git has not removed the commit, it can print its id after the words "dangling commit" |
| `commands` | `git reflog # Find the id of the lost commit`<br>`git branch my-fix <id> # Put a new branch on it`<br>`git cherry-pick <id> # Or copy its change onto the current branch`<br>`git fsck --lost-found # If the reflog no longer lists it` |
| `prevention` | Create a branch before you commit on a tag: git switch -c my-fix v1.0 |
| `link` | "See it step by step: The fix that disappeared" → `/git?section=Visualization&scenario=the-fix-that-disappeared` |

Step 5 is the one sentence of decision 3. The scenario itself does not repeat it.

**A link field.** Entries have none today, and TypeScript infers their type from the data. Add an interface and use it for all four categories:

```ts
interface Issue {
  problem: string;
  symptoms: string[];
  cause: string;
  solution: string[];
  commands: string[];
  prevention: string;
  /** A scenario or story that shows this problem. */
  link?: { label: string; to: string };
}
```

If an entry has a `link`, a React Router `Link` with its label stands between the commands and the prevention box. The other entries look the same as before.

**The search needs a fix.** Today it looks only in the selected category, and "Merge Conflicts" is selected when the page opens. So "detached" would find nothing. The change:

- With text in the search field, the page searches all four categories, and each result shows the name of its category.
- With an empty field, it shows the selected category, as today.
- A click on a category clears the search field.

**Tests** (`Troubleshooting.test.tsx`, new): "detached" finds the entry right after the page opens; the link has the address above; an empty search shows the selected category; a click on a category clears the search.

`Sidebar.tsx` and `moduleNavigation.ts` do not change.

## Quiz

One question for `quiz-banks/git.quiz.json`, described here and worded later by the quiz specialist. The bank on `origin/main` ends at git-q31. git-q32 to git-q35 are reserved by #269, #270 and #271.

- **git-q36: how does a lost fix reach customers on an old release?** Single choice, references `Troubleshooting` and `Branching & Merging`. A developer checked out an old release tag, committed a fix there and switched back to `main`. `git reflog` lists the commit. Customers on that release need the fix, without the newer work on `main`. Correct: put a new branch on the lost commit and release from it. Wrong answers: cherry-pick it onto `main` and release from there, because that includes the newer work; run `git log --all` and release the newest commit it lists, because it does not list the fix; write the fix again on `main`, because Git deleted the commit.

The explanation says that the lost commit is already on top of the old release, so a branch on it contains the release and the fix only. The question may not use invoices, a due date or an export. No wrong answer may cherry-pick onto a branch made from the old tag, because that would work too.

**Existing questions:** all 31 were read, and none becomes wrong. git-q21 and git-q24 also lead to `git reflog`, but after a reset. git-q17 already says that a cherry-pick does not change the original.

**Existing page text that would be wrong or contradict this:** line 382 of `Troubleshooting.tsx` and line 103 of `branch-pointers.md` (see "Prerequisites"), and line 70 of `ScenarioGallery.tsx` (see above).

## Deliberately left out

- How long the reflog keeps a line, and when Git deletes a commit. Branch Pointers shows expiry. The defaults for entries that are still reachable differ between Git versions.
- `git switch -c` before the fix, which would have avoided the problem. It is in the entry's prevention text.
- Other ways into a detached HEAD: bisect, a submodule, a CI job, a stopped rebase.
- Several lost commits. `git fsck --lost-found` then prints only the newest one of a row.
- `git fsck --lost-found` also writes a file in `.git/lost-found`.
- Pushing the branch and the tag, building the release, and conflicts during the cherry-pick.
- Annotated tags. `git tag v1.0.1` makes a lightweight one.

## Claim sources

"Report" is `docs/RESEARCH/Git 20_80 Learning Guide.md`. "Run" is the run under "Checked on 2026-12-28". "Research" is the research for this ticket, which ran the same commands with the same ids. The documentation was read on 2026-12-28.

| Beat | Claim | Source |
|---|---|---|
| main 1 | A tag names the released commit | Report, line 58. Run |
| main 2 | Checking out a tag points HEAD straight at the commit | Report, line 110; [git-checkout](https://git-scm.com/docs/git-checkout): the default "when \<commit\> is not a branch name". Run |
| main 3 | HEAD moves, no branch does | Report, line 110: "without affecting any branch". Run |
| main 4 | Git prints the warning, with the id | [builtin/checkout.c, v2.54.0](https://github.com/git/git/blob/v2.54.0/builtin/checkout.c#L1073). Run |
| main 4, 5 | No branch or tag leads to the fix, and the log does not list it | [git-log, `--all`](https://git-scm.com/docs/git-log): "all the refs in refs/, along with HEAD". Run: `git for-each-ref --contains` prints nothing |
| main 6 | The reflog lists the fix, newest line first | Report, line 112. Run |
| main 6 | The commit still exists | Run: `git cat-file -t` prints `commit` |
| main 6 | The list is only in this copy | Report, line 112: "in the local repository". Run: a clone does not have it |
| main 6, cherry-pick 3 | Git does not keep the lines forever | Report, line 114: entries expire. [git-reflog](https://git-scm.com/docs/git-reflog) |
| branch 1 | `git branch` with an id makes a branch there and does not switch | Report, lines 106 and 112; [git-branch](https://git-scm.com/docs/git-branch): "it will not switch the working tree to it". Run |
| branch 2 | The folder matches the branch: 30, no `export.js` | Report, line 106; [git-switch](https://git-scm.com/docs/git-switch): "updated to match the branch". Run |
| branch 2 | The next commit would move `fix-1.0` | git-switch: "All new commits will be added to the tip of this branch" |
| branch 3, cherry-pick 2 | The old tag does not move | Report, line 58; [gitglossary, "tag"](https://git-scm.com/docs/gitglossary): "a tag is not updated by the commit command". Run |
| branch 4 | `main` still says 3 | Run |
| branch outcome | A merge or a cherry-pick brings the fix to `main` | Run, both as extra checks |
| cherry-pick 1 | The change is recorded as a new commit, and the original stays | [git-cherry-pick](https://git-scm.com/docs/git-cherry-pick): "apply the change each one introduces, recording a new commit for each"; git-q17. Run |
| cherry-pick 2 | A version from `main` contains "Add export" too | Run: `export` is a parent of `copy` |
| cherry-pick 3 | The reflog lists both, two lines apart | Run |
| Troubleshooting | `git fsck --lost-found` prints the id when the reflog no longer lists the commit | [git-fsck](https://git-scm.com/docs/git-fsck). Run, with the reflog file deleted. Research |

## UNSOURCED

- Until the correction pull request adds the proposed text, the warning on main 4 is outside the report.
- That people miss this warning is the owner's choice for the scenario. No source says how often it happens.
- Only Git 2.54.0 on macOS was run. The exact words of the output in other versions were not checked.

## Approved decisions

The owner approved these with the spec on 2026-12-28:

1. **The Troubleshooting search looks in all four categories at once**, and each result shows its category. Today it looks only in the selected one, so "detached" would find nothing until the learner opens "History Issues".
2. **The gallery's intro drops the words "with a team".** You are alone in this scenario, and the sentence stands above every scenario in the gallery.
