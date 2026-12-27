/**
 * Which Version Is Where?: one file, four versions, three places. One beat model, drawn by the
 * 2D view.
 * Spec: docs/stories/git/which-version-is-where.md
 */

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
  /** Place ids, `<place>.version`, and `copy` for the arrow. */
  focus: string[];
}

export const FILE_NAME = 'config.yml';

export const STORY_CODE = `echo "timeout: 10" > config.yml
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
git restore --staged config.yml`;

export const VERSIONS: Record<VersionId, Version> = {
  v1: { id: 'v1', number: 1, content: 'timeout: 10' },
  v2: { id: 'v2', number: 2, content: 'timeout: 20' },
  v3: { id: 'v3', number: 3, content: 'timeout: 30' },
  v4: { id: 'v4', number: 4, content: 'timeout: 40' },
};

const places = (file: VersionId, staged: VersionId, commit: VersionId): Place[] => [
  { id: 'file', version: file, cell: { col: 0, row: 0 } },
  { id: 'staged', version: staged, cell: { col: 1, row: 0 } },
  { id: 'commit', version: commit, cell: { col: 2, row: 0 } },
];

const copy = (label: string, from: PlaceId, to: PlaceId): Action => ({
  kind: 'copy',
  from,
  to,
  label,
});
const add = copy('git add', 'file', 'staged');
const edit: Action = { kind: 'edit', place: 'file' };

/** Each beat is the snapshot after its line has run. */
export const STORY_BEATS: StoryBeat[] = [
  {
    id: 'all-match',
    title: 'One file, the same version in three places',
    caption:
      '`config.yml` is committed. Three places now hold a version of it: your file, the staging area and the last commit. All three hold version 1, `timeout: 10`. Each place keeps its own version, so from here on they can become different.',
    line: 3,
    shot: 'overview',
    places: places('v1', 'v1', 'v1'),
    focus: ['file', 'staged', 'commit'],
  },
  {
    id: 'edit-file',
    title: 'You edit, and only your file changes',
    caption:
      'You change the timeout to 20 and save. That is version 2, and it is only in your file. The staging area and the last commit still hold version 1. Saving a file does not stage it. You have to tell Git to do that.',
    line: 4,
    shot: 'file',
    places: places('v2', 'v1', 'v1'),
    action: edit,
    focus: ['file.version'],
  },
  {
    id: 'add-copies',
    title: 'git add copies your file',
    caption:
      '`git add` copies version 2 from your file to the staging area. It is a copy, not a move: your file is still there and still holds version 2. The last commit has not changed. The staging area now holds what the next commit will record.',
    line: 5,
    shot: 'file-staged',
    places: places('v2', 'v2', 'v1'),
    action: add,
    focus: ['file.version', 'staged.version', 'copy'],
  },
  {
    id: 'edit-again',
    title: 'Three places, three versions',
    caption:
      'You change the timeout to 30 and save. `git add` copied the file as it was at that moment, so the staging area still holds version 2. Now every place is different: version 3 in your file, version 2 staged, version 1 in the last commit. Which one will a commit take?',
    line: 6,
    shot: 'overview',
    places: places('v3', 'v2', 'v1'),
    action: edit,
    focus: ['file.version', 'staged.version', 'commit.version'],
  },
  {
    id: 'commit-takes-staged',
    title: 'The commit takes the staged version',
    caption:
      '`git commit` makes a new commit from the staging area. So the last commit now holds version 2, not your newest edit. Version 3 is still only in your file. Version 1 is not lost: it is still in the older commit.',
    line: 7,
    shot: 'staged-commit',
    places: places('v3', 'v2', 'v2'),
    action: copy('git commit', 'staged', 'commit'),
    focus: ['staged.version', 'commit.version', 'copy'],
  },
  {
    id: 'staging-not-empty',
    title: 'The staging area is not empty',
    caption:
      '`git show :config.yml` prints the staged version. It is still version 2: the commit copied it and left it there. The staging area is not a list of changes. It lists every file that Git tracks, with its content. "Nothing staged" only means that it matches the last commit.',
    line: 8,
    shot: 'staged',
    places: places('v3', 'v2', 'v2'),
    action: { kind: 'look', place: 'staged', output: 'timeout: 20' },
    focus: ['staged', 'staged.version'],
  },
  {
    id: 'add-version-3',
    title: 'git add replaces the staged version',
    caption:
      '`git add` copies version 3 from your file to the staging area, where it takes the place of version 2. Version 2 is not lost, because the last commit holds it. A commit now would record version 3, but you do not commit yet.',
    line: 9,
    shot: 'file-staged',
    places: places('v3', 'v3', 'v2'),
    action: add,
    focus: ['file.version', 'staged.version', 'copy'],
  },
  {
    id: 'edit-version-4',
    title: 'Version 4 is only in your file',
    caption:
      'You change the timeout to 40 and save. Version 4 is in one place only: your file. You have not run `git add`, so Git has no copy of it. The staging area holds version 3, and the last commit holds version 2.',
    line: 10,
    shot: 'file',
    places: places('v4', 'v3', 'v2'),
    action: edit,
    focus: ['file.version'],
  },
  {
    id: 'restore-from-staged',
    title: 'git restore brings back the staged version',
    caption:
      '`git restore` copies the other way, from the staging area to your file. You get version 3 back, not version 2 from the last commit. Version 4 is gone. You never ran `git add` on it, so Git has no copy to bring back. It did not ask you first.',
    line: 11,
    shot: 'file-staged',
    places: places('v3', 'v3', 'v2'),
    action: copy('git restore', 'staged', 'file'),
    focus: ['staged.version', 'file.version', 'copy'],
  },
  {
    id: 'unstage',
    title: 'git restore --staged changes only the staging area',
    caption:
      'With `--staged`, the copy goes from the last commit to the staging area. Version 2 is staged again. Your file is not touched and still holds version 3. So plain `git restore` changes your file, and `git restore --staged` changes the staging area.',
    line: 12,
    shot: 'staged-commit',
    places: places('v3', 'v2', 'v2'),
    action: copy('git restore --staged', 'commit', 'staged'),
    focus: ['commit.version', 'staged.version', 'copy'],
  },
];

// Pure helpers shared by the view and the tests: derive facts, never store them twice.

export const isFocused = (beat: StoryBeat, key: string) => beat.focus.includes(key);

export const versionIn = (beat: StoryBeat, place: PlaceId): VersionId =>
  beat.places.find((p) => p.id === place)!.version;

/** What "nothing staged" means. */
export const stagedMatchesCommit = (beat: StoryBeat): boolean =>
  versionIn(beat, 'staged') === versionIn(beat, 'commit');

/**
 * The version that was in at least one place on the beat before and is in none now, with the
 * place it was in. `index` counts from 0.
 */
export function leftOn(index: number): { version: VersionId; place: PlaceId } | undefined {
  if (index < 1) return undefined;
  const now = STORY_BEATS[index].places.map((p) => p.version);
  const gone = STORY_BEATS[index - 1].places.find((p) => !now.includes(p.version));
  return gone && { version: gone.version, place: gone.id };
}

/** True when Git got a copy of the version, on this beat or an earlier one. */
export const gitHasHad = (version: VersionId, index: number): boolean =>
  STORY_BEATS.slice(0, index + 1).some(
    (b) => versionIn(b, 'staged') === version || versionIn(b, 'commit') === version
  );

/** True when an earlier commit holds the version and the last one does not. */
export const isInOlderCommit = (version: VersionId, index: number): boolean =>
  versionIn(STORY_BEATS[index], 'commit') !== version &&
  STORY_BEATS.slice(0, index).some((b) => versionIn(b, 'commit') === version);

/** What became of a version that is in none of the three places any more. */
export function leavingNote(index: number): { place: PlaceId; text: string } | undefined {
  const left = leftOn(index);
  if (!left) return undefined;
  const name = `version ${VERSIONS[left.version].number}`;
  if (isInOlderCommit(left.version, index))
    return { place: left.place, text: `${name} is in the older commit` };
  return gitHasHad(left.version, index)
    ? undefined
    : { place: left.place, text: `${name} is gone` };
}
