import { describe, expect, it } from 'vitest';
import {
  COMMITS,
  SCENARIO,
  SCENARIO_PATHS,
  fileInFolder,
  headCommit,
  historyOf,
  inReflog,
  isDetached,
  isFocused,
  isLost,
  labelsOn,
  getTranscript,
  routeFor,
  type CommitName,
  type ScenarioBeat,
} from './theFixThatDisappearedScenario';

const ALL = SCENARIO_PATHS.flatMap((p) => p.beats);
const beat = (id: string) => ALL.find((b) => b.id === id)!;
const words = (text: string) => text.trim().split(/\s+/).length;
const routes = [
  { name: 'branch', route: routeFor(['branch']) },
  { name: 'cherry-pick', route: routeFor(['cherry-pick']) },
];
const headName = ({ head }: ScenarioBeat) => ('branch' in head ? head.branch : head.commit);
const reflogIds = (b: ScenarioBeat) => b.reflog.map((l) => l.id).join(' ');
const minutes = (time: string) => {
  const [, h, m] = time.match(/^Mon (\d\d):(\d\d)$/)!;
  return Number(h) * 60 + Number(m);
};

describe('shape', () => {
  it('has the approved paths, beats and texts', () => {
    expect(SCENARIO_PATHS.map((p) => [p.id, p.beats.length])).toEqual([
      ['main', 6],
      ['branch', 4],
      ['cherry-pick', 3],
    ]);
    expect(new Set(ALL.map((b) => b.id)).size).toBe(13);
    for (const b of ALL) {
      expect(words(b.title), b.id).toBeLessThanOrEqual(8);
      expect(words(b.caption), b.id).toBeLessThanOrEqual(60);
      expect(b.caption.split('`').length % 2, b.id).toBe(1);
    }
  });

  it('has one choice, on the last beat of main, and both options lead to an ending', () => {
    expect(ALL.filter((b) => b.choice).map((b) => b.id)).toEqual(['in-the-reflog']);
    const [main, ...endings] = SCENARIO_PATHS;
    const { options } = main.beats[main.beats.length - 1].choice!;
    expect(options.map((o) => o.path)).toEqual(endings.map((p) => p.id));
    endings.forEach((p, i) =>
      expect(p.from).toEqual({ beat: 'in-the-reflog', option: options[i].id })
    );
    expect(ALL.filter((b) => b.outcome)).toEqual(endings.map((p) => p.beats[p.beats.length - 1]));
  });

  it('routes a pick to its path and stops at the open choice', () => {
    expect(routeFor([])).toHaveLength(6);
    expect(routeFor(['nope'])).toHaveLength(6);
    expect(
      routeFor(['branch'])
        .map((b) => b.id)
        .slice(6)
    ).toEqual(['branch-on-the-fix', 'switch-to-the-fix', 'tag-the-fix', 'main-still-wrong']);
    expect(routeFor(['cherry-pick'])).toHaveLength(9);
    expect(getTranscript(routeFor(['branch']), 6)).toHaveLength(7);
    expect(getTranscript(routeFor(['branch']), 6)[6]).toMatchObject({
      beat: 'branch-on-the-fix',
      command: 'git branch fix-1.0 a51b077',
      output: undefined,
    });
  });

  it('gives no number of days in any text', () => {
    for (const b of ALL)
      for (const text of [b.title, b.caption, b.output ?? '', b.outcome ?? ''])
        // The invoice's own "3 days to pay" is the bug.
        expect(text.replace('gives customers 3 days to pay', '')).not.toMatch(/\d+ days?/);
  });
});

/** Beat → commits, HEAD, other labels, file, faded commit, reflog: the table in the spec. */
const BASE = 'commit-export commit-release';
const LEFT = `switch-main commit-fix checkout-release ${BASE}`;
const SNAPSHOTS: Record<string, [string, string, string, number, string, string]> = {
  'bug-on-release': ['release export', 'main', '', 3, '', BASE],
  'check-out-release': ['release export', 'release', '', 3, '', `checkout-release ${BASE}`],
  'commit-the-fix': [
    'release export fix',
    'fix',
    '',
    30,
    '',
    `commit-fix checkout-release ${BASE}`,
  ],
  'leave-it-behind': ['release export fix', 'main', '', 3, 'fix', LEFT],
  'not-in-the-log': ['release export fix', 'main', '', 3, 'fix', LEFT],
  'in-the-reflog': ['release export fix', 'main', '', 3, 'fix', LEFT],
  'branch-on-the-fix': ['release export fix', 'main', 'fix-1.0:fix', 3, '', LEFT],
  'switch-to-the-fix': [
    'release export fix',
    'fix-1.0',
    'fix-1.0:fix',
    30,
    '',
    `switch-fix ${LEFT}`,
  ],
  'tag-the-fix': [
    'release export fix',
    'fix-1.0',
    'fix-1.0:fix v1.0.1:fix',
    30,
    '',
    `switch-fix ${LEFT}`,
  ],
  'main-still-wrong': [
    'release export fix',
    'fix-1.0',
    'fix-1.0:fix v1.0.1:fix',
    30,
    '',
    `switch-fix ${LEFT}`,
  ],
  'copy-onto-main': ['release export fix copy', 'main', '', 30, 'fix', `pick-copy ${LEFT}`],
  'release-still-wrong': ['release export fix copy', 'main', '', 30, 'fix', `pick-copy ${LEFT}`],
  'both-in-the-reflog': ['release export fix copy', 'main', '', 30, 'fix', `pick-copy ${LEFT}`],
};

describe.each(routes)('route $name', ({ route }) => {
  it('never goes back in time and focuses only what is there', () => {
    const cast = SCENARIO.cast.map((m) => m.id);
    route.forEach((b, i) => {
      if (i > 0) expect(minutes(b.time)).toBeGreaterThanOrEqual(minutes(route[i - 1].time));
      expect(cast).toContain(b.actor);
      const keys = [
        'head',
        'file',
        ...b.commits.map((c) => `commit.${c}`),
        ...Object.keys(b.branches).map((n) => `branch.${n}`),
        ...Object.keys(b.tags).map((n) => `tag.${n}`),
        ...b.reflog.map((l) => `reflog.${l.id}`),
      ];
      expect(b.focus.length).toBeGreaterThan(0);
      for (const key of b.focus) {
        expect(keys, b.id).toContain(key);
        expect(isFocused(b, key)).toBe(true);
      }
    });
  });

  it('has the snapshots of the spec', () => {
    for (const b of route) {
      const [commits, head, labels, days, lost, reflog] = SNAPSHOTS[b.id];
      expect(b.commits.join(' '), b.id).toBe(commits);
      expect(headName(b), b.id).toBe(head);
      expect(isDetached(b), b.id).toBe(head === 'release' || head === 'fix');
      expect(b.branches.main, b.id).toBe(b.commits.includes('copy') ? 'copy' : 'export');
      expect(b.tags['v1.0'], b.id).toBe('release');
      const others = Object.entries({ ...b.branches, ...b.tags })
        .filter(([name]) => name !== 'main' && name !== 'v1.0')
        .map(([name, commit]) => `${name}:${commit}`);
      expect(others.join(' '), b.id).toBe(labels);
      expect(fileInFolder(b), b.id).toBe(`dueDays = ${days}`);
      expect(b.commits.filter((c) => isLost(b, c)).join(' '), b.id).toBe(lost);
      expect(reflogIds(b), b.id).toBe(reflog);
    }
  });

  it('adds a reflog line at the top exactly when HEAD moves', () => {
    for (let i = 0; i < route.length; i++) {
      const b = route[i];
      expect(b.reflog[0].commit, b.id).toBe(headCommit(b));
      if (i === 0) continue;
      const before = route[i - 1];
      const moved = headName(b) !== headName(before) || headCommit(b) !== headCommit(before);
      expect(b.reflog.slice(moved ? 1 : 0), b.id).toEqual(before.reflog);
      if (/^git (branch|tag|show|log|reflog)\b/.test(b.command)) expect(moved, b.id).toBe(false);
    }
  });

  it('names only commits that are there', () => {
    for (const b of route) {
      const known = b.commits.map((c) => COMMITS[c].gitId);
      const text = [b.command, b.caption, b.output, b.outcome, ...b.reflog.map((l) => l.text)];
      for (const id of text.join('\n').match(/\b[0-9a-f]{7}(?=\b|[0-9a-f]{33}\b)/g) ?? [])
        expect(known, b.id).toContain(id);
    }
  });
});

describe('output', () => {
  it('logs exactly the commits that main and v1.0 lead to', () => {
    for (const id of ['bug-on-release', 'not-in-the-log']) {
      const b = beat(id);
      const reached = new Set([...historyOf(b.branches.main!), ...historyOf(b.tags['v1.0']!)]);
      expect(b.output!.split('\n')).toEqual(
        [...reached].map((c) => `${COMMITS[c].gitId} ${COMMITS[c].message}`)
      );
    }
  });

  it('has the complete warning when you leave the fix', () => {
    expect(beat('leave-it-behind').output).toBe(
      [
        'Warning: you are leaving 1 commit behind, not connected to',
        'any of your branches:',
        '',
        '  a51b077 Fix due date',
        '',
        'If you want to keep it by creating a new branch, this may be a good time',
        'to do so with:',
        '',
        ' git branch <new-branch-name> a51b077',
        '',
        "Switched to branch 'main'",
      ].join('\n')
    );
  });

  it.each(['in-the-reflog', 'both-in-the-reflog'])('prints the reflog as drawn: %s', (id) => {
    const b = beat(id);
    expect(b.output!.replace(/([0-9a-f]{7})[0-9a-f]{33}/g, '$1').split('\n')).toEqual(
      b.reflog.map((l, n) => `${COMMITS[l.commit].gitId} HEAD@{${n}}: ${l.text}`)
    );
  });
});

describe('aha beats', () => {
  it('in-the-reflog: the log does not list the commit, but it exists', () => {
    const b = beat('in-the-reflog');
    expect(isLost(b, 'fix')).toBe(true);
    expect(inReflog(b, 'fix')).toBe(true);
  });

  it('branch-on-the-fix: a rescue does not make the commit again', () => {
    const { branches, ...after } = beat('branch-on-the-fix');
    const before = beat('in-the-reflog');
    expect(isLost(before, 'fix')).toBe(true);
    expect(isLost({ branches, ...after }, 'fix')).toBe(false);
    expect(branches).toEqual({ ...before.branches, 'fix-1.0': 'fix' });
    for (const key of ['commits', 'tags', 'head', 'reflog'] as const)
      expect(after[key]).toEqual(before[key]);
  });

  it('copy-onto-main: cherry-pick makes another commit and leaves the first', () => {
    const b = beat('copy-onto-main');
    expect(COMMITS.copy.message).toBe(COMMITS.fix.message);
    expect(COMMITS.copy.dueDays).toBe(COMMITS.fix.dueDays);
    expect(COMMITS.copy.gitId).not.toBe(COMMITS.fix.gitId);
    expect(COMMITS.copy.parent).not.toBe(COMMITS.fix.parent);
    expect(isLost(b, 'fix')).toBe(true);
    expect(isLost(b, 'copy')).toBe(false);
  });
});

describe('helpers', () => {
  it('follows a commit to all its parents', () => {
    const histories = (Object.keys(COMMITS) as CommitName[]).map((c) => historyOf(c).join(' '));
    expect(histories).toEqual(['release', 'export release', 'fix release', 'copy export release']);
  });

  it('puts branches first, joins HEAD to its branch, and draws a detached HEAD alone', () => {
    const texts = (id: string, c: CommitName) => labelsOn(beat(id), c).map((l) => l.text);
    expect(texts('bug-on-release', 'export')).toEqual(['HEAD → main']);
    expect(texts('check-out-release', 'release')).toEqual(['v1.0', 'HEAD']);
    expect(texts('check-out-release', 'export')).toEqual(['main']);
    expect(texts('tag-the-fix', 'fix')).toEqual(['HEAD → fix-1.0', 'v1.0.1']);
    expect(texts('leave-it-behind', 'fix')).toEqual([]);
  });
});
