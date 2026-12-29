import { describe, expect, it } from 'vitest';
import {
  STORY_BEATS,
  STORY_CODE,
  VERSIONS,
  gitHasHad,
  isInOlderCommit,
  leavingNote,
  leftOn,
  stagedMatchesCommit,
  versionIn,
  type PlaceId,
} from './whichVersionIsWhereStory';

const LINES = STORY_CODE.split('\n');
const PLACE_IDS: PlaceId[] = ['file', 'staged', 'commit'];
const indexOf = (id: string) => STORY_BEATS.findIndex((b) => b.id === id);
const beat = (id: string) => STORY_BEATS[indexOf(id)];
const prev = (id: string) => STORY_BEATS[indexOf(id) - 1];
const words = (text: string) => text.trim().split(/\s+/).length;
const versions = (id: string) => PLACE_IDS.map((p) => versionIn(beat(id), p));

describe('which version is where story model', () => {
  it('tells the approved 10 beats over 12 lines', () => {
    expect(STORY_BEATS).toHaveLength(10);
    expect(new Set(STORY_BEATS.map((b) => b.id)).size).toBe(10);
    expect(LINES).toHaveLength(12);
    expect(STORY_BEATS.map((b) => b.line)).toEqual([3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  });

  it.each(STORY_BEATS)('$id is internally consistent', (b) => {
    expect(words(b.title)).toBeLessThanOrEqual(8);
    expect(words(b.caption)).toBeLessThanOrEqual(60);

    // All three places, always in the same cell, no two in one.
    expect(b.places.map((p) => p.id)).toEqual(PLACE_IDS);
    expect(b.places.map((p) => p.cell)).toEqual([
      { col: 0, row: 0 },
      { col: 1, row: 0 },
      { col: 2, row: 0 },
    ]);

    const keys = [
      ...PLACE_IDS,
      ...PLACE_IDS.map((p) => `${p}.version`),
      ...(b.action?.kind === 'copy' ? ['copy'] : []),
    ];
    for (const key of b.focus) expect(keys).toContain(key);
  });

  it('holds the versions of the recorded run', () => {
    expect(STORY_BEATS.map((b) => PLACE_IDS.map((p) => versionIn(b, p)).join(' '))).toEqual([
      'v1 v1 v1',
      'v2 v1 v1',
      'v2 v2 v1',
      'v3 v2 v1',
      'v3 v2 v2',
      'v3 v2 v2',
      'v3 v3 v2',
      'v4 v3 v2',
      'v3 v3 v2',
      'v3 v2 v2',
    ]);
  });

  it('lets only the action change anything', () => {
    expect(STORY_BEATS[0].action).toBeUndefined();
    STORY_BEATS.slice(1).forEach((b, i) => {
      const before = STORY_BEATS[i];
      const { action } = b;
      const changed = action?.kind === 'copy' ? action.to : action?.kind === 'edit' ? 'file' : null;
      for (const p of PLACE_IDS)
        if (p !== changed) expect(versionIn(b, p), `${b.id} ${p}`).toBe(versionIn(before, p));
      if (action?.kind === 'copy')
        expect(versionIn(b, action.to)).toBe(versionIn(before, action.from));
      if (action?.kind === 'edit') expect(versionIn(b, 'file')).not.toBe(versionIn(before, 'file'));
      expect(action).toBeDefined();
    });
  });

  it('copies the right way for each command', () => {
    const ways: Record<string, string> = {
      'git add': 'file > staged',
      'git commit': 'staged > commit',
      'git restore': 'staged > file',
      'git restore --staged': 'commit > staged',
    };
    const seen = new Set<string>();
    for (const { action } of STORY_BEATS) {
      if (action?.kind !== 'copy') continue;
      expect(`${action.from} > ${action.to}`).toBe(ways[action.label]);
      seen.add(action.label);
    }
    expect([...seen].sort()).toEqual(Object.keys(ways).sort());
  });

  it('agrees with the code', () => {
    const writes = (content: string) => `echo "${content}" > config.yml`;
    expect(LINES[0]).toBe(writes(VERSIONS[versionIn(STORY_BEATS[0], 'commit')].content));
    for (const b of STORY_BEATS) {
      const line = LINES[b.line - 1];
      if (b.action?.kind === 'copy') expect(line.startsWith(`${b.action.label} `)).toBe(true);
      if (b.action?.kind === 'edit')
        expect(line).toBe(writes(VERSIONS[versionIn(b, 'file')].content));
    }
    // `git restore` alone must not be the label of the `--staged` line.
    expect(LINES[beat('restore-from-staged').line - 1]).not.toContain('--staged');
  });

  it('holds three different versions on beat 4', () => {
    expect(new Set(versions('edit-again')).size).toBe(3);
  });

  it('aha: a commit takes the staged version, not the newest edit', () => {
    const b = beat('commit-takes-staged');
    expect(versionIn(b, 'commit')).toBe(versionIn(prev(b.id), 'staged'));
    expect(versionIn(b, 'commit')).toBe('v2');
    expect(versionIn(b, 'file')).toBe('v3');
  });

  it('aha: a commit does not empty the staging area', () => {
    for (const id of ['edit-again', 'commit-takes-staged', 'staging-not-empty'])
      expect(versionIn(beat(id), 'staged')).toBe('v2');
    const b = beat('staging-not-empty');
    expect(stagedMatchesCommit(b)).toBe(true);
    expect(b.action).toEqual({
      kind: 'look',
      place: 'staged',
      output: VERSIONS[versionIn(b, 'staged')].content,
    });
  });

  it('aha: restore copies from the staging area, and an edit never staged is gone', () => {
    const b = beat('restore-from-staged');
    expect(versionIn(b, 'file')).toBe(versionIn(prev(b.id), 'staged'));
    expect(versionIn(b, 'file')).not.toBe(versionIn(prev(b.id), 'commit'));
    expect(leftOn(indexOf(b.id))).toEqual({ version: 'v4', place: 'file' });
    expect(gitHasHad('v4', indexOf(b.id))).toBe(false);
  });

  it('says what became of a version on beats 5 and 9 only', () => {
    expect(STORY_BEATS.map((_, i) => leavingNote(i))).toEqual([
      ...Array(4).fill(undefined),
      { place: 'commit', text: 'version 1 is in the older commit' },
      ...Array(3).fill(undefined),
      { place: 'file', text: 'version 4 is gone' },
      undefined,
    ]);
    expect(isInOlderCommit('v1', indexOf('commit-takes-staged'))).toBe(true);
  });
});
