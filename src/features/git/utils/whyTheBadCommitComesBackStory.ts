/**
 * Why the Bad Commit Comes Back: undoing a commit that a teammate already has, first with reset,
 * then with revert. One beat model, drawn by the 2D view.
 * Spec: docs/stories/git/why-the-bad-commit-comes-back.md
 */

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
  /** `<region>.<commit>`, `<region>.main`, `<region>.originMain`, `<region>.rate`, `transfer`. */
  focus: string[];
}

export const STORY_CODE = `# you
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
git pull`;

export const COMMITS: Record<CommitName, CommitInfo> = {
  discount: { gitId: '0696898', message: 'Add discount', rate: 'rate = 0.10' },
  bad: { gitId: '4a871da', message: 'Change rate', parent: 'discount', rate: 'rate = 10' },
  cart: { gitId: '7093671', message: 'Add cart', parent: 'bad', rate: 'rate = 10' },
  revert: {
    gitId: '22fd309',
    message: 'Revert "Change rate"',
    parent: 'cart',
    rate: 'rate = 0.10',
  },
};

/** Oldest first: a commit's column is its place here. */
const ORDER: CommitName[] = ['discount', 'bad', 'cart', 'revert'];
export const REGION_IDS: RegionId[] = ['you', 'server', 'ben'];

/** A commit and all its parents, oldest first. */
export const historyOf = (name: CommitName): CommitName[] => {
  const { parent } = COMMITS[name];
  return parent ? [...historyOf(parent), name] : [name];
};

/**
 * A region from its labels. It draws what they lead to, and in your copy also `reflog`: a commit
 * that only the reflog still lists.
 */
function region(
  id: RegionId,
  main: CommitName,
  originMain?: CommitName,
  reflog?: CommitName
): Region {
  const reached = new Set([...historyOf(main), ...(originMain ? historyOf(originMain) : [])]);
  return {
    id,
    commits: ORDER.filter((c) => reached.has(c) || c === reflog).map((commit) => ({
      id: `${id}.${commit}`,
      commit,
      state: reached.has(commit) ? 'live' : 'reflog',
      cell: { col: ORDER.indexOf(commit), row: REGION_IDS.indexOf(id) },
    })),
    refs: originMain ? { main, originMain } : { main },
  };
}

const regions = (you: Region, server: CommitName, ben: Region): StoryBeat['regions'] => ({
  you,
  server: region('server', server),
  ben,
});

const youAfterForce = region('you', 'discount', 'discount', 'bad');

/** Each beat is the snapshot after its line has run. */
export const STORY_BEATS: StoryBeat[] = [
  {
    id: 'everyone-has-it',
    title: 'All three have the bad commit',
    caption:
      'The rate in `discount.js` should be 0.10, which is 10 percent. Your commit "Change rate" made it 10 by mistake. You pushed that commit, and Ben already has it. So it is in three places: your copy, the server and Ben\'s copy. How do you undo it for everyone?',
    line: 2,
    shot: 'overview',
    actor: 'you',
    output: '4a871da Change rate\n0696898 Add discount',
    regions: regions(region('you', 'bad', 'bad'), 'bad', region('ben', 'bad', 'bad')),
    focus: ['you.bad', 'server.bad', 'ben.bad'],
  },
  {
    id: 'reset-moves-your-main',
    title: 'git reset changes only your copy',
    caption:
      "`HEAD~1` means the commit before the newest one. The reset moves your `main` back to it, and `--hard` puts the file back too: the rate is 0.10. The server and Ben still have the bad commit. Your label `origin/main` shows where the server's `main` was when you last contacted it.",
    line: 3,
    shot: 'you',
    actor: 'you',
    output: 'HEAD is now at 0696898 Add discount',
    regions: regions(region('you', 'discount', 'bad'), 'bad', region('ben', 'bad', 'bad')),
    focus: ['you.main', 'you.rate', 'you.originMain'],
  },
  {
    id: 'push-rejected',
    title: 'Git rejects your push',
    caption:
      "The server's `main` has a commit that your `main` no longer has. A normal push can only add commits to a branch, not take one away, so Git rejects it. The hint suggests `git pull`. Don't follow it here: a pull would bring the bad commit straight back to you.",
    line: 4,
    shot: 'you-server',
    actor: 'you',
    output: ` ! [rejected]        main -> main (non-fast-forward)
hint: Updates were rejected because the tip of your current branch is behind
hint: its remote counterpart. If you want to integrate the remote changes,
hint: use 'git pull' before pushing again.`,
    regions: regions(region('you', 'discount', 'bad'), 'bad', region('ben', 'bad', 'bad')),
    transfer: { command: 'push', clone: 'you', rejected: true },
    focus: ['transfer', 'server.main', 'you.main'],
  },
  {
    id: 'force-push',
    title: 'A force push moves the server back',
    caption:
      "`--force` skips that check, and the server's `main` moves back. In your copy, no branch leads to the bad commit now, so it is faded. It is not deleted: your reflog, the record of where your branches and HEAD were, still lists it. Your copy and the server look fixed. Ben's copy has not changed.",
    line: 5,
    shot: 'you-server',
    actor: 'you',
    output: ' + 4a871da...0696898 main -> main (forced update)',
    regions: regions(youAfterForce, 'discount', region('ben', 'bad', 'bad')),
    transfer: { command: 'push --force', clone: 'you' },
    focus: ['server.main', 'you.originMain', 'you.bad', 'transfer'],
  },
  {
    id: 'ben-commits',
    title: 'Ben adds a commit on top',
    caption:
      'Ben does not know about the reset. His `main` still has the bad commit, and he commits "Add cart" on top of it. The parent of his new commit is the bad commit. So every branch that contains "Add cart" also contains "Change rate".',
    line: 7,
    shot: 'ben',
    actor: 'ben',
    output: '[main 7093671] Add cart',
    regions: regions(youAfterForce, 'discount', region('ben', 'cart', 'bad')),
    focus: ['ben.cart', 'ben.bad', 'ben.main'],
  },
  {
    id: 'pull-keeps-it',
    title: "Ben's pull does not remove it",
    caption:
      "Ben pulls. The line with `(forced update)` says that his `origin/main` moved back. Then Git prints `Already up to date.`, because his `main` already contains every commit on the server's `main`. It also contains two more, and this pull does not take them away. Git shows no error and no warning.",
    line: 8,
    shot: 'server-ben',
    actor: 'ben',
    output: ' + 4a871da...0696898 main       -> origin/main  (forced update)\nAlready up to date.',
    regions: regions(youAfterForce, 'discount', region('ben', 'cart', 'discount')),
    transfer: { command: 'pull', clone: 'ben' },
    focus: ['ben.originMain', 'ben.main', 'ben.bad', 'transfer'],
  },
  {
    id: 'push-brings-it-back',
    title: "Ben's normal push brings it back",
    caption:
      'Ben pushes, without `--force`. To Git, his `main` is simply two commits ahead of the server\'s, so it accepts the push. The server\'s `main` now has "Add cart", and under it the bad commit, with the same id as before. Ben did nothing wrong, and Git showed no error.',
    line: 9,
    shot: 'server-ben',
    actor: 'ben',
    output: '   0696898..7093671  main -> main',
    regions: regions(youAfterForce, 'cart', region('ben', 'cart', 'cart')),
    transfer: { command: 'push', clone: 'ben' },
    focus: ['server.bad', 'server.cart', 'server.main', 'transfer'],
  },
  {
    id: 'your-pull',
    title: 'Your pull brings the bad rate back',
    caption:
      'You pull, and your `main` moves forward to "Add cart". The bad commit is on your `main` again, so it is no longer faded, and the rate is 10. Your reset and your force push moved two branches: yours and the server\'s. They did not touch Ben\'s `main`, so the commit could come back.',
    line: 11,
    shot: 'you-server',
    actor: 'you',
    output: 'Updating 0696898..7093671\nFast-forward\n discount.js | 2 +-',
    regions: regions(region('you', 'cart', 'cart'), 'cart', region('ben', 'cart', 'cart')),
    transfer: { command: 'pull', clone: 'you' },
    focus: ['you.bad', 'you.main', 'you.rate', 'transfer'],
  },
  {
    id: 'revert-adds',
    title: 'git revert adds a new commit',
    caption:
      'Now `HEAD~1` is the bad commit. `git revert` does not remove it. It adds a new commit that undoes its change, so the rate is 0.10 again. "Add cart" stays, because revert undoes only what the bad commit changed. `--no-edit` accepts the message that Git suggests.',
    line: 12,
    shot: 'you',
    actor: 'you',
    output: '[main 22fd309] Revert "Change rate"',
    regions: regions(region('you', 'revert', 'cart'), 'cart', region('ben', 'cart', 'cart')),
    focus: ['you.revert', 'you.bad', 'you.cart', 'you.rate'],
  },
  {
    id: 'plain-push',
    title: 'This time a normal push works',
    caption:
      "You push, without `--force`. Your `main` contains every commit on the server's `main`, plus one more, so Git accepts it. The rate on the server is 0.10. No commit was taken away, so Ben's copy has nothing to bring back.",
    line: 13,
    shot: 'you-server',
    actor: 'you',
    output: '   7093671..22fd309  main -> main',
    regions: regions(region('you', 'revert', 'revert'), 'revert', region('ben', 'cart', 'cart')),
    transfer: { command: 'push', clone: 'you' },
    focus: ['server.revert', 'server.main', 'server.rate', 'transfer'],
  },
  {
    id: 'everyone-gets-the-fix',
    title: 'Ben gets the fix with a pull',
    caption:
      "Ben pulls and receives the revert. His rate is 0.10, and his cart work is still there. The bad commit stays in the history of all three, but its change is undone. Reset only moved your branch, so Ben's copy could bring the commit back. Revert added a commit that everyone receives.",
    line: 15,
    shot: 'overview',
    actor: 'ben',
    output: 'Updating 7093671..22fd309\nFast-forward\n discount.js | 2 +-',
    regions: regions(
      region('you', 'revert', 'revert'),
      'revert',
      region('ben', 'revert', 'revert')
    ),
    transfer: { command: 'pull', clone: 'ben' },
    focus: ['ben.revert', 'ben.cart', 'ben.rate', 'you.bad', 'server.bad', 'ben.bad'],
  },
];

// Pure helpers shared by the view and the tests: derive facts, never store them twice.
// `index` counts from 0, so index 8 is beat 9.

export const isFocused = (beat: StoryBeat, key: string) => beat.focus.includes(key);

/** True when `a` is `b` or one of its parents. */
export const isAncestor = (a: CommitName, b: CommitName): boolean => historyOf(b).includes(a);

/** The push rule: a normal push may only move a branch from a commit to a later one. */
export const isFastForward = (from: CommitName, to: CommitName): boolean => isAncestor(from, to);

/** True when the region's `main` has the commit. */
export const contains = (beat: StoryBeat, id: RegionId, name: CommitName): boolean =>
  isAncestor(name, beat.regions[id].refs.main);

/** The commits that the region's labels lead to. */
export function reachable(beat: StoryBeat, id: RegionId): Set<CommitName> {
  const { main, originMain } = beat.regions[id].refs;
  return new Set([...historyOf(main), ...(originMain ? historyOf(originMain) : [])]);
}

const mainOn = (index: number, id: RegionId) =>
  historyOf(STORY_BEATS[Math.max(0, index)].regions[id].refs.main);

/** The commits that the region's `main` got on this beat, oldest first. */
export const gained = (index: number, id: RegionId): CommitName[] => {
  const before = mainOn(index - 1, id);
  return mainOn(index, id).filter((c) => !before.includes(c));
};

/** The commits that the region's `main` no longer has. */
export const lost = (index: number, id: RegionId): CommitName[] => {
  const now = mainOn(index, id);
  return mainOn(index - 1, id).filter((c) => !now.includes(c));
};

/** The rate in the commit that the region's `main` points to. */
export const rateOn = (beat: StoryBeat, id: RegionId): CommitInfo['rate'] =>
  COMMITS[beat.regions[id].refs.main].rate;

/** The region that a push or a pull changes: the server, or the clone that pulls. */
export const changedBy = (transfer: Transfer): RegionId =>
  transfer.command === 'pull' ? transfer.clone : 'server';

/** What the push or the pull did, for the line between the two rows. */
export function transferText(index: number): string | undefined {
  const { transfer } = STORY_BEATS[index];
  if (!transfer) return undefined;
  if (transfer.rejected) return `${transfer.command} rejected`;
  const target = changedBy(transfer);
  const list = (names: CommitName[]) => names.map((c) => COMMITS[c].message).join(', ');
  const [got, gone] = [gained(index, target), lost(index, target)];
  if (got.length) return `${transfer.command}: main gains ${list(got)}`;
  if (gone.length) return `${transfer.command}: main loses ${list(gone)}`;
  return `${transfer.command}: main stays, origin/main moves back`;
}

export const tagFor = (card: CommitCard): string | undefined =>
  card.state === 'reflog' ? 'in your reflog' : undefined;
