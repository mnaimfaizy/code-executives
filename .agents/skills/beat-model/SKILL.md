---
name: beat-model
description: "The beat-model contract behind every Code Executives story and scenario visualization: spec formats, beat snapshot schema, shot vocabulary, and tests. Use when writing a story spec, encoding a beat model, or rendering one in 2D or 3D."
---

A **beat model** is the single source of a story visualization: pure data, one **snapshot** per beat. The 2D view and the 3D view are two renderers of the same beat; switching views mid-story keeps the beat. Reference implementation: `src/features/javascript/utils/stackHeapStory.ts` and its test.

## The contract

A story module `src/features/<module>/utils/<storyId>Story.ts` exports:

- `STORY_CODE: string`: the snippet the beats walk through.
- `STORY_BEATS: StoryBeat[]`: 8–12 beats, in order.
- Pure helpers the views and tests share (e.g. `getReferences(beat)`, `getReachable(beat)`, `isFocused(beat, key)`). Derived facts come from helpers, never from hand-written duplicate fields.

Every `StoryBeat` carries these base fields, plus the story's own entity arrays (frames, objects, requests, commits…):

| Field | Meaning |
|---|---|
| `id` | kebab-case, unique, stable (tests and views key on it) |
| `title` | ≤ 8 words, the beat's headline |
| `caption` | ≤ 60 words, present tense: what changed and why it matters |
| `line` | 1-based line in `STORY_CODE` |
| `shot` | a `ShotId` from the story's shot vocabulary |
| `focus` | keys to spotlight: entity ids and `owner.slot` keys |
| `phase?` | optional story-specific stage (e.g. GC `mark` / `sweep`) |
| `playgroundStep?` | when the story links to a Playground example: the step of its trace, counted from 1, that shows this beat's moment ([Links to a step](../../../docs/Playground-Developer-Guide.md#links-to-a-step)) |

Stack-and-heap stories take `Slot`, `StackFrame`, `HeapObject`, `Snapshot` and the reference helpers (`slotKey`, `getReferences`, `getReachable`) from `src/shared/snapshot`, because a Playground trace step holds the same snapshot ([ADR 0004](../../../docs/adr/0004-playground-traces-share-the-snapshot.md)). The story narrows them: `Placed<HeapObject<…>>` makes the authored `cell` required. Other domains (e.g. Git commits and refs) keep their own typed snapshots.

Rules that make the model render cleanly:

- **Full snapshot per beat.** Every beat lists every entity present at that moment; stepping backwards is just rendering an earlier beat.
- **Stable identity.** An entity keeps its `id` across beats; views animate enter/exit by id.
- **Stable placement.** Each entity carries a layout cell (e.g. `cell: { col, row }`) that both views use, so an entity never jumps between beats. Keep it on a small grid (≤ 4×3 per region); larger grids crowd labels in both views. An entity never changes cell. When a collector moves an object, draw the move as a copy: a new entity in the new cell, with `copyOf` naming the original, while the original stays in its cell with state `copied` until its space is freed. Tests check that a `copied` object has exactly one copy, and that the copy's slots equal the original's on the copying beat.
- **State as data.** Lifecycle changes are an explicit `state` field (`live`, `marked`, `collected`…), never implied by absence, so both views can animate them.

## Shot vocabulary

`ShotId` is a small string union defined per story: `overview` (everything), one shot per region (e.g. `stack`, `heap`), and `bridge` shots framing two regions plus the links between them. The spec states what each shot must keep in frame; the 3D builder turns that into a camera box. 3–5 shots per story.

## Tests (`<storyId>Story.test.ts`)

- Exactly the spec's beat count; unique ids.
- Per beat: `line` within the code; every reference target exists; every `focus` key exists; no two entities share a cell.
- One test per aha beat that proves its claim from the data through the helpers (e.g. "Bob is reachable after `bob = null`" via `getReachable`).
- With `playgroundStep`: a trace of the example's code has, at each beat's step, that beat's line and frames.

## Scenarios

A **scenario** is a story that follows a whole workplace workflow, with a cast, a timeline and choice points ([ADR 0003](../../../docs/adr/0003-scenarios-with-choice-points.md), terms in `CONTEXT.md`). Everything above still applies to each beat; these rules replace the single `STORY_BEATS` list.

A scenario module `src/features/<module>/utils/<scenarioId>Scenario.ts` exports:

- `SCENARIO`: `{ id, title, summary, cast, concepts }`. `cast` is `{ id, name, role: 'developer' | 'teammate' | 'reviewer' | 'bot' | 'server' }[]`, and each member owns one region (their clone, the remote, the CI runner). `concepts` are section labels from `moduleNavigation.ts`.
- `SCENARIO_PATHS: ScenarioPath[]`: `{ id, from?: { beat, option }, beats: ScenarioBeat[] }`. The first path is `main` and has no `from`.
- `ScenarioBeat` = the base fields above, with `line` dropped, plus:
  - `actor`: a cast id; `time`: a display string (`'Tue 10:14'`), non-decreasing along every route.
  - `command?` and `output?`: what the actor ran and what it printed. Together they build the **transcript**. A beat with no command (a click in a web UI) has `action` instead, e.g. `Merged pull request #7 on GitHub`.
  - `choice?`: `{ question, options: { id, label, path }[] }`, only on the **last** beat of a path.
  - `outcome?`: one or two sentences, required on every ending (a last beat without `choice`).
- `routeFor(picks: string[]): ScenarioBeat[]`: the beats a learner sees for their picks, in order. Views and the section use it; a view still renders one beat.

Shape limits: at most 2 choice points; `main` has 5–10 beats, every other path 3–6; at most 24 beats in total. Paths never rejoin. Beat ids are unique across the whole scenario.

Tests (`<scenarioId>Scenario.test.ts`), in place of the story tests:

- The spec's paths and beat counts, the shape limits, and unique ids.
- Every option's `path` exists and its `from` points back at that choice; every path is reachable; every ending has an `outcome`.
- For **every route**: `time` never goes backwards; every `actor` is in the cast; every reference target and focus key exists; each entity keeps its id and cell along the route.
- One test per aha beat, proven through a helper (e.g. `origin/main` on your clone still names the old commit until the fetch beat).

## Templates

- Writing a story spec: [spec-template.md](spec-template.md)
- Writing a scenario spec: [scenario-spec-template.md](scenario-spec-template.md)
- Encoding a beat model: [model-template.md](model-template.md)
