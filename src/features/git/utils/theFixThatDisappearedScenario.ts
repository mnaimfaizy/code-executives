/**
 * The fix that disappeared: a scenario with one choice point. You commit a fix on a release tag,
 * switch back to `main`, and the log does not list it any more. 2D only.
 * Spec: docs/stories/git/the-fix-that-disappeared.md · ADR: docs/adr/0003-scenarios-with-choice-points.md
 *
 * Every beat is the snapshot after its command. The ids and the output are from a recorded run.
 * Whether a commit is lost, and what the file in your folder says, comes from the helpers at the
 * bottom, never from a stored field.
 */
import type { TranscriptEntry } from '../../../shared/components/viz/ScenarioPanels';

// ---------------------------------------------------------------------------
// Types

export type ShotId = 'overview' | 'commits' | 'reflog' | 'commits-reflog';
export type CommitName = 'release' | 'export' | 'fix' | 'copy';
export type BranchName = 'main' | 'fix-1.0';
export type TagName = 'v1.0' | 'v1.0.1';

export interface CastMember {
  id: 'you';
  name: string;
  role: 'developer';
  /** What the member's region is: their copy of the repository. */
  copy: string;
}

/** What a commit is. The same on every beat. */
export interface CommitInfo {
  /** First 7 characters of the id from the recorded run. */
  gitId: string;
  message: string;
  parent?: CommitName;
  /** The number in the commit's `invoice.js`. */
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

export interface Choice {
  question: string;
  options: { id: string; label: string; path: string }[];
}

export interface ScenarioBeat {
  id: string;
  /** ≤ 8 words. */
  title: string;
  /** ≤ 60 words, present tense. */
  caption: string;
  shot: ShotId;
  /**
   * What to spotlight: `commit.<name>`, `branch.<name>`, `tag.<name>`, `head`, `file` or
   * `reflog.<line id>`.
   */
  focus: string[];
  actor: CastMember['id'];
  time: string;
  command: string;
  output?: string;
  /** Only on the last beat of a path. */
  choice?: Choice;
  /** Required on every ending. */
  outcome?: string;
  commits: CommitName[];
  branches: Partial<Record<BranchName, CommitName>>;
  tags: Partial<Record<TagName, CommitName>>;
  head: Head;
  /** Newest first. */
  reflog: ReflogLine[];
}

export interface ScenarioPath {
  id: string;
  from?: { beat: string; option: string };
  beats: ScenarioBeat[];
}

export interface ScenarioMeta {
  id: string;
  title: string;
  summary: string;
  cast: CastMember[];
  /** Section labels from moduleNavigation.ts. */
  concepts: string[];
}

// ---------------------------------------------------------------------------
// Data

export const SCENARIO: ScenarioMeta = {
  id: 'the-fix-that-disappeared',
  title: 'The fix that disappeared',
  summary:
    'A customer on version 1.0 reports a bug. You fix it on the release tag and switch back to main, and the fix is gone. Find the commit, and choose how to bring it back.',
  cast: [
    {
      id: 'you',
      name: 'You',
      role: 'developer',
      copy: 'your repository of the invoicing app',
    },
  ],
  concepts: ['Branching & Merging', 'History Management', 'Troubleshooting'],
};

export const COMMITS: Record<CommitName, CommitInfo> = {
  release: {
    gitId: '076f3f1',
    message: 'Release 1.0',
    dueDays: 3,
    hasExport: false,
    cell: { col: 0, row: 0 },
  },
  export: {
    gitId: '16be2d3',
    message: 'Add export',
    parent: 'release',
    dueDays: 3,
    hasExport: true,
    cell: { col: 1, row: 0 },
  },
  fix: {
    gitId: 'a51b077',
    message: 'Fix due date',
    parent: 'release',
    dueDays: 30,
    hasExport: false,
    cell: { col: 1, row: 1 },
  },
  copy: {
    gitId: '62a394f',
    message: 'Fix due date',
    parent: 'export',
    dueDays: 30,
    hasExport: true,
    cell: { col: 2, row: 0 },
  },
};

const line = (id: string, commit: CommitName, text: string): ReflogLine => ({ id, commit, text });

const R1 = line('commit-release', 'release', 'commit (initial): Release 1.0');
const R2 = line('commit-export', 'export', 'commit: Add export');
const R3 = line('checkout-release', 'release', 'checkout: moving from main to v1.0');
const R4 = line('commit-fix', 'fix', 'commit: Fix due date');
const R5 = line('switch-main', 'export', 'checkout: moving from a51b077 to main');
const R6B = line('switch-fix', 'fix', 'checkout: moving from main to fix-1.0');
const R6C = line('pick-copy', 'copy', 'cherry-pick: Fix due date');

const LOG = '16be2d3 Add export\n076f3f1 Release 1.0';

const CHECKOUT_NOTE = `Note: switching to 'v1.0'.

You are in 'detached HEAD' state. You can look around, make experimental
changes and commit them, and you can discard any commits you make in this
state without impacting any branches by switching back to a branch.
…
HEAD is now at 076f3f1 Release 1.0`;

const WARNING = `Warning: you are leaving 1 commit behind, not connected to
any of your branches:

  a51b077 Fix due date

If you want to keep it by creating a new branch, this may be a good time
to do so with:

 git branch <new-branch-name> a51b077

Switched to branch 'main'`;

/** `git reflog` prints the whole id in "moving from". */
const REFLOG = [
  ['16be2d3', 'checkout: moving from a51b077cac38c702a6d0b9acc37756af70a9e0ea to main'],
  ['a51b077', 'commit: Fix due date'],
  ['076f3f1', 'checkout: moving from main to v1.0'],
  ['16be2d3', 'commit: Add export'],
  ['076f3f1', 'commit (initial): Release 1.0'],
];

const printReflog = (lines: string[][]) =>
  lines.map(([id, text], n) => `${id} HEAD@{${n}}: ${text}`).join('\n');

type State = Pick<ScenarioBeat, 'commits' | 'branches' | 'tags' | 'head' | 'reflog'>;

const START: State = {
  commits: ['release', 'export'],
  branches: { main: 'export' },
  tags: { 'v1.0': 'release' },
  head: { branch: 'main' },
  reflog: [R2, R1],
};

/** After `git switch main`: only the reflog leads to the fix. */
const LEFT_BEHIND: State = {
  ...START,
  commits: ['release', 'export', 'fix'],
  reflog: [R5, R4, R3, R2, R1],
};

const BRANCHED: State = { ...LEFT_BEHIND, branches: { main: 'export', 'fix-1.0': 'fix' } };

const ON_FIX: State = {
  ...BRANCHED,
  head: { branch: 'fix-1.0' },
  reflog: [R6B, ...LEFT_BEHIND.reflog],
};

const TAGGED: State = { ...ON_FIX, tags: { 'v1.0': 'release', 'v1.0.1': 'fix' } };

const PICKED: State = {
  ...LEFT_BEHIND,
  commits: ['release', 'export', 'fix', 'copy'],
  branches: { main: 'copy' },
  reflog: [R6C, ...LEFT_BEHIND.reflog],
};

const MAIN: ScenarioBeat[] = [
  {
    id: 'bug-on-release',
    title: 'A customer finds a bug in version 1.0',
    caption:
      'Your invoicing app gives customers 3 days to pay. It should be 30. A customer who uses version 1.0 reports it. The tag `v1.0` names the commit that you released. Your `main` is one commit further: "Add export" is not released yet.',
    shot: 'commits',
    focus: ['tag.v1.0', 'branch.main', 'file'],
    actor: 'you',
    time: 'Mon 09:15',
    command: 'git log --oneline',
    output: LOG,
    ...START,
  },
  {
    id: 'check-out-release',
    title: 'You check out the release',
    caption:
      'You want to fix exactly what the customer has, so you check out the tag. A tag is not a branch, so HEAD now points straight at the commit "Release 1.0". That is called a detached HEAD. Git prints a long note about it.',
    shot: 'commits',
    focus: ['head', 'commit.release'],
    actor: 'you',
    time: 'Mon 09:16',
    command: 'git checkout v1.0',
    output: CHECKOUT_NOTE,
    ...START,
    head: { commit: 'release' },
    reflog: [R3, R2, R1],
  },
  {
    id: 'commit-the-fix',
    title: 'You commit the fix',
    caption:
      'You change `dueDays` to 30 and commit. The new commit is `a51b077`, on top of "Release 1.0". HEAD moves to it, but no branch does, because HEAD does not name one. The output says `detached HEAD` where the name of your branch would be.',
    shot: 'overview',
    focus: ['commit.fix', 'head', 'file'],
    actor: 'you',
    time: 'Mon 09:20',
    command: 'git commit -am "Fix due date"',
    output: '[detached HEAD a51b077] Fix due date\n 1 file changed, 1 insertion(+), 1 deletion(-)',
    ...START,
    commits: ['release', 'export', 'fix'],
    head: { commit: 'fix' },
    reflog: [R4, R3, R2, R1],
  },
  {
    id: 'leave-it-behind',
    title: 'Git warns you, and you miss it',
    caption:
      "You go back to `main`. Git warns that you are leaving one commit behind, and prints its id. You read only the last line, `Switched to branch 'main'`. Now no branch, no tag and no HEAD leads to the fix. The file in your folder says 3 again.",
    shot: 'overview',
    focus: ['commit.fix', 'head', 'file'],
    actor: 'you',
    time: 'Mon 09:30',
    command: 'git switch main',
    output: WARNING,
    ...LEFT_BEHIND,
  },
  {
    id: 'not-in-the-log',
    title: 'The log does not list your fix',
    caption:
      'You notice the 3 and look for your commit. With `--all`, the log starts from every branch, every tag and HEAD, and follows each commit to its parent. None of these ways leads to `a51b077`, so the log lists only the other two. It looks as if Git deleted your fix.',
    shot: 'commits',
    focus: ['commit.fix', 'branch.main', 'tag.v1.0'],
    actor: 'you',
    time: 'Mon 09:32',
    command: 'git log --oneline --all',
    output: LOG,
    ...LEFT_BEHIND,
  },
  {
    id: 'in-the-reflog',
    title: 'The reflog still lists it',
    caption:
      '`git reflog` lists where HEAD has been, newest first. The second line is your fix, with its id: `a51b077`. So the commit still exists. The list is only in this copy of the repository, and Git does not keep its lines forever. But now you have the id. How do you bring the fix back?',
    shot: 'commits-reflog',
    focus: ['reflog.commit-fix', 'commit.fix'],
    actor: 'you',
    time: 'Mon 09:33',
    command: 'git reflog',
    output: printReflog(REFLOG),
    choice: {
      question: 'How do you bring the fix back?',
      options: [
        {
          id: 'branch',
          label: 'Put a new branch on the lost commit, on top of Release 1.0',
          path: 'branch',
        },
        {
          id: 'cherry-pick',
          label: 'Copy its change onto main, on top of Add export',
          path: 'cherry-pick',
        },
      ],
    },
    ...LEFT_BEHIND,
  },
];

const BRANCH: ScenarioBeat[] = [
  {
    id: 'branch-on-the-fix',
    title: 'A branch now points to your commit',
    caption:
      '`git branch` with an id puts a new branch on that commit. It is the same commit as before, with the same id. A branch leads to it now, so it is no longer faded. You are still on `main`: the file has not changed, and the reflog has no new line.',
    shot: 'commits',
    focus: ['branch.fix-1.0', 'commit.fix'],
    actor: 'you',
    time: 'Mon 09:40',
    command: 'git branch fix-1.0 a51b077',
    ...BRANCHED,
  },
  {
    id: 'switch-to-the-fix',
    title: 'You have version 1.0 plus the fix',
    caption:
      'You switch to the new branch, and `dueDays` is 30. This time HEAD names a branch, so your next commit would move `fix-1.0` along. The folder has no `export.js`, because "Add export" is not part of this branch. You have what the customer has, plus the fix.',
    shot: 'overview',
    focus: ['head', 'file'],
    actor: 'you',
    time: 'Mon 09:41',
    command: 'git switch fix-1.0',
    output: "Switched to branch 'fix-1.0'",
    ...ON_FIX,
  },
  {
    id: 'tag-the-fix',
    title: 'You tag version 1.0.1',
    caption:
      'You tag this commit as `v1.0.1`. The old tag `v1.0` stays where it was. From here you can build a version for the customer that has the fix, but not the unreleased export.',
    shot: 'commits',
    focus: ['tag.v1.0.1', 'tag.v1.0', 'commit.fix'],
    actor: 'you',
    time: 'Mon 09:45',
    command: 'git tag v1.0.1',
    ...TAGGED,
  },
  {
    id: 'main-still-wrong',
    title: 'main still has the bug',
    caption:
      'This command prints the file as it is on `main`, without switching. It says 3, because your new branch did not change `main`. If you built the next version from `main` now, the bug would be in it again. The fix has to go there too.',
    shot: 'commits',
    focus: ['branch.main', 'commit.export'],
    actor: 'you',
    time: 'Mon 09:46',
    command: 'git show main:invoice.js',
    output: 'dueDays = 3',
    outcome:
      'The branch keeps the commit you made, on top of the old release, and version 1.0.1 can go to the customer without the export. `main` still needs the fix: merge `fix-1.0` into it, or cherry-pick the commit.',
    ...TAGGED,
  },
];

const CHERRY_PICK: ScenarioBeat[] = [
  {
    id: 'copy-onto-main',
    title: 'The same change, in a new commit',
    caption:
      '`git cherry-pick` takes the change from `a51b077` and records it on `main` as a new commit, on top of "Add export". The message is the same, but the id is new: `62a394f`. The file says 30. The original has not moved, and still no branch or tag leads to it.',
    shot: 'overview',
    focus: ['commit.copy', 'commit.fix', 'branch.main', 'file'],
    actor: 'you',
    time: 'Mon 09:40',
    command: 'git cherry-pick a51b077',
    output:
      '[main 62a394f] Fix due date\n Date: Mon Jan 5 09:20:00 2026 +0000\n 1 file changed, 1 insertion(+), 1 deletion(-)',
    ...PICKED,
  },
  {
    id: 'release-still-wrong',
    title: 'Version 1.0 still has the bug',
    caption:
      'This command prints the file as it is in version 1.0. It says 3, because a commit does not move a tag. The customer gets the fix when you release a new version from `main`. That version will contain "Add export" too.',
    shot: 'commits',
    focus: ['tag.v1.0', 'commit.release'],
    actor: 'you',
    time: 'Mon 09:42',
    command: 'git show v1.0:invoice.js',
    output: 'dueDays = 3',
    ...PICKED,
  },
  {
    id: 'both-in-the-reflog',
    title: 'The reflog lists both commits',
    caption:
      'The copy is on the top line, and your original is two lines below. `main` leads to the copy, so the fix is safe. Only the reflog leads to the original, and not forever. That is fine, unless you want version 1.0 with just the fix. Then give the original a branch.',
    shot: 'commits-reflog',
    focus: ['reflog.pick-copy', 'reflog.commit-fix', 'commit.copy', 'commit.fix'],
    actor: 'you',
    time: 'Mon 09:43',
    command: 'git reflog',
    output: printReflog([['62a394f', 'cherry-pick: Fix due date'], ...REFLOG]),
    outcome:
      'The fix is on `main`, as a copy with a new id, and will be in the next version together with "Add export". Version 1.0 has not changed, and no branch or tag leads to your original commit.',
    ...PICKED,
  },
];

export const SCENARIO_PATHS: ScenarioPath[] = [
  { id: 'main', beats: MAIN },
  { id: 'branch', from: { beat: 'in-the-reflog', option: 'branch' }, beats: BRANCH },
  { id: 'cherry-pick', from: { beat: 'in-the-reflog', option: 'cherry-pick' }, beats: CHERRY_PICK },
];

// ---------------------------------------------------------------------------
// Routes

const getPath = (id: string) => SCENARIO_PATHS.find((p) => p.id === id);

/** The beats a learner sees for their picks, in order. Stops at an unanswered choice. */
export function routeFor(picks: string[]): ScenarioBeat[] {
  const route: ScenarioBeat[] = [];
  let path = getPath('main');
  let i = 0;
  while (path) {
    route.push(...path.beats);
    const { choice } = path.beats[path.beats.length - 1];
    const option = choice?.options.find((o) => o.id === picks[i]);
    path = option && getPath(option.path);
    i += 1;
  }
  return route;
}

/** The transcript up to and including `route[index]`. */
export const getTranscript = (route: ScenarioBeat[], index: number): TranscriptEntry[] =>
  route.slice(0, index + 1).map((b) => ({
    beat: b.id,
    actor: b.actor,
    time: b.time,
    command: b.command,
    output: b.output,
  }));

// ---------------------------------------------------------------------------
// Pure helpers shared by the view and the tests

/** A commit and all its parents. */
export function historyOf(name: CommitName): CommitName[] {
  const { parent } = COMMITS[name];
  return parent ? [name, ...historyOf(parent)] : [name];
}

export const isDetached = (beat: ScenarioBeat): boolean => 'commit' in beat.head;

/** The commit that HEAD leads to, directly or through its branch. */
export function headCommit(beat: ScenarioBeat): CommitName {
  if ('commit' in beat.head) return beat.head.commit;
  return beat.branches[beat.head.branch]!;
}

/** No branch, no tag and no HEAD leads to the commit. */
export function isLost(beat: ScenarioBeat, name: CommitName): boolean {
  const starts = [headCommit(beat), ...Object.values(beat.branches), ...Object.values(beat.tags)];
  return beat.commits.includes(name) && !starts.some((c) => historyOf(c).includes(name));
}

/** A reflog line names the commit. */
export const inReflog = (beat: ScenarioBeat, name: CommitName): boolean =>
  beat.reflog.some((l) => l.commit === name);

/** The line of `invoice.js` in your folder, which is the one in the commit HEAD leads to. */
export const fileInFolder = (beat: ScenarioBeat): string =>
  `dueDays = ${COMMITS[headCommit(beat)].dueDays}`;

export interface Label {
  /** Focus key: `branch.main`, `tag.v1.0`, or `head` for a detached HEAD. */
  key: string;
  kind: 'branch' | 'tag' | 'head';
  text: string;
  /** HEAD names this branch, so the two are one label. */
  withHead: boolean;
}

/** The labels on a commit: branches, tags, then a detached HEAD. */
export function labelsOn(beat: ScenarioBeat, name: CommitName): Label[] {
  const { branches, tags, head } = beat;
  const labels: Label[] = [];
  for (const branch of Object.keys(branches) as BranchName[]) {
    if (branches[branch] !== name) continue;
    const withHead = 'branch' in head && head.branch === branch;
    labels.push({
      key: `branch.${branch}`,
      kind: 'branch',
      text: withHead ? `HEAD → ${branch}` : branch,
      withHead,
    });
  }
  for (const tag of Object.keys(tags) as TagName[])
    if (tags[tag] === name)
      labels.push({ key: `tag.${tag}`, kind: 'tag', text: tag, withHead: false });
  if ('commit' in head && head.commit === name)
    labels.push({ key: 'head', kind: 'head', text: 'HEAD', withHead: false });
  return labels;
}

export const isFocused = (beat: ScenarioBeat, key: string): boolean => beat.focus.includes(key);
