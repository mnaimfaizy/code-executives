# Which Two to Free?

- Module / section: python › Memory Management
- Story id: `which-two-to-free`
- Question: Four objects have the same count. How does Python know which two to free?
- Sources: `docs/RESEARCH/An Intermediate's Guide to the Python Programming Language_ From Philosophy to Architecture.md` › 2.2 (reference counting, cyclic references) and 3.2 "Memory Management: Stack vs. Heap" (names hold references). The report doesn't say how the collector works, see "Prerequisites". Runs of the story's code on five Python versions, Python's documentation and CPython's source supply the rest, see "Claim sources". Quiz: supports `python-q05` and `python-q24`; two new questions, `python-q32` and `python-q33`.
- Status: draft, waiting for the owner's approval
- Ticket: #279

## Decided by the owner

1. The story is about **four objects with the same count, and how Python knows which two to free**.
2. **The example** is the linked pages program, unchanged (20 lines).
3. **Every object shows its count.** While the collector works, a second number stands next to it, the working number, and then a tag: `kept` or `unreachable`.
4. **2D only.**
5. The story **replaces all three**: `MemoryModel2D` (the file is deleted in the story's pull request), the Reference Counting Demo and the Garbage Collection Simulation. Advanced Concepts gets a link to the story. Generations, pymalloc and profiling stay only as the page's existing text.
6. **Two quiz questions**: q32 on a cycle that is still in use, q33 on `gc.disable()`.
7. **One Python corrections pull request comes first**: every mistake in the Python pages, the report and the quiz, including the GIL lines. Mistakes in the old tool and the two demos aren't corrected, because the story deletes them.
8. **Reuse the stack-and-heap view.** New parts are optional, and the Playground doesn't change. The story's text gives no 700 or 2000 and no generations. The page may say that the collector also runs by itself, at moments that depend on the version.

The owner also approved the outline: the 12 beats below, in this order.

**The takeaway**, shown under the story: "Python frees an object at once when its count reaches 0. Objects that only link to each other never get there. For them, the collector subtracts the links between objects and keeps everything that can still be reached from outside. It frees the rest."

## Prerequisites

The corrections pull request (decision 7) is merged before the story is built. All lines were checked against `origin/main` at 41308fb. `S/` is `src/features/python/components/sections/`, `V/` is `src/features/python/components/visualizations/2d/`. Quoted page text is shown as a visitor reads it, without its HTML tags.

### `S/MemoryManagement.tsx`

| Line | Current text | New text |
|---|---|---|
| 14 | `# 2 (a + getrefcount arg)` | `# 2: a and the argument (in a function, 3.14 shows 1)` |
| 34 | `# (700, 10, 10)` | `# depends on the version` |
| 50-53 | `# Find objects with circular references` to `print(f"Uncollectable: {gc.garbage}")` | The new sample below the table |
| 54 | `(700, 10, 10)\nGen 0: 85 collections, 1204 collected\nGen 1: 7 collections, 34 collected\nGen 2: 1 collections, 0 collected\nCollected 0 objects\nUncollectable: []` | The new output below the table. The tab's title (line 30) gets the addition "(example output from Python 3.13)" |
| 184 | "Cyclic GC (3 gens)" | "Cyclic GC" |
| 428-429 | "Incremented on assignment, decremented on del or scope exit." | "It goes up with every new reference: a name, an attribute, a list item, an argument. It goes down when a reference goes away: with del, when a name or attribute gets another value, or when a function ends." |
| 451-452 | "both stay at refcount=1 forever." | "without their names, both stay at refcount=1 until the cyclic GC frees them." |
| 465 | "3 Generations" | "Generations" |
| 467-468 | "Gen 0 (young, frequent), Gen 1 (middle), Gen 2 (old, rare). New objects start in Gen 0." | "Most versions have three: Gen 0 (young, frequent), Gen 1 (middle), Gen 2 (old, rare). New objects start in Gen 0. Python 3.14.0 to 3.14.4 have two, and the free-threaded build has none." |
| 472 | "Thresholds: (700, 10, 10)" | "Thresholds" |
| 474-475 | "Gen 0 runs after 700 alloc−dealloc. Gen 1 after 10 Gen-0 runs. Gen 2 after 10 Gen-1 runs." | "Gen 0 is due when allocations minus deallocations go above a limit: 700 up to Python 3.12, 2000 since 3.13. With three generations, Gen 1 is due after more than 10 Gen-0 runs. Gen 2 also needs enough new objects." |
| 479 | "Mark & Sweep" | "How It Finds Unused Cycles" |
| 481-482 | "Traces from root set, identifies unreachable cycles, decrements internal refcounts to detect garbage." | "In the default build, it copies each count and subtracts the references between the objects. It keeps every object with a number above 0, and everything these objects lead to. It frees the rest." |
| 506 | "256 KB" | "1 MiB (64-bit)" |
| 514 | "4 KB (one page)" | "16 KiB (64-bit)" |
| 522 | "8–512 bytes" | "16–512 bytes (64-bit)" |
| 524 | "64 size classes (8, 16, 24, ..., 512)." | "32 size classes (16, 32, 48, ..., 512)." |
| 535 | "No system calls for small objects — uses pre-allocated pools" | "Few system calls for small objects — most blocks come from pools that Python already has" |
| 553 | "Cache-friendly — pools fit in CPU cache lines" | "One size per pool — a freed block fits the next object of that size" |
| 573-574 | "Circular references, global caches that grow unbounded, or forgotten event listeners." | "Objects that something still references: global caches that grow without a limit, or forgotten event listeners. An unused cycle isn't a leak. The collector frees it." |
| 577-578 | "Use weakref, implement __del__, use context managers, profile with tracemalloc" | "Remove references that you no longer need, use weakref for caches, use context managers, profile with tracemalloc" |
| 640 | "Reduces per-instance memory by ~40% — no __dict__ overhead" | "Less memory per instance, because there is no __dict__. With 3 attributes, about 40% less on Python 3.11 to 3.14" |
| 682 | "Handles circular refs. 3 generations with configurable thresholds." | "Handles circular refs. When it runs depends on thresholds and on the Python version." |
| 693 | "Key Numbers" | "Key Numbers (64-bit)" |
| 697 | "3" | "3 (2 in 3.14.0–3.14.4)" |
| 701 | "700" | "700, since 3.13: 2000" |
| 705 | "256 KB" | "1 MiB" |
| 709 | "4 KB" | "16 KiB" |
| 713 | "8–512 B" | "16–512 B" |
| 717 | "64" | "32" |

**Lines 50 to 53**, the new sample. With `DEBUG_SAVEALL`, the collector keeps every unreachable object in `gc.garbage` instead of freeing it. The old sample never turned that off, so it created a leak.

```python
# See what the collector finds: SAVEALL keeps it instead of freeing it
gc.set_debug(gc.DEBUG_SAVEALL)
gc.collect()
print(f"Unreachable: {gc.garbage}")
gc.set_debug(0)       # turn it off again
gc.garbage.clear()    # let go of the kept objects
```

**Line 54**, the new output, from one run of the corrected sample on Python 3.13.14:

```text
(2000, 10, 10)
Gen 0: 3 collections, 24 collected
Gen 1: 0 collections, 0 collected
Gen 2: 0 collections, 0 collected
Collected 0 objects
Unreachable: []
```

### The GIL pages

| Where | Current text | New text |
|---|---|---|
| `S/GlobalInterpreterLock.tsx`, 187 | `# Or set: PYTHON_GIL=0` | `# A normal build can't switch the GIL off` |
| `S/GlobalInterpreterLock.tsx`, 318 | "the upcoming free-threaded mode" | "the optional free-threaded build" |
| `S/GlobalInterpreterLock.tsx`, 565-566 | "Python 3.13 (released Oct 2024) ships an experimental free-threaded build that removes the GIL entirely." | "Python 3.13 (released Oct 2024) added an experimental free-threaded build, which can run without the GIL. Since Python 3.14 this build is officially supported, but it's still optional." |
| `S/GlobalInterpreterLock.tsx`, 566-567 | "Threads can now execute Python bytecode truly in parallel on multiple cores." | "In it, threads can execute Python bytecode truly in parallel on multiple cores." |
| `S/GlobalInterpreterLock.tsx`, 599 | "Expected to become the default in Python 3.16+ after a transition period" | "Officially supported since Python 3.14, but not the default" |
| `S/GlobalInterpreterLock.tsx`, 680 | `/python?section=AdvancedConcepts` | `/python?section=Advanced%20Concepts` (today the button opens the Introduction) |
| `S/GlobalInterpreterLock.tsx`, 699 | "Every 5ms (Python 3.2+)" | "After 5 ms, if a thread waits" |
| `S/GlobalInterpreterLock.tsx`, 701 | "PEP 703 removes it" | "Optional build without it" |
| `V/GILVisualization.tsx`, 119 | "3. GIL Context Switch (every 5ms)" | "3. GIL Context Switch (after 5 ms)" |
| `V/GILVisualization.tsx`, 121 | "CPython forces a GIL release every 5ms (sys.getswitchinterval)." | "A thread that has waited 5 ms for the GIL asks the running thread to release it (sys.getswitchinterval)." |
| `V/GILVisualization.tsx`, 122 | `# Every ~5ms CPython:\n# 1. Suspends current thread\n# 2. Releases GIL` | `# When a thread has waited 5 ms:\n# 1. It asks for the GIL\n# 2. The running thread releases it` |
| `V/GILVisualization.tsx`, 338 | "PEP 703: Python 3.13 introduces experimental free-threaded (no-GIL) builds. True thread parallelism is coming!" | "PEP 703: Python 3.13 added a free-threaded (no-GIL) build as an experiment. Since 3.14 it is officially supported, but still optional." |
| `V/GILVisualization.tsx`, 339 | `# Python 3.13+ (experimental)\n# Build with: --disable-gil\n# Or: PYTHON_GIL=0 python3.13t` | `# Python 3.13+ (optional build)\n# Build with: --disable-gil\n# Run with: python3.13t` |

### The quiz, `quiz-banks/python.quiz.json`

| Question, line | Current text | New text |
|---|---|---|
| q31, option 3, 805 | "Generation counts keep rising while logically finished objects still appear in heap snapshots" | "Finished objects still appear in heap snapshots, even after a full garbage collection" |

The correct answers of q31 stay options 1, 3 and 5 (indexes 0, 2 and 4), and its explanation still fits. The number of collections always rises, so it was no evidence. q05, q14, q22 and q24 are right.

### The research report

| Line | Current text | New text |
|---|---|---|
| 35 | "Introduced list comprehensions, garbage collection, and improved Unicode support.3" | "Introduced list comprehensions, a garbage collector for reference cycles, and improved Unicode support.3" |
| 42 | "Future" | "2025" |
| 42 | "Planned features include PEP 703 (free-threading), a major step toward removing the GIL, and multiple interpreters in the standard library (PEP 734).8" | "Officially supports the free-threaded build, which can run without the GIL and is still optional (PEP 703, PEP 779), and adds multiple interpreters to the standard library (PEP 734).8" |
| 62 | "This system primarily relies on reference counting, where a counter tracks the number of variables pointing to an object, and a generational garbage collector handles more complex scenarios like cyclic references.13" | "This system primarily relies on reference counting. Each object has a count of the references to it, from names, attributes, list items and running C code. A separate garbage collector handles objects that reference each other.13" |
| 100 | "The garbage collection process is then responsible for automatically cleaning up unused objects from the heap when they are no longer referenced.14" | "An object is freed as soon as nothing references it any more. Unused objects that reference each other are found by the garbage collector.14" |
| 112 | "Another option is to use alternative Python interpreters, such as PyPy, Jython, or IronPython, that do not have a GIL.23" | "Another option is an alternative interpreter without a GIL, such as Jython or IronPython. PyPy does have a GIL.23" |
| 112 | "The Python community is also actively working on a long-term solution, with ongoing efforts like the "Gilectomy" (PEP 703\) to make the GIL optional.8" | "Since Python 3.13 there is also an optional free-threaded build of CPython (PEP 703).8 An earlier project with the same goal was called the Gilectomy." |
| 126 | "Absent 25" | "Present" |
| 204 | "because a fixed number of bytecode instructions have been executed" | "because another thread has waited for a time interval (5 ms by default)" |

**Text the report needs**, new, after line 100:

> **How the collector finds unused cycles.** Reference counting can't free objects that reference each other, because their counts never reach zero ([Garbage collector design](https://github.com/python/cpython/blob/v3.15.3/InternalDocs/garbage_collector.md)). For them, CPython has a second mechanism, the cyclic garbage collector (module `gc`). In the default build, it has no list of roots to start from. It works in four steps:
>
> 1. It copies the reference count of each object that it examines into a second number. The real count stays unchanged.
> 2. For each reference from one examined object to another, it subtracts 1 from the second number of the target.
> 3. An object whose number is still above zero is referenced from outside, for example by a local variable of a running function. The collector keeps it, and also everything that can be reached from it. So an object with the number zero isn't always garbage.
> 4. The remaining objects are unreachable. The collector calls their `__del__` methods and then clears their references. Their counts fall to zero, and they are freed.
>
> The steps are the functions `update_refs`, `subtract_refs`, `move_unreachable` and `delete_garbage` in [gc.c](https://github.com/python/cpython/blob/v3.15.3/Python/gc.c#L397). Python 3.10, 3.12, 3.13, 3.14 and 3.15 all have these four functions.
>
> **When it runs.** `gc.collect()` starts a full collection. The collector also runs by itself, at moments that depend on the Python version. `gc.disable()` stops only these automatic runs. Objects whose count reaches zero are still freed at once ([gc](https://docs.python.org/3/library/gc.html)).

### Facts that were marked as unproven, now checked

- **Gilectomy.** PEP 703 itself names it as a separate project by Larry Hastings, under "Related Work" ([PEP 703](https://peps.python.org/pep-0703/#gilectomy)).
- **Switch interval.** `DEFAULT_INTERVAL` is 5000 microseconds, and a waiting thread asks for the GIL after that time ([ceval_gil.c, lines 14 to 50, 147 and 335](https://github.com/python/cpython/blob/v3.15.3/Python/ceval_gil.c#L147)). So the GIL isn't released "every 5 ms" when no thread waits.
- **PyPy.** "Yes, PyPy has a GIL" ([PyPy FAQ](https://doc.pypy.org/en/latest/faq.html)). PEP 703 says that Jython and IronPython have none.

### Found while checking, not in the research

They are in the tables above: line 535 of the Memory Management page, lines 187, 318, 680, 699 and 701 of the GIL page, lines 119, 121, 122 and 339 of its animation, and lines 35, 100 and 126 of the report. `PYTHON_GIL=0` on a normal build ends with "Disabling the GIL is not supported by this build" (Run: 3.13.14 and 3.14.6).

### Deleted by the story, so not corrected

| Where | What is wrong there |
|---|---|
| `S/MemoryManagement.tsx`, 291-385 | Objects at count 0 wait for the collector. In Python they are already gone |
| `V/MemoryModel2D.tsx`, 57, 108, 152 | Counts of the number 42 |
| `V/MemoryModel2D.tsx`, 236, 254, 343, 404 | One threshold for all versions, objects at count 0 in Gen 0, "traces from roots" |
| `V/MemoryModel2D.tsx`, 419-420 | Arena, pool and block sizes |

**Other modules.** I searched all pages and reports for garbage collection and reference counting. None contradicts the story. The JavaScript page and report say that pure reference counting can never free a cycle. That is right, and it is why Python has the collector.

## Code

```python
import gc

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
run()
```

20 lines. Prints `names deleted`, `freeing draft`, `freeing note`, `still here: about`, `freeing home`, `freeing about`.

### Checked on 2026-12-28

CPython 3.10.4, 3.11.15, 3.12.13, 3.13.14 and 3.14.6, default builds, on one Windows machine. The scripts and logs are in the session's scratchpad, in `r279/spec/`.

| Check | Result |
|---|---|
| The program, unchanged (`a.py`) | The same six lines, 25 of 25 on each version |
| The counts after each line, and the working numbers before line 18 (`probe.py`) | As in the snapshots below, 20 of 20 on each version |
| Which names and links exist after each line (`dump_links.py`) | As in the snapshots, the same on all five |
| Where the program is when `__del__` runs (`frames.py`) | draft and note: `run`, line 18. home and about: the module, line 20. 20 of 20 on each version |
| The collector switched off, and no line 18 (`nocollect.py`) | `del` frees nothing. home and about are still freed when `run` ends. 20 of 20 on each version |

**Where the numbers come from:**

| Numbers | Origin |
|---|---|
| The counts on beats 1 to 9 and 11 | **Runs.** They are read from memory, so that reading adds no reference |
| The working numbers on beats 7 to 9 | **Computed**, from all objects that the collector examines and their references. CPython's own numbers during a collection weren't read |
| The order of beats 7 to 10 | **CPython's source.** The program sees `gc.collect()` as one call |
| Count 0 on beats 10 and 12 | **Documentation and source.** A freed object can't be measured |

`sys.settrace` changes one of the counts on 3.10, so the probes don't use it.

**What `line` means.** It is the line that has just run. Beats 7 to 10 all stand on line 18, during `gc.collect()`. **Beat 12 is on line 20**, not 19: when home and about are freed, `run` has already ended, and the running line is the call in the module (Run). A short text under the code says so:

| Beat | Text under the code |
|---|---|
| 7 | "Inside gc.collect(), step 1 of 4: copy the counts." |
| 8 | "Inside gc.collect(), step 2 of 4: subtract the links." |
| 9 | "Inside gc.collect(), step 3 of 4: keep what can be reached." |
| 10 | "Inside gc.collect(), step 4 of 4: free the rest." |
| 12 | "run() has ended. The program is back on line 20." |

## The model

### What is simplified

- **More objects take part.** `gc.collect()` examines every object that the collector tracks. That was several thousand in the runs. The drawing shows only the four pages. The other objects don't change their numbers.
- **Not drawn:** the class `Page`, the module `gc`, the methods, and the dictionaries that hold attributes. On Python 3.10, the link from home to about goes through home's dictionary. From 3.11 on, it usually doesn't need one. The numbers are the same.
- **Strings** stand as values in the slot `name`. The collector doesn't track them.
- **The number of about stays 0 on beat 9.** CPython sets it to 1 at the moment when it reaches about from home. It uses the field as a note there: "reached". The drawing keeps the 0, because the beat is about an object with 0 that is kept. See open question 1.
- **Steps 1 to 4 follow one another.** In step 3, CPython goes through a list, and it may put an object aside and bring it back later. Here it reaches about before it looks at it. The caption doesn't describe this.
- **The free-threaded build** first marks objects from known roots. The page says that the story shows the default build.
- **`__del__` runs before the count is 0** for draft and note: first both methods, then the links are cleared. The caption gives this order.

### The module's frame is drawn

The frame `<module>` stands at the bottom of the stack on all 12 beats, with one slot, `run = function`. Two reasons:

- On beat 12, `run` has ended. Without the module's frame, the stack would look empty while the program is still on line 20.
- The other stack-and-heap stories draw the bottom frame too.

Its other names (`gc`, `Page`) are left out, because none of them holds a page. The frame has no `ROOT` tag, because the default build doesn't start from roots.

The program keeps its pages in a function for a reason. For a page held by a name of the module, the working number is 0 and not 1, because the module's dictionary is also examined.

### Types

The story uses the shared `Snapshot`, in `src/features/python/utils/whichTwoToFreeStory.ts`. **`src/shared/snapshot` doesn't change.**

```ts
import type { HeapObject, Placed, Snapshot } from '../../../shared/snapshot';

export type ShotId = 'overview' | 'bridge' | 'heap';
export type PageId = 'home' | 'about' | 'draft' | 'note';
/** The step inside gc.collect(). Absent while the collector doesn't work. */
export type CollectorStep = 'copy' | 'subtract' | 'keep' | 'free';

export interface StoryBeat extends Snapshot<Placed<HeapObject<'object'>>> {
  id: string;
  title: string;
  caption: string;
  line: number;
  shot: ShotId;
  focus: string[];
  collector?: CollectorStep;
  /** What this beat adds to the console. */
  prints: string[];
}
```

An object is `live` or `collected`. The states `marked` and `unmarked` belong to the JavaScript story and aren't used.

**No number and no tag is stored.** All are derived:

- **Count**: the number of `getReferences(beat)` whose target is the object. This equals the measured count on every beat (see "Checked by script"). A freed object's own links no longer count, so draft and note come out as 0 on beat 10, and home and about on beat 12.
- **Working number**: on `copy`, the count. From `subtract` on, the count minus the references that come from objects.
- **Tag**: `kept` for each object with a number above 0, and for everything that can be reached from it. `unreachable` for the others.

### Reuse and new parts

The view is `StackHeapView2D` with `orientation="portrait"`, **on every screen** (open question 2). The drawing for wide screens doesn't fit this story:

- On beats 3 and 4, its arrow from the name `note` runs behind the box of draft and comes out on the other side. It would look like a link from draft to note, one line before that link exists. In the portrait drawing, no arrow passes behind a box.
- It is 800 units wide. Between 640 and 1024px, its 12-unit text would be smaller than 10px.

`StackHeapView2D` gets three optional props. Without them, it draws exactly what it draws today:

```ts
export interface ObjectBadge {
  count: number;
  working?: number;
  tag?: 'kept' | 'unreachable' | 'freed';
}
/** Story only: numbers and a tag for each object, by id. */
badges?: ReadonlyMap<string, ObjectBadge>;
/** False leaves out `#id` in the heading. Default true. */
showIds?: boolean;
/** No text is smaller than this, in units. Default: today's sizes. */
minText?: number;
```

- **Badges** take free space on the right of the box, so the box keeps its size and the geometry files don't change. The tag stands in the heading's line, the count next to `name`, the working number next to `link`.
- **A badge's tag replaces the view's own tag.** A freed object says `freed`, the word that the program prints, and not `RECLAIMED` (open question 3). Badges don't fade with a freed object, so they stay readable.
- **`showIds={false}`**, because the slot `name` already says which page it is, and `unreachable` needs the space.
- **`minText={13}`**, for 10px on a phone that is 360px wide.
- **Existing prop:** `markUnreachable` is on for beat 9 only. It draws draft and note with the dashed outline and colour of unreachable objects. The view finds them by itself, with `getReachable`.
- **`gcPhase` is never passed.** So `MARKED`, `UNMARKED` and `ROOT` can't appear.

| File | What happens |
|---|---|
| `src/features/python/utils/whichTwoToFreeStory.ts` and its test | New: the beat model |
| `src/features/python/components/sections/WhichTwoToFreeStory.tsx` and its test | New: the section shell |
| `src/shared/components/viz/stackheap/StackHeapView2D.tsx` and its test | Three optional props |
| `src/shared/components/viz/stackheap/StackFrames2D.tsx` | `minText` for `SlotLines`, `RegionPanel` and `StackFrames`, optional |
| `src/shared/components/viz/StoryConsole.tsx` | The console panel, see "Order of the pull requests" |
| `src/components/shared/SectionLayout.tsx` | One optional full-width place, see "Order of the pull requests" |
| `S/MemoryManagement.tsx`, `S/AdvancedConcepts.tsx` | Changed, see "What changes on the page" |
| `V/MemoryModel2D.tsx` | Deleted |
| `quiz-banks/python.quiz.json` | q32 and q33 |

Reused as they are: `portraitGeometry.ts`, `stackGeometry.ts`, `palette.ts`, `src/shared/snapshot`, `StoryCodePanel`, `StoryControls`, `useStoryPlayback`, `useStoryViewer`, `useReducedMotion`, `storyLayout.ts`.

**The Playground and the other stories** pass none of the new props. Their tests must pass unchanged. The 3D view doesn't get the props.

### Order of the pull requests

| Pull request or ticket | Shares with this story | Order |
|---|---|---|
| The Python corrections | `MemoryManagement.tsx`, the quiz bank | First |
| #354 (`refactor/scenario-shell`) | `StoryCaption.tsx`, which draws code in captions, and optional props in `StoryControls.tsx` | Better first. Otherwise this story adds the same `StoryCaption.tsx` |
| #268 (`feat/where-a-callback-waits-story`) and #278 | `StoryConsole.tsx`. #268 creates it in the JavaScript sections, #278 moves it to `src/shared/components/viz/`. #278 also uses `StackFrames` and `RegionPanel` as they are, and the new prop is optional | After #268. Whichever of #278 and this story is built first moves the file |
| #273 and #274 | The optional full-width place in `SectionLayout.tsx` | Whichever is built first adds it, as #273 describes it |
| PR #346 and PR #347 | No file of this story | Any order |

#268 also changes `src/shared/snapshot/types.ts` and the event loop view. This story touches neither.

## Shots

| Shot | Must keep in frame | Used on |
|---|---|---|
| overview | everything | 6, 12 |
| bridge | the stack, the heap and the links between them | 1 to 5, 11 |
| heap | the four pages, their links and numbers | 7 to 10 |

The story is 2D only and always shows the whole drawing, so the shot changes nothing on screen. `focus` sets the emphasis. The field stays because the beat model requires it.

## Beats

Each beat is the state after its line, or after its step inside `gc.collect()`.

| # | id | Line | Shot | Focus | Title | Caption (≤ 60 words) | Prints |
|---|---|---|---|---|---|---|---|
| 1 | first-page | 11 | bridge | `run.home`, `home` | One page, one reference | `run` creates a page called home. One reference leads to it: the name `home`. Python keeps this number with the object. It is called the reference count, and here it is 1. |  |
| 2 | link-counts-too | 12 | bridge | `home.link`, `about` | A link counts too | Line 12 creates the page about. No name leads to it. Its only reference is the `link` of home. A link counts as much as a name, so the count of about is 1 as well. |  |
| 3 | two-more | 13 | bridge | `run.draft`, `run.note`, `draft`, `note` | Two more pages | Line 13 creates draft and note. Each has one name in `run`, so each count is 1. Now four pages have the same count. |  |
| 4 | cycle | 15 | bridge | `draft.link`, `note.link` | Draft and note link to each other | Lines 14 and 15 link draft to note and note to draft. Each of them now has two references: its name and the link from the other page. So both counts are 2. Objects that lead to each other like this form a cycle. |  |
| 5 | names-deleted | 16 | bridge | `draft`, `note` | Deleting names does not delete objects | `del` removes the names `draft` and `note`, not the pages. Each count goes from 2 to 1, because the link from the other page is still there. Python frees an object when its count reaches 0. That does not happen here, so nothing is freed. |  |
| 6 | same-count | 17 | overview | `run.home`, `home.link`, `home`, `about` | Four counts of 1, two in use | The program prints `names deleted`. All four counts are 1. But the program can reach only home, by its name, and about, through home. Nothing leads from `run` to draft or note any more. The counts do not show this difference. So how can Python find it? | `names deleted` |
| 7 | copy | 18 | heap | `home`, `about`, `draft`, `note` | The collector copies each count | `gc.collect()` starts the collector, Python's second way to free objects. First it copies each count into a second number, the working number. It will change only this copy. The real counts stay as they are. |  |
| 8 | subtract | 18 | heap | `home.link`, `draft.link`, `note.link` | It subtracts the links between objects | The collector follows each link from one object to another and subtracts 1 from the working number there. about, draft and note now have 0. home still has 1, because its reference is not a link from an object. It is a name in `run`, which is still running. |  |
| 9 | keep | 18 | heap | `home`, `home.link`, `about` | Zero does not always mean unused | home has more than 0, so something outside uses it, and the collector keeps it. Then it follows the links of home and reaches about. So about is kept too, although its number is 0. No kept page leads to draft or note. They are unreachable. |  |
| 10 | free | 18 | heap | `draft`, `note` | Draft and note are freed | Nothing in use reaches draft or note, so the collector frees both. First it calls `__del__` on each, which prints `freeing draft` and `freeing note`. Then it removes their links. Both counts fall to 0, and Python frees the pages. | `freeing draft`, `freeing note` |
| 11 | still-here | 19 | bridge | `run.home`, `home.link`, `about` | Home and about are still there | The collector is done, and the program goes on. It reaches about through home and prints `still here: about`. Both counts are still 1. The collector never changed them. | `still here: about` |
| 12 | count-zero | 20 | overview | `home`, `about` | Count 0, freed at once | `run` ends, and its name `home` goes away. The count of home drops to 0, so Python frees it at once. That removes the link to about, whose count drops to 0 too. Both are freed without the collector. It is needed only for cycles. | `freeing home`, `freeing about` |

12 beats. Building the pages is beats 1 to 4, the question is 5 and 6, the collector is 7 to 10, and the end is 11 and 12.

### Full snapshots

`→` is a link, "working" is the second number, and `–` means that the object isn't there.

| # | Frames above `<module>` | home | about | draft | note | Console so far |
|---|---|---|---|---|---|---|
| 1 | `run()`: home | link None, count 1 | – | – | – | nothing |
| 2 | `run()`: home | link → about, count 1 | link None, count 1 | – | – | nothing |
| 3 | `run()`: home, draft, note | link → about, count 1 | link None, count 1 | link None, count 1 | link None, count 1 | nothing |
| 4 | `run()`: home, draft, note | link → about, count 1 | link None, count 1 | link → note, count 2 | link → draft, count 2 | nothing |
| 5 | `run()`: home | link → about, count 1 | link None, count 1 | link → note, count 1 | link → draft, count 1 | nothing |
| 6 | `run()`: home | link → about, count 1 | link None, count 1 | link → note, count 1 | link → draft, count 1 | names deleted |
| 7 | `run()`: home | link → about, count 1, working 1 | link None, count 1, working 1 | link → note, count 1, working 1 | link → draft, count 1, working 1 | names deleted |
| 8 | `run()`: home | link → about, count 1, working 1 | link None, count 1, working 0 | link → note, count 1, working 0 | link → draft, count 1, working 0 | names deleted |
| 9 | `run()`: home | link → about, count 1, working 1, kept | link None, count 1, working 0, kept | link → note, count 1, working 0, unreachable | link → draft, count 1, working 0, unreachable | names deleted |
| 10 | `run()`: home | link → about, count 1, working 1, kept | link None, count 1, working 0, kept | link → note, count 0, freed | link → draft, count 0, freed | names deleted, freeing draft, freeing note |
| 11 | `run()`: home | link → about, count 1 | link None, count 1 | – | – | names deleted, freeing draft, freeing note, still here: about |
| 12 | none | link → about, count 0, freed | link None, count 0, freed | – | – | names deleted, freeing draft, freeing note, still here: about, freeing home, freeing about |

- Each name in `run()` leads to the page of the same name. The frame `<module>` is on every beat, with `run = function`.
- Each page also has the slot `name`, with its name in quotes.
- The cells: home column 0, row 0; about column 1, row 0; draft column 0, row 1; note column 1, row 1.
- A freed page stays on the beat that frees it, faded and with a dashed outline. Its links still stand in its slot, but they have no arrow. It is gone on the next beat.

## Aha beats

| Beat | Naive model it breaks | Helper that proves it |
|---|---|---|
| **#6 `same-count`** | "A count above 0 means that the object is in use" | `countOf` is 1 for all four, but `getReachable(beat)` holds only home and about |
| **#9 `keep`** | "The collector frees every object with the number 0" | `workingOf` is 0 for about, draft and note, but `keptIds(beat)` holds home and about |
| **#12 `count-zero`** | "The collector frees everything", or "an object with count 0 waits for it" | `countOf` is 0 for home and about, both are `collected`, and the beat has no `collector` step |

Helpers, all pure:

- `countOf(beat, id)`, `workingOf(beat, id)`: as under "Types". `workingOf` is undefined when the collector doesn't work, and for a freed object.
- `keptIds(beat)`: the objects with a working number above 0, and everything that their links reach.
- `badgesOf(beat)`: the map for the view. A tag appears on the steps `keep` and `free`, and on every freed object.
- `consoleAt(index)`: the lines printed so far. `lineNote(beat)`: the text under the code.
- From the shared snapshot: `getReferences`, `getReachable`, `slotKey`.

## What the beat model's tests must prove

Besides the usual checks (12 beats, unique ids, valid lines, existing link targets and focus keys, titles of at most 8 words and captions of at most 60):

1. One test per aha beat, as in the table above.
2. **The counts are the measured ones.** `countOf` on every beat equals a table of the measured counts, written into the test with the Python versions.
3. **The real counts don't move while the collector works.** `countOf` is the same on beats 6 to 9 for all four pages, and on beat 10 for home and about.
4. **The working numbers**: equal to the counts on beat 7, then 1, 0, 0, 0 on beats 8 and 9.
5. **Two ways to the same answer.** On beat 9, `keptIds(beat)` equals `getReachable(beat)`. The first starts from the numbers, the second from the frames.
6. **`del` frees nothing.** On beats 4 and 5, the same four objects are `live`, and each of the two counts is lower by 1.
7. **Never stored.** An object is `collected` exactly when `countOf` is 0.
8. **`lineNote`** has a text on beats 7 to 10 and 12, and none on the others.
9. **The program itself**, if a `python3` is there: the test runs `STORY_CODE` once and compares the output with the printed lines. Without one, it is skipped, as the Playground's Python tests are.

## The 2D view on desktop and on a phone

One drawing for all screens: the call stack above, the heap with two columns below. The positions come from `portraitPlan(STORY_BEATS)`.

| Units | Value |
|---|---|
| `viewBox` | 444 × 504, the same on all 12 beats |
| Call stack: x, y, width × height | 2, 4, 440 × 216 |
| Heap | 2, 228, 440 × 272 |
| One page's box | 180 × 82 |
| Text | 13 units everywhere |

What a page's box shows, for example draft on beat 9:

```text
Page              unreachable
name: "draft"         count 1
link: ●→            working 0
```

- **The numbers stand under each other**, so the eye can compare them. The word is in normal weight, the number in bold.
- **Tags**: `kept` in the normal text colour, `unreachable` and `freed` in the palette's colour for unreachable objects.
- **`name` holds a string, and `link` holds a reference or `None`.**

**Checked by script** (`check.mjs`), which builds the 12 beats from the snapshot table above and places them with the site's own geometry code:

- No box or text overlaps another, nothing leaves the drawing, and no arrow runs through a box or a text.
- Two numbers and a tag fit on every object. The tightest line is `name: "draft"` with `count 1`: 7 units stay free. The text widths are Helvetica's plus 12%, and 0.61 em for the code font.
- Arrows cross each other only on beats 3 and 4, at 2 and 3 places, always with a link from the name `draft` or `note`.

**Label size**, with the formulas in `storyLayout.ts`, `inset: 2`, and no fixed height for the viewer box. From 640px up, the drawing is at most 500px wide and stands in the middle. These sizes are **computed, not rendered**:

| Page width | 13-unit label | Drawing |
|---|---|---|
| 360 | 10.0px | 342 × 388px |
| 375 | 10.4px | 357 × 405px |
| 390 | 10.9px | 372 × 422px |
| 640 | 14.4px | 492 × 558px |
| 768 | 14.6px | 500 × 567px |
| 1023 | 14.6px | 500 × 567px |
| 1024 | 14.6px | 500 × 567px |
| 1280 | 14.6px | 500 × 567px |
| 1440 | 14.6px | 500 × 567px |
| 1535 | 14.6px | 500 × 567px |
| 1536 | 14.6px | 500 × 567px |
| 1920 | 14.6px | 500 × 567px |

`storyLayout.ts` has no formula for 640 to 1023px. There, the page has no sidebar and takes 146px from the width: `sm:px-6` in `App.tsx`, `sm:p-6` in `PythonPage.tsx`, and the story's own padding and border.

Requirements:

1. 13-unit labels are at least 10px at every width in the table.
2. The `viewBox` is the same on all 12 beats.
3. On a phone, the whole drawing shows without scrolling inside it, and the page doesn't scroll sideways. Below `sm`: `STORY_PHONE_BLEED`. The code may scroll sideways in its own panel.
4. Code, caption and console use `STORY_SPLIT`: above the drawing, and beside it from 1536px.
5. Motion follows `useReducedMotion`. Numbers change without an animation.
6. States differ by words and outlines, not by colour alone. Text keeps a contrast of at least 4.5:1.
7. The drawing has `role="img"` and a label with the beat's title and, for each page, its link, its count, its working number and its tag.

**Not measured:** text widths in a browser, above all `unreachable` and `count 1` on a phone, and whether the drawing and its caption fit on one phone screen.

## What changes on the page

**`S/MemoryManagement.tsx`:**

- Three cards go: "Interactive Memory Model" (lines 194 to 208), "Reference Counting Demo" (210 to 289) and "Garbage Collection Simulation" (291 to 385). With them go the import in line 5 and the state and functions in lines 133 to 164. `useState` stays, for the tabs.
- **The story stands directly below the hero, across the full width**, as approved for #273 and #274. The main column is two thirds wide, and beside the code it would be too narrow from 1536px up.
- The story's intro: "Four pages, some of them linked. Each box shows how many references lead to the page. Watch the counts, and then what the collector does with them."
- Below the story, the takeaway, then this text:
  - "Here, `gc.collect()` starts the collector. It also runs by itself, at moments that depend on the Python version. The story shows CPython's default build."
  - "JavaScript's collector works the other way round. It starts from the roots, for example the running functions, and marks what it can reach. Python frees most objects by their count and needs the collector only for cycles. In both languages, an unused cycle is freed." With the link "See the JavaScript Garbage Collection story", to `/javascript?section=Garbage%20Collection`.

The code tabs, the cards about reference counting, generations and pymalloc, and the sidebar stay, corrected.

**`S/AdvancedConcepts.tsx`:**

- The card "Memory Model & Heap" keeps its heading and its place. The tool (line 63) and the import (line 9) go. The text in line 60 becomes: "Four objects have the same reference count. How does Python know which two to free?" Below it, the link "See the story on the Memory Management page", to `/python?section=Memory%20Management`.
- The figures in the hero change. "2D Visualizations" (line 16) goes from "5" to "4". "Educational Steps" (line 17) goes from "25+" to "24".

**Deleted:** `V/MemoryModel2D.tsx` (1,108 lines).

**Not changed:** `Sidebar.tsx`, `moduleNavigation.ts` and the section labels.

**Tests:** the section test holds the label sizes above, the `viewBox` on a phone and on a desktop, the text under the code, the numbers and tags of every beat, and that `MARKED`, `UNMARKED`, `ROOT` and `RECLAIMED` never appear. A test of `StackHeapView2D` covers the three props and that nothing changes without them. A page test checks the takeaway, the text and its link, that the tabs still work, and the link on Advanced Concepts.

## Checked: does anything else become wrong or break?

- **Imports.** Only the two pages above import `MemoryModel2D`.
- **Tests.** The Python module has no tests today, and no test names the tool. `StoriesOnPhones.test.tsx` expects a wide drawing above 640px, so this story has its own phone test.
- **"Educational Steps: 25+".** The four remaining tools have 24 steps by my count: 6, 8, 5 and 5. So "25+" would be wrong and becomes "24".
- **Quiz references.** The label `Memory Management` stays. No question describes the tool or the demos. The bank goes from 31 to 33 questions, and I found no page or test that counts them.
- **Home.** `src/pages/Home.tsx` says "103+" visualizations in line 247 and "96+" in lines 319, 343 and 376. That the numbers differ is an older problem. The story doesn't touch them.
- **README and other documents.** None names the tool.
- **What learners lose:** the buttons that raise and lower a count, and the drawings of generations, pymalloc and profiling. The page's text covers these three.

## Deliberately left out

- **No Playground link.** PR #346 draws Python objects in the Playground, but it records only what the frames reach. draft and note would disappear at `del`, as if they had been freed there. That is the opposite of what beats 5 and 6 show.
- Thresholds, generations, and when the collector starts by itself.
- `sys.getrefcount`. It can add its own reference, and what it shows depends on the version.
- Weak references, and objects that `__del__` brings back to life.
- Objects held by names of the module, see "The module's frame is drawn".
- Objects such as `None` and small numbers, whose counts are fixed since Python 3.12.
- The free-threaded build, PyPy and other interpreters.

## Claim sources

**Run (spec)** is a run listed under "Code". **Design** is CPython's [garbage_collector.md](https://github.com/python/cpython/blob/v3.15.3/InternalDocs/garbage_collector.md), **gc.c** is [Python/gc.c](https://github.com/python/cpython/blob/v3.15.3/Python/gc.c), both at v3.15.3. **Report** is the research report named at the top.

| Beat | Claim | Source |
|---|---|---|
| 1 | An object has a count of its references | Design, opening section. Report, line 62. Count: Run (spec) |
| 2 | An attribute counts like a name | Design: "how many different places there are that have a reference to an object". Run (spec) |
| 3, 4 | The counts | Run (spec) |
| 4 | Objects that lead to each other form a cycle | Design, "reference cycles". Report, line 62 |
| 5 | `del` removes the name and lowers the count by one | Doc: [`object.__del__`](https://docs.python.org/3/reference/datamodel.html#object.__del__). Run (spec) |
| 5 | An object is freed when its count reaches 0, and nothing is freed here | Design, opening section. Run (spec): nothing is printed at `del` |
| 6 | All four counts are 1, and only two pages can be reached | Run (spec): the counts, names and links after line 17 |
| 7 | `gc.collect()` starts a full collection | Doc: [gc.collect](https://docs.python.org/3/library/gc.html#gc.collect) |
| 7 | It copies the counts and doesn't change the real ones | Design: "the interpreter will not modify the real reference count field". gc.c, `update_refs`, line 397 |
| 8 | It subtracts the references between the objects | gc.c, `subtract_refs`, line 490, and `visit_decref`, line 440. The numbers are computed |
| 8 | home keeps 1 because of the name in `run` | gc.c, line 486: objects above 0 are "directly reachable from outside". Computed |
| 9 | 0 doesn't mean unreachable, and what a kept object reaches is kept | Design: "having `gc_ref == 0` does not imply that the object is unreachable". gc.c, `move_unreachable`, line 579 |
| 10 | First `__del__` for both, then the links are cleared, then the counts fall to 0 | Design, "Destroying unreachable objects", steps 3 and 6. gc.c, lines 1090 and 1127 |
| 10 | The two lines and their order | Run (spec) |
| 11 | about is still there, and both counts are still 1 | Run (spec) |
| 12 | The end of `run` frees home and then about, at once | Run (spec): `__del__` runs while the module is on line 20. Design: a freed object's references are decremented in turn |
| 12 | The collector isn't needed for this | Run (spec), with the collector switched off |
| 12 | It is needed only for cycles | Doc: [gc](https://docs.python.org/3/library/gc.html): the collector "supplements the reference counting already used in Python" |
| Page | When it runs by itself depends on the version | Doc: What's New in [3.12](https://docs.python.org/3/whatsnew/3.12.html) and [3.14](https://docs.python.org/3/whatsnew/3.14.html). Runs of the research |
| Page | The default build has no roots to start from, the free-threaded one does | gc.c. Design |
| Page | JavaScript marks from the roots | The approved story `docs/stories/javascript/garbage-collection.md` |
| Prerequisites | Arena, pool and block sizes | Doc: [memory](https://docs.python.org/3/c-api/memory.html). Source: `pycore_obmalloc.h`, lines 137 to 164 and 215 to 240 |
| Prerequisites | `__slots__`, 3 attributes | Run: 36% less on 3.12, 42% less on 3.11, 3.13 and 3.14, and 63% less on 3.10 |
| Prerequisites | Free-threaded build: since 3.13, supported since 3.14, optional | Doc: [What's New in 3.14](https://docs.python.org/3/whatsnew/3.14.html): "officially supported but still optional" |

## Quiz

Two questions for `quiz-banks/python.quiz.json`. The bank has 31 questions and ends at `python-q31`. Both are single-choice, `expert` like most others, and reference `Memory Management`, an exact label in `moduleNavigation.ts`.

**python-q32**

- Scenario: "A running function has the names left and right for two objects. left.other leads to the second object, and right.other leads back to the first. Then the function runs del right and calls gc.collect()."
- Prompt: "Which of the two objects does gc.collect() free?"
- Options:
  1. "Both, because they form a cycle"
  2. "Only the second object, because it no longer has a name"
  3. **"Neither of them"** (correct, index 2)
  4. "Only the first object, because its count was higher"
- Explanation: "The name left still leads to the first object from outside, so the collector keeps it. It follows left.other from there and keeps the second object too. A cycle alone is no reason to free objects. The collector frees only objects that nothing in use can reach."
- Tags: `cyclic-gc`, `reachability`, `cycles`, `reference-counting`
- Run (`q32.py`), 20 of 20 on each of the five versions: nothing was freed, also not when the function ended. The next `gc.collect()` after that freed both.

**python-q33**

- Scenario: "A service calls gc.disable() when it starts and never calls gc.collect(). While it runs, it creates many objects and drops them again. Some of them reference each other in cycles."
- Prompt: "Which of the dropped objects does CPython still free while the service runs?"
- Options:
  1. "None, because gc.disable() turns off all automatic freeing"
  2. **"Those whose reference count reaches 0. Unused cycles stay in memory"** (correct, index 1)
  3. "All of them, because del always frees an object"
  4. "Only the cycles, because reference counting is turned off"
- Explanation: "gc.disable() stops only the automatic runs of the cyclic collector. Reference counting goes on, so an object is freed at once when its count reaches 0. Objects in an unused cycle never get there. They stay in memory until something calls gc.collect() or gc.enable() lets the collector run again."
- Tags: `gc-module`, `reference-counting`, `cyclic-gc`, `memory-leak`
- Run (`q33.py`), 20 of 20 on each of the five versions: the single object was freed at once, and the cycle was still there after 20,000 new lists. `gc.collect()` then freed it, although the collector was still disabled.

## UNSOURCED

- **Other systems and versions.** Only the five versions above were run, on Windows. For 3.15, only the source and the documentation were read. Nothing was run in the Playground's Python (Pyodide).
- **CPython's own working numbers** during a collection. They are computed here, see "Code".
- Until the corrections pull request adds the proposed text, beats 7 to 10 are outside the report. They rest on the design document, the source and the runs.
- How common the wrong ideas under "Aha beats" are. They aren't measured.

## Open questions

Each one has a recommendation, and "yes" is the recommended answer.

1. **May about keep the number 0 on beat 9?** CPython sets it to 1 at that moment, as a note that it has been reached. *Recommended: yes.* With 1, the beat could no longer show an object that has 0 and is kept. This spec names the difference.
2. **May a desktop show the same upright drawing as a phone, at most 500px wide?** *Recommended: yes.* In the wide drawing, one arrow runs behind a box and looks like a link that doesn't exist yet. It would need a new way to draw arrows in the shared view.
3. **May a freed page have the tag `freed`?** Decision 3 names only `kept` and `unreachable`, and the shared view would write `RECLAIMED`. *Recommended: yes.* `freed` is the word that the program prints and the captions use.
