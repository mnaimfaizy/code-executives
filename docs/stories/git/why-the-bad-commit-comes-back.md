# Why the Bad Commit Comes Back

- Module / section: git › History Management (and the "History Management" entry on the Visualization page)
- Story id: `why-the-bad-commit-comes-back`
- Question: You pushed a bad commit, and a teammate already has it. Why does it come back after you reset it, and what removes its change for everyone?
- Sources: `docs/RESEARCH/Git 20_80 Learning Guide.md` › "Remotes, Remote-Tracking Branches, and Push Rules", "HEAD, Detached HEAD, the Reflog, and Garbage Collection" and "Common Mistakes and How to Fix Them". The report recommends revert for a pushed commit, but does not show what goes wrong with reset, see "Prerequisites". The Git documentation and a run supply the rest, see "Claim sources". Quiz ids it supports: git-q11 (revert for a commit the whole team has), git-q17 (revert adds a commit), git-q12 (a rejected push), git-q24 (the reflog after a reset), plus one new question (see "Quiz").
- Status: approved by the owner on 2026-12-28
- Ticket: #271

Related specs: "Which Version Is Where?" (#269) and "What Does a Commit Write?" (#270). Both are approved, but not on `main` yet. `ship-a-feature.md` and `branch-pointers.md` are on `main`.

## Decided by the owner

1. **The story is about undoing a bad commit that a teammate already has.** Reset brings it back later without an error. Revert removes its change safely.
2. **One continuous story, not a scenario**: reset is tried first, then the mistake is fixed with revert.
3. **Rebase is not in the beats.** One sentence on the page says that rebase has the same problem with shared commits, and points to Ship a Feature.
4. **The drawing** has three rows of commits: your copy, the server, Ben's copy. `main` labels are in every row, `origin/main` labels in your row and Ben's. The bad commit is faded in your row once no branch points to it, with the label "in your reflog". The current command and the key lines of Git's real output appear beside the drawing.
5. **2D only.**
6. The story **replaces `History2D` in both places**: the History Management section and the "History Management" entry on the Git Visualization page. `History2D` is then deleted. The section keeps its operation buttons and command lists for all five operations.
7. The quiz gets **one new question**, git-q35.
8. A **separate pull request with Git text corrections** is merged first.

The owner also approved the outline: these 11 beats and the takeaway.

**The takeaway.** Reset only moved your branch, so Ben's copy could bring the commit back. Revert added a commit that everyone receives. The bad commit stays in the history, but its change is undone.

## Prerequisites

The correction pull request (decision 8) must be merged before the story is built. The lines were checked against `origin/main` at 41308fb.

**Statements this story depends on:**

| Where | Line | It says | Correct |
|---|---|---|---|
| Report | 196 | `git reset --hard` "discards the commits and all changes completely" | Beats 2 and 4: the branch moves back, and the commit stays in your reflog. Changes that were never committed are lost |
| Report | 145 | Rebase works "by moving the commits" | It makes new commits. Line 130 of the report says so. The page's sentence about rebase depends on it |

`History2D.tsx` contradicts the story too: lines 572, 576 and 580 say that reset "Moves HEAD" (it moves the branch that HEAD names), and lines 584, 618, 667 and 1025 say that the reflog keeps commits for "~90 days" (for a commit that the branch no longer reaches, the default is 30). The story deletes that file, so correcting it first is optional.

The research lists two more mistakes that belong in the same pull request, although this story does not depend on them: the report's line 192 (`--amend` "without creating a new one") and the missing `--mixed` on line 196.

**Text the report needs.** Proposed after line 200, at the end of the part about reset and revert:

> **Undoing a commit that others already have.** `git reset` moves a branch in your own repository only. The server then rejects a normal push, because a push may only fast-forward a branch ([git-push, Push Rules](https://git-scm.com/docs/git-push)). `git push --force` moves the server's branch back, but it does not change the other clones. If a teammate's `main` still has the commit, `git pull` with Git's default settings answers "Already up to date.", because the server's `main` is an ancestor of theirs ([git-merge](https://git-scm.com/docs/git-merge)). Their next normal push is a fast-forward, so it puts the commit back on the server.
>
> `git revert` records a new commit that reverses "the effect of some earlier commits" ([git-revert](https://git-scm.com/docs/git-revert)). The branch only moves forward, so a normal push works, and teammates receive the new commit when they pull. The reverted commit stays in the history.

## Code

```sh
# you
git log --oneline
git reset --hard HEAD~1
git push
git push --force
# Ben
git add cart.js && git commit -m "Add cart"
git pull
git push
# you
git pull
git revert --no-edit HEAD~1
git push
# Ben
git pull
```

15 lines, 11 of them commands, one for each beat. The four comments say whose terminal the next lines run in, so the block is not one script.

**Before line 2:** `discount.js` holds `rate = 0.10` in the commit "Add discount" and `rate = 10` in the commit "Change rate". You made both and pushed them to the server, and Ben has cloned it. Before line 7, Ben writes `cart.js`.

### Checked on 2026-12-28

The 11 commands were run in this order with Git 2.54.0 (Apple Git-157) on macOS: a bare repository as the server, two clones, an empty `HOME`, no system or global configuration, and fixed names and dates. A second run in another folder gave the same ids and the same states. Script and output: `run.sh`, `run-a.log` and `run-b.log` in the session's `run271` folder, outside the repository.

| Beat | Your `main` | Your `origin/main` | Server's `main` | Ben's `main` | Ben's `origin/main` | Rate: you, server, Ben |
|---|---|---|---|---|---|---|
| 1 | bad | bad | bad | bad | bad | 10, 10, 10 |
| 2 | **discount** | bad | bad | bad | bad | **0.10**, 10, 10 |
| 3 | discount | bad | bad | bad | bad | 0.10, 10, 10 |
| 4 | discount | **discount** | **discount** | bad | bad | 0.10, **0.10**, 10 |
| 5 | discount | discount | discount | **cart** | bad | 0.10, 0.10, 10 |
| 6 | discount | discount | discount | cart | **discount** | 0.10, 0.10, 10 |
| 7 | discount | discount | **cart** | cart | **cart** | 0.10, **10**, 10 |
| 8 | **cart** | **cart** | cart | cart | cart | **10**, 10, 10 |
| 9 | **revert** | cart | cart | cart | cart | **0.10**, 10, 10 |
| 10 | revert | **revert** | **revert** | cart | cart | 0.10, **0.10**, 10 |
| 11 | revert | revert | revert | **revert** | **revert** | 0.10, 0.10, **0.10** |

Bold is what changed. Every row matches the approved outline. The working folders of both clones were clean after every command, so each `discount.js` equals the one in that clone's `main`.

| Short name | Id | Message | Parent | Holds |
|---|---|---|---|---|
| discount | `0696898` | Add discount | none | `rate = 0.10` |
| bad | `4a871da` | Change rate | `0696898` | `rate = 10` |
| cart | `7093671` | Add cart | `4a871da` | `rate = 10`, `cart.js` |
| revert | `22fd309` | Revert "Change rate" | `7093671` | `rate = 0.10`, `cart.js` |

The same work also showed:

- **Beats 2 and 3: a branch label still points to the bad commit in your copy**, your `origin/main`. It moves on beat 4. So the bad commit fades on beat 4, not on beat 2.
- On beat 4, `git reflog` lists `4a871da HEAD@{1}: commit: Change rate`. `ORIG_HEAD` names the same commit. That is why the label says "in your reflog", not "only".
- On beat 4, the test server still had the commit as an object, but no branch that led to it, and it kept no reflog. This says nothing about GitHub or another host, so no caption mentions it.
- On beat 3, following the hint and running `git pull` fast-forwards you to the bad commit.
- On beat 6, Ben can also push without pulling first. That works too, and gives the same result as beat 7.
- `--force-with-lease` on beat 4 succeeds as well, so it would not prevent this.

**The result depends on Ben's settings.** With `git pull --rebase` on beat 6, Git left the bad commit out: Ben's history became "Add discount", "Add cart", the rate was 0.10, and his push did not bring the commit back. The story uses Git's default settings, and the intro says so, see approved decision 2.

### How the page names commits

The cards and the output show the ids from the run, 7 characters each. The learner sees that the commit that comes back has the **same id**, `4a871da`. A commit id also depends on the author and the time, so a learner who repeats this gets other ids. The intro says that, see approved decision 1.

### The output on the page

The panel below the code shows these lines, copied from the run. Long lines wrap on a phone, as in Ship a Feature.

| Beat | Output |
|---|---|
| 1 | `4a871da Change rate`<br>`0696898 Add discount` |
| 2 | `HEAD is now at 0696898 Add discount` |
| 3 | ` ! [rejected]        main -> main (non-fast-forward)`<br>`hint: Updates were rejected because the tip of your current branch is behind`<br>`hint: its remote counterpart. If you want to integrate the remote changes,`<br>`hint: use 'git pull' before pushing again.` |
| 4 | ` + 4a871da...0696898 main -> main (forced update)` |
| 5 | `[main 7093671] Add cart` |
| 6 | ` + 4a871da...0696898 main       -> origin/main  (forced update)`<br>`Already up to date.` |
| 7 | `   0696898..7093671  main -> main` |
| 8 | `Updating 0696898..7093671`<br>`Fast-forward`<br>` discount.js \| 2 +-` |
| 9 | `[main 22fd309] Revert "Change rate"` |
| 10 | `   7093671..22fd309  main -> main` |
| 11 | `Updating 7093671..22fd309`<br>`Fast-forward`<br>` discount.js \| 2 +-` |

(The `\|` is a plain `|` on the page.) Left out: the `To` and `From` lines with the path of the test server, the other `error` and `hint` lines on beat 3, the lines about `cart.js` on beat 8, and the counts and dates. The panel's title says "Git's output, key lines".

## Regions and entities

Three rows, always in this order. The server is in the middle, so every push and pull crosses one gap.

| Region | Name on the page | Labels it can have |
|---|---|---|
| `you` | `Your copy` | `main`, `origin/main` |
| `server` | `The server` | `main` |
| `ben` | `Ben's copy` | `main`, `origin/main` |

Four columns, one for each commit. A commit has the same column in every row, and a cell stays empty until its row gets the commit.

| Column 0 | Column 1 | Column 2 | Column 3 |
|---|---|---|---|
| `discount` | `bad` | `cart` | `revert` |

- **Commit card**: the id and the message. The bad commit also has the word `bad` after its id, in every row and to the end.
- **Parent arrow**: from a commit to the one before it, on its left.
- **Labels** stand on top of the card that they point to. When a command moves a branch, its label moves to another card.
- **Faded card with "in your reflog"**: the bad commit in your row, beats 4 to 7. It has no label on it and none to its right.
- **The rate**: on the right in each row's heading, `discount.js: rate = 10`. In a clone it is the file in the folder. On the server it is the file in the commit that `main` points to, because the server has no folder with files.
- **`runs this`**: a tag in the heading of the person who runs the command.
- **The server row draws only what its `main` contains.** On beats 4 to 6 the bad commit is not there. The row says nothing about what the server still stores.

**Transfer line.** In the gap between two rows, an arrow and a short text say what a push or a pull did. The arrow points to the row that it changes.

| Beat | Gap | Arrow | Text |
|---|---|---|---|
| 3 | you, server | down, crossed out | `push rejected` |
| 4 | you, server | down | `push --force: main loses Change rate` |
| 6 | server, Ben | down | `pull: main stays, origin/main moves back` |
| 7 | server, Ben | up | `push: main gains Change rate, Add cart` |
| 8 | you, server | up | `pull: main gains Change rate, Add cart` |
| 10 | you, server | down | `push: main gains Revert "Change rate"` |
| 11 | server, Ben | down | `pull: main gains Revert "Change rate"` |

### Types: a snapshot of its own

`shipAFeatureScenario.ts` has clones, a server and labels too, but its ids, grid and pull request are its own, and its state `reflog-only` is the wording that decision 4 rules out. The colours, the heading and the parent arrows of `ShipAFeature2D.tsx` are the model for the new view. For `src/features/git/utils/whyTheBadCommitComesBackStory.ts`:

```ts
export type ShotId = 'overview' | 'you' | 'you-server' | 'ben' | 'server-ben';
export type RegionId = 'you' | 'server' | 'ben';
export type PersonId = Exclude<RegionId, 'server'>;
export type CommitName = 'discount' | 'bad' | 'cart' | 'revert';

/** What a commit is. The same in every region and on every beat. */
export interface CommitInfo {
  /** First 7 characters of the id from the recorded run. */
  gitId: string;
  message: string;
  parent?: CommitName;
  /** The content of discount.js in this commit. */
  rate: 'rate = 0.10' | 'rate = 10';
}

export interface CommitCard {
  /** e.g. `you.bad` */
  id: string;
  commit: CommitName;
  /** `reflog`: no branch label in this region leads to it any more. Only in `you`. */
  state: 'live' | 'reflog';
  cell: { col: number; row: number };
}

export interface Region {
  id: RegionId;
  commits: CommitCard[];
  /** `originMain` is absent on the server. */
  refs: { main: CommitName; originMain?: CommitName };
}

export interface Transfer {
  command: 'push' | 'push --force' | 'pull';
  /** The clone on the other side is always the server. */
  clone: PersonId;
  rejected?: true;
}

export interface StoryBeat {
  id: string;
  title: string;
  caption: string;
  line: number;
  shot: ShotId;
  actor: PersonId;
  output: string;
  /** Always all three. */
  regions: Record<RegionId, Region>;
  transfer?: Transfer;
  focus: string[];
}

export const COMMITS: Record<CommitName, CommitInfo>;
```

`cell.row` is the region's row (0, 1, 2), and `cell.col` is the commit's column. Focus keys are `<region>.<commit>`, `<region>.main`, `<region>.originMain`, `<region>.rate` and `transfer`.

## Shots

| Shot | Must keep in frame | Used on |
|---|---|---|
| overview | all three rows | 1, 11 |
| you | your row | 2, 9 |
| you-server | your row, the server's row and the gap between them | 3, 4, 8, 10 |
| ben | Ben's row | 5 |
| server-ben | the server's row, Ben's row and the gap between them | 6, 7 |

In 2D everything always shows, so a shot only decides which rows get the heavier outline. `overview` draws them alike.

## Beats

Each beat is the snapshot **after** its line has run.

| # | id | Line | Shot | Focus | Title | Caption (≤ 60 words) |
|---|---|---|---|---|---|---|
| 1 | everyone-has-it | 2 | overview | `you.bad`, `server.bad`, `ben.bad` | All three have the bad commit | The rate in `discount.js` should be 0.10, which is 10 percent. Your commit "Change rate" made it 10 by mistake. You pushed that commit, and Ben already has it. So it is in three places: your copy, the server and Ben's copy. How do you undo it for everyone? |
| 2 | reset-moves-your-main | 3 | you | `you.main`, `you.rate`, `you.originMain` | git reset changes only your copy | `HEAD~1` means the commit before the newest one. The reset moves your `main` back to it, and `--hard` puts the file back too: the rate is 0.10. The server and Ben still have the bad commit. Your label `origin/main` shows where the server's `main` was when you last contacted it. |
| 3 | push-rejected | 4 | you-server | `transfer`, `server.main`, `you.main` | Git rejects your push | The server's `main` has a commit that your `main` no longer has. A normal push can only add commits to a branch, not take one away, so Git rejects it. The hint suggests `git pull`. Don't follow it here: a pull would bring the bad commit straight back to you. |
| 4 | force-push | 5 | you-server | `server.main`, `you.originMain`, `you.bad`, `transfer` | A force push moves the server back | `--force` skips that check, and the server's `main` moves back. In your copy, no branch leads to the bad commit now, so it is faded. It is not deleted: your reflog, the record of where your branches and HEAD were, still lists it. Your copy and the server look fixed. Ben's copy has not changed. |
| 5 | ben-commits | 7 | ben | `ben.cart`, `ben.bad`, `ben.main` | Ben adds a commit on top | Ben does not know about the reset. His `main` still has the bad commit, and he commits "Add cart" on top of it. The parent of his new commit is the bad commit. So every branch that contains "Add cart" also contains "Change rate". |
| 6 | pull-keeps-it | 8 | server-ben | `ben.originMain`, `ben.main`, `ben.bad`, `transfer` | Ben's pull does not remove it | Ben pulls. The line with `(forced update)` says that his `origin/main` moved back. Then Git prints `Already up to date.`, because his `main` already contains every commit on the server's `main`. It also contains two more, and this pull does not take them away. Git shows no error and no warning. |
| 7 | push-brings-it-back | 9 | server-ben | `server.bad`, `server.cart`, `server.main`, `transfer` | Ben's normal push brings it back | Ben pushes, without `--force`. To Git, his `main` is simply two commits ahead of the server's, so it accepts the push. The server's `main` now has "Add cart", and under it the bad commit, with the same id as before. Ben did nothing wrong, and Git showed no error. |
| 8 | your-pull | 11 | you-server | `you.bad`, `you.main`, `you.rate`, `transfer` | Your pull brings the bad rate back | You pull, and your `main` moves forward to "Add cart". The bad commit is on your `main` again, so it is no longer faded, and the rate is 10. Your reset and your force push moved two branches: yours and the server's. They did not touch Ben's `main`, so the commit could come back. |
| 9 | revert-adds | 12 | you | `you.revert`, `you.bad`, `you.cart`, `you.rate` | git revert adds a new commit | Now `HEAD~1` is the bad commit. `git revert` does not remove it. It adds a new commit that undoes its change, so the rate is 0.10 again. "Add cart" stays, because revert undoes only what the bad commit changed. `--no-edit` accepts the message that Git suggests. |
| 10 | plain-push | 13 | you-server | `server.revert`, `server.main`, `server.rate`, `transfer` | This time a normal push works | You push, without `--force`. Your `main` contains every commit on the server's `main`, plus one more, so Git accepts it. The rate on the server is 0.10. No commit was taken away, so Ben's copy has nothing to bring back. |
| 11 | everyone-gets-the-fix | 15 | overview | `ben.revert`, `ben.cart`, `ben.rate`, `you.bad`, `server.bad`, `ben.bad` | Ben gets the fix with a pull | Ben pulls and receives the revert. His rate is 0.10, and his cart work is still there. The bad commit stays in the history of all three, but its change is undone. Reset only moved your branch, so Ben's copy could bring the commit back. Revert added a commit that everyone receives. |

11 beats. Reset is beats 2 to 4, the commit comes back on beats 5 to 8, and revert is beats 9 to 11.

### Full snapshots

| # | Your commits | Server's commits | Ben's commits | Actor | Transfer |
|---|---|---|---|---|---|
| 1 | discount, bad | discount, bad | discount, bad | you | none |
| 2 | discount, bad | discount, bad | discount, bad | you | none |
| 3 | discount, bad | discount, bad | discount, bad | you | you, `push`, rejected |
| 4 | discount, bad (`reflog`) | discount | discount, bad | you | you, `push --force` |
| 5 | discount, bad (`reflog`) | discount | discount, bad, cart | ben | none |
| 6 | discount, bad (`reflog`) | discount | discount, bad, cart | ben | ben, `pull` |
| 7 | discount, bad (`reflog`) | discount, bad, cart | discount, bad, cart | ben | ben, `push` |
| 8 | discount, bad, cart | discount, bad, cart | discount, bad, cart | you | you, `pull` |
| 9 | discount, bad, cart, revert | discount, bad, cart | discount, bad, cart | you | none |
| 10 | discount, bad, cart, revert | all four | discount, bad, cart | you | you, `push` |
| 11 | all four | all four | all four | ben | ben, `pull` |

Every card is `live` unless the table says `reflog`. The labels on each beat are in the table under "Checked on 2026-12-28".

## Aha beats

| Beat | Naive model it breaks | Helper that proves it |
|---|---|---|
| **#6 `pull-keeps-it`** | "After a pull, Ben's copy is the same as the server's." | `isAncestor(server.main, ben.main)` is true, which is what "Already up to date." means. `contains(beat, 'ben', 'bad')` is still true and `contains(beat, 'server', 'bad')` is false. |
| **#7 `push-brings-it-back`** | "A force push removes a commit for good." | `contains(beat, 'server', 'bad')` is false on beats 4 to 6 and true on beat 7. The transfer is a plain `push`, and `isFastForward` from the server's old `main` to its new one is true. |
| **#9 `revert-adds`** | "Revert goes back to the version before the bad commit." | `gained(8, 'you')` is exactly `revert`, and nothing is lost. `bad` and `cart` are still on your `main`, and `rateOn(beat, 'you')` is `rate = 0.10`. |

Helpers, all pure. `index` counts from 0, so `gained(8, 'you')` is beat 9:

- `historyOf(name)`: a commit and all its parents, from `COMMITS`.
- `isAncestor(a, b)`: true when `a` is in `historyOf(b)`.
- `isFastForward(from, to)`: the same check, under the name the push rule uses.
- `contains(beat, region, name)`: true when the region's `main` has the commit.
- `reachable(beat, region)`: the commits that the region's labels lead to.
- `gained(index, region)` and `lost(index, region)`: the commits that the region's `main` got or no longer has, compared with the beat before.
- `rateOn(beat, region)`: the rate in the commit that the region's `main` points to.
- `transferText(index)`: the text of the transfer line, from the helpers above.
- `tagFor(card)`: `in your reflog` or nothing.
- `isFocused(beat, key)`.

## What the beat model's tests must prove

Besides the usual checks (11 beats, unique ids, valid lines, existing focus keys, no two cards in one cell, titles of at most 8 words and captions of at most 60):

1. One test per aha beat, as in the table above.
2. **The labels and rates** on every beat are those of the recorded run.
3. **The push rule.** Every accepted plain `push` is a fast-forward of the server's `main`. The rejected push on beat 3 is not, and neither is the `push --force` on beat 4.
4. **Pulls.** After a pull, the clone's `originMain` equals the server's `main`. The clone's `main` never loses a commit.
5. **Only the right row changes.** A command without a transfer changes only the actor's row. A push or a pull changes only the two rows it connects. Ben's row is the same on beats 1 to 4.
6. **Faded means no branch.** A card has the state `reflog` exactly when `reachable` does not contain it. That is `you.bad` on beats 4 to 7 and nothing else.
7. **The same commit.** `bad` has one id, one parent and one column in every row and on every beat.
8. **The output agrees.** Every id in an output is a commit's `gitId`. The two ids of a push or pull line are the old and the new position of the label that it moves.
9. **The code agrees.** Every beat's line contains its command, and the last comment above it names the actor.
10. **The transfer texts** are the seven above, on those beats only.
11. **The wording.** No beat text says "reflog only", and none says that the server deleted or kept the commit.

The test suite does not start Git. The states come from the run recorded above.

## The 2D view on desktop and on a phone

A new view, `WhyTheBadCommitComesBack2D.tsx`, with its positions in `whyTheBadCommitComesBackGeometry.ts`. Both layouts have three rows and four columns, so time always runs to the right. On a phone the cards are narrower and higher.

| Units | Desktop | Phone |
|---|---|---|
| `viewBox` | 640 × 340 | 410 × 420 |
| Outer margin, left and right | 10 | 7 |
| Card width | 140 | 90 |
| Gap between cards | 20 | 12 |
| Sum | 20 + 560 + 60 = 640 | 14 + 360 + 36 = 410 |
| Card | 40 high: the id, then the message on one line | 54 high: the id, then the message on up to two lines |
| Labels `main` and `origin/main` on one card | side by side, 18 high | one above the other, 36 high. `main` is next to the card |
| Gap between rows, for the transfer line | 24 | 24 |

**The heights are reachable:**

| | Your row | Server | Ben's row | Gaps and margins | Sum |
|---|---|---|---|---|---|
| Desktop | 20 heading + 20 labels + 40 card + 18 tag + 4 = 102 | 20 + 20 + 40 + 6 = 86 | 86 | 48 + 12 | 334 of 340 |
| Phone | 20 + 38 + 54 + 18 + 4 = 134 | 20 + 20 + 54 + 6 = 100 | 20 + 38 + 54 + 6 = 118 | 48 + 12 | 412 of 420 |

**Text.** All text is 12 units, nothing smaller. Widths measured with the macOS system font and Menlo at size 12, not in a browser:

| Text | Needs | Has |
|---|---|---|
| `"Change rate"` (second line of the revert card, phone) | 80.6, regular weight | 90 |
| `4a871da bad` (code font, phone) | 79.5 | 90 |
| `Revert "Change rate"` (desktop) | 120.5 | 140 |
| `main` and `origin/main` side by side (desktop) | 97.3, plus padding | 140 |
| Longest transfer line, `pull: main stays, origin/main moves back` | 244.2, bold | 396 on a phone |
| Longest heading: `Ben's copy`, `runs this`, `discount.js: rate = 0.10` | 66.3 + 52.9 + 173.4 = 292.6, plus padding | 396 on a phone |

The messages on the cards are in regular weight: in bold, `"Change rate"` has only 1.5 units on each side. This card is the first one to check in a browser. If it does not fit, make the gap between the cards smaller, not the text.

**Label size**, computed with the formulas in `storyLayout.ts`, `inset: 2`, and no fixed height for the viewer box. These sizes are **computed, not rendered**:

| Page width | History Management section | Visualization page | Drawing height, section |
|---|---|---|---|
| 360 | 10.0px | 10.0px | 350px |
| **375** | **10.4px** | **10.4px** | **366px** |
| 390 | 10.9px | 10.9px | 381px |
| 1024 | 11.3px | 10.4px | 321px |
| 1280 | 16.1px | 15.2px | 457px |
| 1536 (code beside the drawing) | 12.8px | 12.3px | 363px |

Requirements:

1. 12-unit labels are **at least 10px** at every width in the table, on **both** pages. The Visualization column counts 48px more padding, and follows approved decision 3.
2. The `viewBox` is the same on all 11 beats, and no card moves. Only labels move.
3. On a phone all three rows show at once, without scrolling inside the drawing.
4. Below `sm`: `usePhoneScreen` and `STORY_PHONE_BLEED`, as in the other stories. The page does not scroll sideways.
5. No text leaves its card. No label, tag or transfer line touches another one.
6. Output lines wrap inside their panel. The code may scroll sideways in its own panel.

**Where the command and the output are.** The code panel marks the current line, and the output panel is below it. From 1536px both are beside the drawing. On narrower screens they are above it, as in the other stories, because the drawing would get too small beside them.

**Known exception:** between 640px and about 745px the desktop drawing is used without the sidebar, and labels are below 10px (at 640, about 9.2px in the section and 8.3px on the Visualization page). This comes from the shared breakpoint.

**Not measured:** text widths in a browser, the real height on a phone, and whether the drawing and its caption fit on one phone screen. Check them when the view is built.

**Both:**

- The bad commit differs by the word `bad`, and the faded one by its label and a dashed outline, not by colour alone. Text has a contrast of at least 4.5:1, also on the faded card. So fade the outline and the background, not the text.
- On beats 2, 4 and 6 a label moves to the left. The commit card itself stays where it is, or fades.
- On beat 4 the bad commit leaves the server's row and fades in yours. Ben's row does not move at all.
- On beats 7, 8, 10 and 11 the new cards appear in the row that receives them, the older commit first.
- Motion follows `useReducedMotion`: without motion, cards and labels are at their new place at once, and the transfer line still shows.
- The drawing has `role="img"` and a label that names, for each row, the commit that `main` points to and the rate.
- The section shell is the Branch Pointers one, without the 2D/3D switch and without a stored view: code, caption, controls, arrow keys, full screen. The output panel is the one that the specs for #269 and #270 need too. Whichever is built first adds it.

## What changes on both pages

**History Management section** (`HistoryManagement.tsx`):

- The block "Interactive History Visualization" (lines 265 to 283) becomes the story, without the white card around it. The shell brings its own frame.
- The story's intro: "You pushed a bad commit, and Ben already has it. First you try reset, then revert."
- Below it, small: "Ids are from a real run. Yours would be different, because an id depends on the author and the time. Ben uses Git's default settings. With `git pull --rebase`, Git would leave the bad commit out on beat 6."
- Below the story, the sentence about rebase: "Rebase has the same problem with commits that others already have: it replaces them with new ones, and the old ones are still in your teammates' copies. The scenario Ship a Feature shows what a rebase does." The name links to `/git?section=Visualization&scenario=ship-a-feature`.
- The "Show Advanced" button and its state go. The operation buttons, the details and the command lists for all five operations stay. The buttons no longer change the drawing.
- All other text stays as the correction pull request leaves it.

**Git Visualization page** (`Visualization.tsx`):

- The entry stays, with its key `history` and its name "History Management". Its description (line 73) becomes "Undo a bad commit that a teammate already has".
- The story takes the place of `History2D` (lines 223 to 225), wrapped in `max-sm:-mx-6` like the scenario on this page. The whole white card around it goes, see approved decision 3. The sentence about rebase stands below the story here too.
- The three "Learning Objectives" lines of this entry (lines 285 to 291) go with it.

**Deleted:** `src/features/git/components/visualizations/2d/History2D.tsx`. Only these two pages import it (searched on 2026-12-28), and it has no test. Its animations for rebase, cherry-pick and reflog, its explanations and its table comparing the five operations go with it.

**Not changed:** `Sidebar.tsx` (line 212) and `moduleNavigation.ts` (line 248). The section label stays "History Management", so quiz references and links keep working.

**Tests:** the section test holds the label sizes above, the portrait `viewBox` below `sm`, and that the beat stays when the phone is turned. One test per page checks that the story and the link to Ship a Feature show there. One checks that the five operation buttons still change the details.

## Deliberately left out

- Rebase, except for the one sentence (decision 3), and `git pull --rebase`, except for the note in the intro.
- `--force-with-lease`. Ship a Feature explains it. Here it would give the same result as `--force`.
- `--soft` and `--mixed`. The section's command list has them.
- `ORIG_HEAD`, how to get a commit back from the reflog, and when entries expire. The Branch Pointers story shows expiry.
- What a server stores after a force push, and protected branches that refuse one.
- Conflicts during a revert, reverting a merge, and reverting a revert.
- A pull after both sides made commits. It happens when you push a revert while Ben has a commit that he has not pushed. With Git's default settings, his pull then stops until he chooses merge or rebase (run as a separate test).
- A secret in a commit. Revert does not remove the content from the history.

## Claim sources

"Report" is `docs/RESEARCH/Git 20_80 Learning Guide.md`. "Run" is the run under "Checked on 2026-12-28", in Git 2.54.0 on this computer. "Research" is the research for this ticket, which ran the same sequence in other repositories with the same result. The documentation pages were read on 2026-12-28.

| Beat | Claim | Source |
|---|---|---|
| 2 | Reset moves your `main` back, and `--hard` puts the files back | Report, line 194; [git-reset](https://git-scm.com/docs/git-reset): "Overwrite all files and directories with the version from \<commit\>". Run |
| 2 | Reset changes neither the server nor Ben's copy | Run |
| 2 | `origin/main` shows where the server's `main` was at your last contact | Report, line 120 |
| 3 | A normal push can only add commits to a branch | Report, line 128; [git-push, Push Rules](https://git-scm.com/docs/git-push): "only fast-forward updates are allowed"; git-q12. Run |
| 3 | The hint suggests `git pull`, and that brings the commit back | Run, with the pull as a separate test |
| 4 | `--force` skips the check, and the server's `main` moves back | Report, line 128; git-push: "This flag disables that check". Run |
| 4 | No branch in your copy leads to the bad commit | Run: `git for-each-ref --contains` prints nothing |
| 4 | It is not deleted, and the reflog lists it | Report, line 112; git-q24. Run: `git cat-file -t` and `git reflog` |
| 5 | The parent of "Add cart" is the bad commit, so a branch with one has both | Report, lines 57 and 112. Run |
| 6 | `(forced update)` is about Ben's `origin/main` | Run |
| 6 | "Already up to date." means that his `main` contains the server's | [git-merge](https://git-scm.com/docs/git-merge): "If all named commits are already ancestors of HEAD, git merge will exit early with the message \"Already up to date.\"" |
| 6 | This pull takes no commit away, and shows no error or warning | Run. Research |
| 7 | A normal push is accepted and puts the bad commit back, same id | Report, line 128. Run. Research |
| 8 | Your pull is a fast-forward, and the rate is 10 again | Run |
| 9 | Revert adds a commit that undoes the change and leaves the old commits | Report, line 200; [git-revert](https://git-scm.com/docs/git-revert): "record some new commits to reverse the effect of some earlier commits"; git-q17. Run |
| 9 | "Add cart" stays | Run: `cart.js` is still there. Research: a later commit's file stayed |
| 9 | `--no-edit` accepts the suggested message | git-revert: "will not start the commit message editor". Run: the message is `Revert "Change rate"` |
| 10 | A normal push is enough | Report, line 128. Run |
| 11 | Ben receives the revert, his work stays, the bad commit stays in the history | Report, line 200; git-q11. Run |
| intro | With `git pull --rebase`, the bad commit is left out | [git-pull, `--rebase`](https://git-scm.com/docs/git-pull): Git uses what it knows about the upstream branch "to avoid rebasing non-local changes". Run, as a separate test. Research |
| rebase sentence | Rebase replaces commits with new ones, and others still have the old ones | Report, line 130; [git-rebase](https://git-scm.com/docs/git-rebase). Research, run with two clones |

## Quiz

One question for `quiz-banks/git.quiz.json`, described here and worded later by the quiz specialist. The bank on `origin/main` ends at git-q31. git-q32 and git-q33 are reserved by #269, and git-q34 by #270. It is single-choice and references `History Management`.

- **git-q35: what is on the server afterwards?** A developer resets a pushed commit away and force-pushes. A teammate had already pulled that commit. With Git's default settings, the teammate pulls again, commits something new and pushes without `--force`. Correct: the new commit **and** the removed one, and Git showed no error. Wrong answers: only the new commit, because the pull removed the old one from the teammate's copy; nothing new, because Git rejects the push; the new commit and a revert of the removed one.

The explanation says that the teammate's `main` still had the commit, that a pull with default settings does not take it away, and that a revert would have reached everyone. This order, pull before the commit, was run too and gives the same result. The question must say "default settings", because with `git pull --rebase` the first wrong answer would be right. It may not use discounts, a rate or a cart. It differs from git-q11, which asks what to do; this one asks what happens.

**git-q30 is reworded in the same pull request as the story**, because the story deletes what it describes. Today it asks which visualization shows how "reset, rebase, cherry-pick, and reflog" change the timeline, and its explanation names the same operations. The new situation: you want to show why a commit removed with reset can come back from a teammate's copy, and how revert avoids that. The id, the four options, the answer ("History Management") and the references stay. The situation, the explanation and the tags change. Until the story is built, the current wording stays.

## UNSOURCED

- Until the correction pull request adds the proposed text, beats 6 and 7 are outside the report. They rest on the Git documentation and the run.
- What GitHub or another host stores or shows after a force push was not tested. Nothing on the page says anything about it.
- Only Git 2.54.0 on macOS was run. The exact words of the output in other versions were not checked.

## Approved decisions

The owner approved these with the spec on 2026-12-28:

1. **The page shows the real commit ids from the run**, with the note that yours would be different. Git's output contains ids, and the same id coming back proves that it is the same commit. #270 shows messages only, but its output has no commit ids.
2. **The intro says that `git pull --rebase` would give a different result.** Some learners have that setting, and without the note the story would be wrong for them.
3. **The story replaces the whole white card on the Visualization page**, for this entry only, as in the specs for #269 and #270. The card's "Reset" and "Guide" buttons do nothing.
4. **git-q30 is reworded when the story is built**, see "Quiz". Added after the approval, on the owner's word the same day.
