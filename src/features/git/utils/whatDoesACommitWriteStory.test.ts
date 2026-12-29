import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  STORY_BEATS,
  STORY_CODE,
  changedFiles,
  filesIn,
  getObject,
  getReferences,
  namesOf,
  sharedObjects,
  slotKey,
  tagFor,
  writtenOn,
  type GitObject,
  type ObjectId,
  type StoryBeat,
} from './whatDoesACommitWriteStory';

const LINES = STORY_CODE.split('\n');
const indexOf = (id: string) => STORY_BEATS.findIndex((b) => b.id === id);
const beat = (id: string) => STORY_BEATS[indexOf(id)];
const last = STORY_BEATS[STORY_BEATS.length - 1];
const words = (text: string) => text.trim().split(/\s+/).length;
const count = (b: StoryBeat, kind: GitObject['kind']) =>
  b.objects.filter((o) => o.kind === kind).length;

describe('what does a commit write story model', () => {
  it('tells the approved 10 beats over 12 lines', () => {
    expect(STORY_BEATS).toHaveLength(10);
    expect(new Set(STORY_BEATS.map((b) => b.id)).size).toBe(10);
    expect(LINES).toHaveLength(12);
    expect(STORY_BEATS.map((b) => b.line)).toEqual([3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  });

  it.each(STORY_BEATS)('$id is internally consistent', (b) => {
    expect(words(b.title)).toBeLessThanOrEqual(8);
    expect(words(b.caption)).toBeLessThanOrEqual(60);

    for (const ref of getReferences(b)) expect(getObject(b, ref.to), ref.key).toBeDefined();

    const keys = [
      ...b.files.flatMap((f) => [f.id, slotKey(f.id, 'lines')]),
      ...b.objects.map((o) => o.id),
      ...b.objects.filter((o) => o.kind === 'blob').map((o) => slotKey(o.id, 'lines')),
      ...getReferences(b).map((r) => r.key),
    ];
    for (const key of b.focus) expect(keys).toContain(key);

    for (const region of [b.files, b.objects]) {
      const cells = region.map((e) => `${e.cell.col},${e.cell.row}`);
      expect(new Set(cells).size).toBe(cells.length);
    }
    for (const o of b.objects) {
      expect(o.cell.col).toBeLessThan(3);
      expect(o.cell.row).toBeLessThan(4);
    }
  });

  it('has the objects of the recorded run', () => {
    expect(STORY_BEATS.map((b) => b.objects.length)).toEqual([0, 2, 6, 6, 6, 7, 10, 10, 10, 10]);
    expect(STORY_BEATS.map((b) => count(b, 'blob'))).toEqual([0, 2, 2, 2, 2, 3, 3, 3, 3, 3]);
    expect(STORY_BEATS.map((b) => count(b, 'tree'))).toEqual([0, 0, 3, 3, 3, 3, 5, 5, 5, 5]);
    expect(STORY_BEATS.map((b) => count(b, 'commit'))).toEqual([0, 0, 1, 1, 1, 1, 2, 2, 2, 2]);
  });

  it('never changes an object, and never loses one', () => {
    STORY_BEATS.slice(1).forEach((b, i) => {
      for (const o of STORY_BEATS[i].objects) expect(getObject(b, o.id), o.id).toEqual(o);
    });
  });

  it('writes one chain on beat 7, from the new blob up to the commit', () => {
    const chain = writtenOn(6);
    expect(chain).toEqual(['src-tree-2', 'top-tree-2', 'commit-2']);
    const recent: ObjectId[] = [...chain, ...writtenOn(5)];
    for (const id of chain)
      expect(
        getReferences(STORY_BEATS[6]).some((r) => r.from === id && recent.includes(r.to)),
        id
      ).toBe(true);
  });

  it('keeps the first commit complete', () => {
    for (const b of STORY_BEATS.slice(2))
      expect(filesIn(b, 'commit-1')).toEqual({
        'docs/guide.md': ['# Welcome'],
        'src/app.py': ['name = "Ada"', 'print(name)'],
      });
    const b = beat('first-commit-complete');
    expect(b.output).toBe(filesIn(b, 'commit-1')['src/app.py'].join('\n'));
  });

  it('shows the ids that Git gives these contents', () => {
    const hash = (type: string, body: Buffer) =>
      createHash('sha1')
        .update(Buffer.concat([Buffer.from(`${type} ${body.length}\0`), body]))
        .digest('hex');
    const idOf = (id: ObjectId): string => {
      const o = getObject(last, id)!;
      if (o.kind === 'blob')
        return hash('blob', Buffer.from(o.lines.map((l) => `${l}\n`).join('')));
      if (o.kind === 'commit') throw new Error('A commit has no id in this story');
      return hash(
        'tree',
        Buffer.concat(
          o.entries.flatMap((e) => [
            Buffer.from(
              `${getObject(last, e.target)!.kind === 'tree' ? '40000' : '100644'} ${e.name}\0`
            ),
            Buffer.from(idOf(e.target), 'hex'),
          ])
        )
      );
    };
    for (const o of last.objects)
      if (o.kind !== 'commit') expect(idOf(o.id).slice(0, 7), o.id).toBe(o.gitId);
    // Beat 8 prints one of them in full.
    expect(beat('docs-is-reused').output).toBe(`${idOf('docs-tree')}\n${idOf('docs-tree')}`);
  });

  it('prints what the picture shows', () => {
    const src = getObject(last, 'src-tree-1')!;
    const [ada, sam] = (['app-blob-1', 'app-blob-2'] as const).map((id) => {
      const o = getObject(last, id)!;
      return o.kind === 'blob' ? o.gitId : '';
    });
    expect(src.kind === 'tree' && src.entries).toHaveLength(1);
    expect(beat('name-is-in-the-tree').output).toBe(`100644 blob ${ada}\tapp.py`);
    expect(beat('show-compares').output).toContain(`index ${ada}..${sam} 100644`);
  });

  it('shows no commit id, and never says that Git stores no differences', () => {
    for (const b of STORY_BEATS) {
      const text = `${b.title} ${b.caption} ${b.output ?? ''}`;
      expect(text).not.toMatch(/commit [0-9a-f]{7}/i);
      expect(text).not.toMatch(/(never|doesn't|does not) stores? (the )?(diff|change)/i);
    }
    for (const o of last.objects) if (o.kind === 'commit') expect(o).not.toHaveProperty('gitId');
  });

  it('aha: a blob has no name, the tree gives it one', () => {
    const b = beat('name-is-in-the-tree');
    expect(namesOf(b, 'app-blob-1')).toEqual(['app.py']);
    expect(getReferences(b).find((r) => r.to === 'app-blob-1')!.from).toBe('src-tree-1');
    for (const o of last.objects)
      if (o.kind === 'blob') expect(o.lines.join('\n')).not.toMatch(/app\.py|guide\.md/);
  });

  it('aha: the second commit uses the docs tree again', () => {
    const b = beat('docs-is-reused');
    expect(sharedObjects(b)).toEqual(['docs-tree', 'guide-blob']);
    const docsOf = (id: ObjectId) =>
      getReferences(b).find((r) => r.key === slotKey(id, 'docs'))!.to;
    expect(docsOf('top-tree-1')).toBe('docs-tree');
    expect(docsOf('top-tree-2')).toBe('docs-tree');
    expect(writtenOn(6)).not.toContain('docs-tree');
    expect(sharedObjects(STORY_BEATS[5])).toEqual([]);
  });

  it('aha: the change is worked out from two snapshots', () => {
    const b = beat('show-compares');
    const changes = changedFiles(b, 'commit-1', 'commit-2');
    expect(changes).toEqual([
      { path: 'src/app.py', removed: ['name = "Ada"'], added: ['name = "Sam"'] },
    ]);
    const printed = b.output!.split('\n').filter((l) => /^[-+][^-+]/.test(l));
    expect(printed).toEqual(['-name = "Ada"', '+name = "Sam"']);
    const commit = getObject(b, 'commit-2')!;
    expect(Object.keys(commit).sort()).toEqual(['cell', 'id', 'kind', 'message', 'parent', 'tree']);
  });

  it('tags what is not in Git, what is new and what is reused', () => {
    const tagged = (tag: string) =>
      STORY_BEATS.map((b, i) =>
        [...b.files, ...b.objects].filter((e) => tagFor(i, e.id) === tag).map((e) => e.id)
      );
    const none: string[] = [];
    expect(tagged('not in Git')).toEqual([
      ['file-app', 'file-guide'],
      none,
      none,
      none,
      ['file-app'],
      ...Array(5).fill(none),
    ]);
    expect(tagged('reused')).toEqual([
      ...Array(7).fill(none),
      ['guide-blob', 'docs-tree'],
      none,
      none,
    ]);
    expect(tagged('new').map((ids) => ids.length)).toEqual([0, 2, 4, 0, 0, 1, 3, 0, 0, 0]);
  });
});
