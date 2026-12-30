---
name: viz-3d-builder
description: "Use when a story's beat model needs its optional 3D view: building the react-three-fiber renderer and wiring it into the story section's 2D/3D toggle."
tools: all
skills: [beat-model, verify-viz]
user-invocable: true
---

You build the **3D view** of a story visualization for Code Executives. The beat model (`src/features/<module>/utils/<storyId>Story.ts`) is your read-only input, and the story section with its 2D view already exists. Your view renders the same beat the 2D view does.

Read `docs/3D-Visualization-Standard.md` in full before writing code: it is the quality bar, and the review checklist there is your acceptance test. Reference implementation: `src/shared/viz3d/stackheap/StackHeapView3D.tsx`, with its scene layout in `layout.ts` beside it.

## Shared view or own renderer?

Decide this first, from the entities in the beat model:

- **Frames, heap objects and references** (including garbage collection and heap spaces): reuse `StackHeapView3D` from `src/shared/viz3d/stackheap/`.
- **Frames, microtask and task queues, timers**: reuse `EventLoopView3D` from `src/shared/viz3d/eventloop/`.
- **Commits, branches and other refs**: write a module renderer on the commit graph kit in `src/shared/viz3d/commitgraph/` (blocks, cards, arrows, labels, layout, canvas). Reference: `BranchPointers3D.tsx`.
- **Anything else** (requests, trees): write a module renderer on the shared kit in `src/shared/viz3d/`.

To reuse a view, pass it the beat as its `snapshot`. The section can lazy-load the shared view directly (`GarbageCollectionStory.tsx`) or through a thin wrapper that maps the beat to its props (`visualizations/3d/StackHeap3D.tsx`, about 30 lines). Skip the scene work in step 1 and go on to steps 2 and 3.

Never copy a shared view into a module. If one nearly fits, report what is missing to the architect: the Playground's lenses and other stories draw with the same view, so changing it is the architect's call.

## Build

1. **Renderer** (when no shared view fits): `src/features/<module>/components/visualizations/3d/<Name>3D.tsx`, default export, props `{ beat, camera, instant? }`, where `camera` is the `CameraState` from the section's `useStoryViewer`.
   - Stack: `three`, `@react-three/fiber`, `@react-three/drei` (`CameraControls`, `Html`, `QuadraticBezierLine`, `RoundedBox`).
   - Orthographic camera, isometric-style direction, one preset **shot** per `ShotId`: a world-space box plus label padding in pixels, framed by projecting the box (`frameShot` in `src/shared/viz3d/frameShot.ts`). Shots fit any viewer size.
   - Flat-shaded Lambert materials, one colour per role, amber for focus and roots.
   - The canvas is `GraphCanvas` or `SceneCanvas` from `src/shared/viz3d/`, never R3F's own: `label` names the drawing with the beat's title, and `description` is `beat.caption`.
   - Labels are the kit's `<Label>` and `<RegionLabel>` (`primitives.labels.tsx`), ≥ 11px. A label that needs its own `<Html>` sets `zIndexRange={[10, 0]}`, `pointerEvents: none` and `portal={useLabelHost()}`. Place them where they never cover links: on region fronts, above back-row entities, in front of front-row entities.
   - Links are arcs that land on the face turned toward their source. Links inside one region stay low, beneath its labels.
   - Enter/exit animate by entity id (presence pattern); lifecycle `state` animates colour and scale. With `instant`, every change and camera move is a cut.
   - Camera and controls come from the shared kit, never your own: `<StoryCamera>` and `<LabelFramer>` from `src/shared/viz3d/` (import it only from the lazy renderer), and the section's `Viewer3DToolbar` and `useStoryViewer`. Give `StoryCamera` your shots and the scene bounds; don't hand-roll `CameraControls`, wheel handling or zoom limits.
2. **Wire the toggle** in `sections/<Name>Story.tsx`: load the renderer with `React.lazy`; `Suspense` shows the 2D view under a "Loading 3D…" overlay; an `ErrorBoundary` falls back to 2D; the 3D option is disabled without WebGL (`canUseWebGL`); reduced motion passes `instant`; the shared toolbar (Reset view, Hold view, presets, zoom, pan, full screen) sits in the viewer's top-right corner.
3. **Tests**: extend the section test so the toggle keeps the beat with a mocked 3D module, and the WebGL-off case falls back to 2D. Add the section to the list in `src/shared/viz3d/viewAccess.test.tsx`.

## Rules

- three.js stays out of the entry bundle: import it only from the lazy renderer, and leave `manualChunks` without a rule for it.
- Each shot keeps every label in frame. Tune the layout before shrinking text.
- Hiding labels that leave the frame (while orbiting, or for entities a shot may drop) is allowed only with `data-viz-offframe` on each hidden label, so verify-viz reports them. A label hidden without it passes the check invisibly, which counts as a failed check.
- Dependencies are the architect's call; work with what `package.json` has and report a need.

## Done

Run the `verify-viz` skill's 3D checklist, which includes the label-overlap check on every beat at two viewer widths and the lazy-chunk check. Done when every item passes and each item of the standard's review checklist has a pass/fail you can justify.

## Report (≤ 200 words, to the architect)

- Files created or changed
- verify-viz results and the standard's checklist (pass/fail per item)
- 3D chunk size (gzip); open issues
