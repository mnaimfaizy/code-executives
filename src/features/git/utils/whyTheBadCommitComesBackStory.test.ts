import { describe, expect, it } from 'vitest';
import {
  COMMITS,
  REGION_IDS,
  STORY_BEATS,
  STORY_CODE,
  changedBy,
  contains,
  gained,
  historyOf,
  isAncestor,
  isFastForward,
  lost,
  rateOn,
  reachable,
  tagFor,
  transferText,
  type CommitName,
} from './whyTheBadCommitComesBackStory';

const LINES = STORY_CODE.split('\n');
const indexOf = (id: string) => STORY_BEATS.findIndex((b) => b.id === id);
const beat = (id: string) => STORY_BEATS[indexOf(id)];
const words = (text: string) => text.trim().split(/\s+/).length;
/** Beat number (from 1), beat and the beat before, for every beat but the first. */
const steps = STORY_BEATS.slice(1).map((b, i) => ({ b, before: STORY_BEATS[i], index: i + 1 }));

describe('why the bad commit comes back story model', () => {
  it('tells the approved 11 beats over 15 lines', () => {
    expect(STORY_BEATS).toHaveLength(11);
    expect(new Set(STORY_BEATS.map((b) => b.id)).size).toBe(11);
    expect(LINES).toHaveLength(15);
    expect(STORY_BEATS.map((b) => b.line)).toEqual([2, 3, 4, 5, 7, 8, 9, 11, 12, 13, 15]);
  });

  it.each(STORY_BEATS)('$id is internally consistent', (b) => {
    expect(words(b.title)).toBeLessThanOrEqual(8);
    expect(words(b.caption)).toBeLessThanOrEqual(60);
    expect(Object.keys(b.regions)).toEqual(REGION_IDS);

    const cards = REGION_IDS.flatMap((id) => b.regions[id].commits);
    const cells = cards.map((c) => `${c.cell.col},${c.cell.row}`);
    expect(new Set(cells).size).toBe(cells.length);

    const keys = [
      ...cards.map((c) => c.id),
      ...REGION_IDS.flatMap((id) => [`${id}.main`, `${id}.rate`]),
      'you.originMain',
      'ben.originMain',
      ...(b.transfer ? ['transfer'] : []),
    ];
    for (const key of b.focus) expect(keys).toContain(key);

    // A label points to a commit that its row draws, and the server has no origin/main.
    for (const id of REGION_IDS) {
      const { main, originMain } = b.regions[id].refs;
      const drawn = b.regions[id].commits.map((c) => c.commit);
      expect(drawn).toContain(main);
      if (id === 'server') expect(originMain).toBeUndefined();
      else expect(drawn).toContain(originMain);
    }
  });

  it('has the labels and rates of the recorded run', () => {
    const row = (i: number) => {
      const { you, server, ben } = STORY_BEATS[i].regions;
      return [
        you.refs.main,
        you.refs.originMain,
        server.refs.main,
        ben.refs.main,
        ben.refs.originMain,
        ...REGION_IDS.map((id) => rateOn(STORY_BEATS[i], id).replace('rate = ', '')),
      ].join(' ');
    };
    expect(STORY_BEATS.map((_, i) => row(i))).toEqual([
      'bad bad bad bad bad 10 10 10',
      'discount bad bad bad bad 0.10 10 10',
      'discount bad bad bad bad 0.10 10 10',
      'discount discount discount bad bad 0.10 0.10 10',
      'discount discount discount cart bad 0.10 0.10 10',
      'discount discount discount cart discount 0.10 0.10 10',
      'discount discount cart cart cart 0.10 10 10',
      'cart cart cart cart cart 10 10 10',
      'revert cart cart cart cart 0.10 10 10',
      'revert revert revert cart cart 0.10 0.10 10',
      'revert revert revert revert revert 0.10 0.10 0.10',
    ]);
  });

  it('draws in the server and Ben’s row only what their labels lead to', () => {
    const drawn = (id: (typeof REGION_IDS)[number]) =>
      STORY_BEATS.map((b) => b.regions[id].commits.length);
    expect(drawn('you')).toEqual([2, 2, 2, 2, 2, 2, 2, 3, 4, 4, 4]);
    expect(drawn('server')).toEqual([2, 2, 2, 1, 1, 1, 3, 3, 3, 4, 4]);
    expect(drawn('ben')).toEqual([2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 4]);
  });

  it('follows the push rule', () => {
    const pushes = steps.filter(({ b }) => b.transfer && b.transfer.command !== 'pull');
    expect(pushes.map(({ b }) => b.id)).toEqual([
      'push-rejected',
      'force-push',
      'push-brings-it-back',
      'plain-push',
    ]);
    for (const { b, before } of pushes) {
      const { command, clone, rejected } = b.transfer!;
      const from = before.regions.server.refs.main;
      const to = before.regions[clone].refs.main;
      expect(isFastForward(from, to), b.id).toBe(command === 'push' && !rejected);
      expect(b.regions.server.refs.main).toBe(rejected ? from : to);
    }
  });

  it('pulls without taking a commit away', () => {
    for (const { b, index } of steps) {
      if (b.transfer?.command !== 'pull') continue;
      const { clone } = b.transfer;
      expect(b.regions[clone].refs.originMain).toBe(b.regions.server.refs.main);
      expect(lost(index, clone)).toEqual([]);
    }
  });

  it('changes only the rows that a command can reach', () => {
    for (const { b, before } of steps) {
      const allowed: string[] = b.transfer ? [b.transfer.clone, 'server'] : [b.actor];
      if (b.transfer) expect(b.transfer.clone).toBe(b.actor);
      for (const id of REGION_IDS)
        if (!allowed.includes(id)) expect(b.regions[id], b.id).toEqual(before.regions[id]);
    }
    for (const b of STORY_BEATS.slice(0, 4))
      expect(b.regions.ben).toEqual(STORY_BEATS[0].regions.ben);
  });

  it('fades a commit exactly when no label leads to it', () => {
    const faded = STORY_BEATS.flatMap((b, i) =>
      REGION_IDS.flatMap((id) =>
        b.regions[id].commits
          .filter((c) => {
            expect(c.state === 'reflog', `${b.id} ${c.id}`).toBe(!reachable(b, id).has(c.commit));
            return c.state === 'reflog';
          })
          .map((c) => `${i + 1} ${c.id} ${tagFor(c)}`)
      )
    );
    expect(faded).toEqual([4, 5, 6, 7].map((n) => `${n} you.bad in your reflog`));
  });

  it('keeps every commit in one column', () => {
    const columns: CommitName[] = ['discount', 'bad', 'cart', 'revert'];
    for (const b of STORY_BEATS)
      REGION_IDS.forEach((id, row) => {
        for (const c of b.regions[id].commits)
          expect(c.cell).toEqual({ col: columns.indexOf(c.commit), row });
      });
    expect(historyOf('revert')).toEqual(columns);
  });

  it('prints ids that belong to its commits, in the order a label moved', () => {
    const ids = Object.values(COMMITS).map((c) => c.gitId);
    for (const { b, before } of steps) {
      for (const id of b.output.match(/\b[0-9a-f]{7}\b/g) ?? []) expect(ids).toContain(id);

      const moved = b.output.match(/([0-9a-f]{7})\.{2,3}([0-9a-f]{7})/);
      if (!moved) continue;
      // Ben's first pull prints the move of origin/main; every other line is about a main.
      const ref = b.output.includes('origin/main') ? 'originMain' : 'main';
      const region = changedBy(b.transfer!);
      expect(moved.slice(1), b.id).toEqual([
        COMMITS[before.regions[region].refs[ref]!].gitId,
        COMMITS[b.regions[region].refs[ref]!].gitId,
      ]);
    }
  });

  it('agrees with the code: whose terminal, and which command', () => {
    for (const b of STORY_BEATS) {
      const comments = LINES.slice(0, b.line).filter((l) => l.startsWith('#'));
      expect(comments[comments.length - 1]).toBe(b.actor === 'you' ? '# you' : '# Ben');
      const line = LINES[b.line - 1];
      if (b.transfer) expect(line).toBe(`git ${b.transfer.command}`);
      else expect(line).toMatch(/^git (log|reset|add|revert) /);
    }
  });

  it('says what each push and pull did', () => {
    expect(STORY_BEATS.map((_, i) => transferText(i))).toEqual([
      undefined,
      undefined,
      'push rejected',
      'push --force: main loses Change rate',
      undefined,
      'pull: main stays, origin/main moves back',
      'push: main gains Change rate, Add cart',
      'pull: main gains Change rate, Add cart',
      undefined,
      'push: main gains Revert "Change rate"',
      'pull: main gains Revert "Change rate"',
    ]);
  });

  it('claims nothing about what the server keeps', () => {
    for (const b of STORY_BEATS) {
      const text = `${b.title} ${b.caption}`;
      expect(text).not.toMatch(/reflog only/i);
      expect(text).not.toMatch(/server (deletes|deleted|keeps|kept|still stores)/i);
    }
  });

  it('aha: a pull leaves the bad commit in Ben’s copy', () => {
    const b = beat('pull-keeps-it');
    expect(isAncestor(b.regions.server.refs.main, b.regions.ben.refs.main)).toBe(true);
    expect(contains(b, 'ben', 'bad')).toBe(true);
    expect(contains(b, 'server', 'bad')).toBe(false);
  });

  it('aha: a normal push brings the bad commit back', () => {
    expect(STORY_BEATS.slice(3, 7).map((b) => contains(b, 'server', 'bad'))).toEqual([
      false,
      false,
      false,
      true,
    ]);
    const b = beat('push-brings-it-back');
    expect(b.transfer).toEqual({ command: 'push', clone: 'ben' });
    expect(
      isFastForward(beat('pull-keeps-it').regions.server.refs.main, b.regions.server.refs.main)
    ).toBe(true);
  });

  it('aha: revert adds a commit and takes none away', () => {
    const b = beat('revert-adds');
    expect(gained(8, 'you')).toEqual(['revert']);
    expect(lost(8, 'you')).toEqual([]);
    expect(contains(b, 'you', 'bad')).toBe(true);
    expect(contains(b, 'you', 'cart')).toBe(true);
    expect(rateOn(b, 'you')).toBe('rate = 0.10');
  });
});
