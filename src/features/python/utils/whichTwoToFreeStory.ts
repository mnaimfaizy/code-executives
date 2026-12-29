/**
 * Four objects with the same count: how Python knows which two to free. Rendered in 2D only.
 * Spec: docs/stories/python/which-two-to-free.md
 *
 * One program, twelve beats. Every beat is a full snapshot of the stack and the heap, after its
 * line or after its step inside `gc.collect()`. No count and no tag is stored: they are derived
 * from the references, so a drawing cannot show a number that its arrows contradict.
 */
import {
  getReferences,
  type HeapObject,
  type Placed,
  type Snapshot,
  type StackFrame,
} from '../../../shared/snapshot';
import type { ObjectBadge } from '../../../shared/components/viz/stackheap/types';

export type ShotId = 'overview' | 'bridge' | 'heap';
export type PageId = 'home' | 'about' | 'draft' | 'note';
/** The step inside gc.collect(). Absent while the collector doesn't work. */
export type CollectorStep = 'copy' | 'subtract' | 'keep' | 'free';

export interface StoryBeat extends Snapshot<Placed<HeapObject<'object'>>> {
  id: string;
  title: string;
  /** `code` in backticks is drawn as code. */
  caption: string;
  /** 1-based line in STORY_CODE that has just run. */
  line: number;
  shot: ShotId;
  /** Ids of pages, and slot keys (`run.home`, `home.link`). */
  focus: string[];
  collector?: CollectorStep;
  /** What this beat adds to the console. */
  prints: string[];
}

export const STORY_CODE = `import gc

class Page:
    def __init__(self, name):
        self.name = name
        self.link = None
    def __del__(self):
        print("freeing", self.name)

def run():
    home = Page("home")
    home.link = Page("about")
    draft, note = Page("draft"), Page("note")
    draft.link = note
    note.link = draft
    del draft, note
    print("names deleted")
    gc.collect()
    print("still here:", home.link.name)
run()`;

type Page = Placed<HeapObject<'object'>>;

/** Fixed cells: the pages in use above, the pair that is dropped below. */
const CELLS: Record<PageId, Page['cell']> = {
  home: { col: 0, row: 0 },
  about: { col: 1, row: 0 },
  draft: { col: 0, row: 1 },
  note: { col: 1, row: 1 },
};

const page = (id: PageId, link?: PageId): Page => ({
  id,
  label: 'Page',
  kind: 'object',
  state: 'live',
  slots: [
    { name: 'name', value: `"${id}"` },
    link ? { name: 'link', refId: link } : { name: 'link', value: 'None' },
  ],
  cell: CELLS[id],
});
const freed = (p: Page): Page => ({ ...p, state: 'collected' });

/** The module's frame, and `run()` above it with its names while it runs. */
const stack = (names?: PageId[]): StackFrame[] => [
  { id: 'module', name: '<module>', slots: [{ name: 'run', value: 'function' }] },
  ...(names
    ? [{ id: 'run', name: 'run()', slots: names.map((name) => ({ name, refId: name })) }]
    : []),
];

const IN_USE = [page('home', 'about'), page('about')];
const LINKED = [...IN_USE, page('draft', 'note'), page('note', 'draft')];

export const STORY_BEATS: StoryBeat[] = [
  {
    id: 'first-page',
    title: 'One page, one reference',
    caption:
      '`run` creates a page called home. One reference leads to it: the name `home`. Python keeps this number with the object. It is called the reference count, and here it is 1.',
    line: 11,
    shot: 'bridge',
    focus: ['run.home', 'home'],
    frames: stack(['home']),
    objects: [page('home')],
    prints: [],
  },
  {
    id: 'link-counts-too',
    title: 'A link counts too',
    caption:
      'Line 12 creates the page about. No name leads to it. Its only reference is the `link` of home. A link counts as much as a name, so the count of about is 1 as well.',
    line: 12,
    shot: 'bridge',
    focus: ['home.link', 'about'],
    frames: stack(['home']),
    objects: [page('home', 'about'), page('about')],
    prints: [],
  },
  {
    id: 'two-more',
    title: 'Two more pages',
    caption:
      'Line 13 creates draft and note. Each has one name in `run`, so each count is 1. Now four pages have the same count.',
    line: 13,
    shot: 'bridge',
    focus: ['run.draft', 'run.note', 'draft', 'note'],
    frames: stack(['home', 'draft', 'note']),
    objects: [page('home', 'about'), page('about'), page('draft'), page('note')],
    prints: [],
  },
  {
    id: 'cycle',
    title: 'Draft and note link to each other',
    caption:
      'Lines 14 and 15 link draft to note and note to draft. Each of them now has two references: its name and the link from the other page. So both counts are 2. Objects that lead to each other like this form a cycle.',
    line: 15,
    shot: 'bridge',
    focus: ['draft.link', 'note.link'],
    frames: stack(['home', 'draft', 'note']),
    objects: LINKED,
    prints: [],
  },
  {
    id: 'names-deleted',
    title: 'Deleting names does not delete objects',
    caption:
      '`del` removes the names `draft` and `note`, not the pages. Each count goes from 2 to 1, because the link from the other page is still there. Python frees an object when its count reaches 0. That does not happen here, so nothing is freed.',
    line: 16,
    shot: 'bridge',
    focus: ['draft', 'note'],
    frames: stack(['home']),
    objects: LINKED,
    prints: [],
  },
  {
    id: 'same-count',
    title: 'Four counts of 1, two in use',
    caption:
      'The program prints `names deleted`. All four counts are 1. But the program can reach only home, by its name, and about, through home. Nothing leads from `run` to draft or note any more. The counts do not show this difference. So how can Python find it?',
    line: 17,
    shot: 'overview',
    focus: ['run.home', 'home.link', 'home', 'about'],
    frames: stack(['home']),
    objects: LINKED,
    prints: ['names deleted'],
  },
  {
    id: 'copy',
    title: 'The collector copies each count',
    caption:
      "`gc.collect()` starts the collector, Python's second way to free objects. First it copies each count into a second number, the working number. It will change only this copy. The real counts stay as they are.",
    line: 18,
    shot: 'heap',
    focus: ['home', 'about', 'draft', 'note'],
    collector: 'copy',
    frames: stack(['home']),
    objects: LINKED,
    prints: [],
  },
  {
    id: 'subtract',
    title: 'It subtracts the links between objects',
    caption:
      'The collector follows each link from one object to another and subtracts 1 from the working number there. about, draft and note now have 0. home still has 1, because its reference is not a link from an object. It is a name in `run`, which is still running.',
    line: 18,
    shot: 'heap',
    focus: ['home.link', 'draft.link', 'note.link'],
    collector: 'subtract',
    frames: stack(['home']),
    objects: LINKED,
    prints: [],
  },
  {
    id: 'keep',
    title: 'Zero does not always mean unused',
    caption:
      'home has more than 0, so something outside uses it, and the collector keeps it. Then it follows the links of home and reaches about. So about is kept too, although its number is 0. No kept page leads to draft or note. They are unreachable.',
    line: 18,
    shot: 'heap',
    focus: ['home', 'home.link', 'about'],
    collector: 'keep',
    frames: stack(['home']),
    objects: LINKED,
    prints: [],
  },
  {
    id: 'free',
    title: 'Draft and note are freed',
    caption:
      'Nothing in use reaches draft or note, so the collector frees both. First it calls `__del__` on each, which prints `freeing draft` and `freeing note`. Then it removes their links. Both counts fall to 0, and Python frees the pages.',
    line: 18,
    shot: 'heap',
    focus: ['draft', 'note'],
    collector: 'free',
    frames: stack(['home']),
    objects: [...IN_USE, freed(page('draft', 'note')), freed(page('note', 'draft'))],
    prints: ['freeing draft', 'freeing note'],
  },
  {
    id: 'still-here',
    title: 'Home and about are still there',
    caption:
      'The collector is done, and the program goes on. It reaches about through home and prints `still here: about`. Both counts are still 1. The collector never changed them.',
    line: 19,
    shot: 'bridge',
    focus: ['run.home', 'home.link', 'about'],
    frames: stack(['home']),
    objects: IN_USE,
    prints: ['still here: about'],
  },
  {
    id: 'count-zero',
    title: 'Count 0, freed at once',
    caption:
      '`run` ends, and its name `home` goes away. The count of home drops to 0, so Python frees it at once. That removes the link to about, whose count drops to 0 too. Both are freed without the collector. It is needed only for cycles.',
    line: 20,
    shot: 'overview',
    focus: ['home', 'about'],
    frames: stack(),
    objects: IN_USE.map(freed),
    prints: ['freeing home', 'freeing about'],
  },
];

/** The reference count: how many references lead to the object. */
export const countOf = (beat: StoryBeat, id: string): number =>
  getReferences(beat).filter((r) => r.to === id).length;

const isFreed = (beat: StoryBeat, id: string) =>
  beat.objects.some((o) => o.id === id && o.state === 'collected');

/**
 * The collector's own number for an object: a copy of the count, from which it then subtracts the
 * references that come from other objects. Undefined while it doesn't work, and once it has freed
 * the object.
 */
export function workingOf(beat: StoryBeat, id: string): number | undefined {
  if (!beat.collector || isFreed(beat, id)) return undefined;
  if (beat.collector === 'copy') return countOf(beat, id);
  const links = getReferences(beat).filter((r) => r.to === id && r.fromKind === 'object');
  return countOf(beat, id) - links.length;
}

/** What the collector keeps: every object with a number above 0, and all that their links reach. */
export function keptIds(beat: StoryBeat): Set<string> {
  const links = getReferences(beat).filter((r) => r.fromKind === 'object');
  const kept = new Set<string>();
  const queue = beat.objects.map((o) => o.id).filter((id) => (workingOf(beat, id) ?? 0) > 0);
  for (let id = queue.shift(); id !== undefined; id = queue.shift()) {
    if (kept.has(id)) continue;
    kept.add(id);
    queue.push(...links.filter((r) => r.fromOwner === id).map((r) => r.to));
  }
  return kept;
}

/** The numbers and the tag of every page, for the view. */
export function badgesOf(beat: StoryBeat): Map<string, ObjectBadge> {
  const decided = beat.collector === 'keep' || beat.collector === 'free';
  const kept = keptIds(beat);
  return new Map(
    beat.objects.map(({ id }) => [
      id,
      {
        count: countOf(beat, id),
        working: workingOf(beat, id),
        tag: isFreed(beat, id)
          ? 'freed'
          : decided
            ? kept.has(id)
              ? 'kept'
              : 'unreachable'
            : undefined,
      },
    ])
  );
}

/** The Console as it stands on beat `index`: every line so far, and how many of them are new. */
export const consoleAt = (index: number): { lines: string[]; fresh: number } => ({
  lines: STORY_BEATS.slice(0, index + 1).flatMap((b) => b.prints),
  fresh: STORY_BEATS[index].prints.length,
});

const STEP_NOTES: Record<CollectorStep, string> = {
  copy: 'Inside gc.collect(), step 1 of 4: copy the counts.',
  subtract: 'Inside gc.collect(), step 2 of 4: subtract the links.',
  keep: 'Inside gc.collect(), step 3 of 4: keep what can be reached.',
  free: 'Inside gc.collect(), step 4 of 4: free the rest.',
};

/** What stands under the code where the line alone doesn't say what happens. */
export function lineNote(beat: StoryBeat): string | undefined {
  if (beat.collector) return STEP_NOTES[beat.collector];
  const ended = !beat.frames.some((f) => f.id === 'run');
  return ended ? `run() has ended. The program is back on line ${beat.line}.` : undefined;
}
