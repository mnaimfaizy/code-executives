# 3D Visualization Standard

Status: **Accepted**. The owner signed off on the look and feel in September 2026, and the standard has shipped in several modules, among them JavaScript, Git, Backend and System Design (see [Shipped 3D views](#shipped-3d-views)). It records the decisions from the September 2026 design session. Read it before building any 3D view.

## Why this exists

A first round of 3D (raw Three.js, Sep 2025) was removed in April 2026 (PR #33). It failed on every axis:

- **Decorative:** metaphor scenes (a robot assembly line, a library, a kitchen) taught nothing the 2D version didn't.
- **Cheap-looking:** the rendering, lighting and camera work looked unpolished.
- **Slow or broken:** it lagged and broke on some devices.
- **Hard to use:** the camera got lost and the labels were unreadable.
- **Unfinished:** half-built scenes behind a feature flag.

This standard exists so that doesn't happen again.

## Principles

1. **3D must teach, not decorate.** Use 3D only where depth carries meaning: layers, regions, references crossing space. If the 2D view explains it just as well, don't build 3D.
2. **Literal, not metaphor.** Draw the concept itself: frames, objects, references. No kitchens, libraries or robots.
3. **3D is an option, and 2D is the default.** Both views render **one beat model**. Switching views keeps the learner on the same beat.
4. **A guided camera the learner can take over.** Every beat has a preset shot and the camera glides to it. The learner can orbit, pan and zoom; the next beat glides back to its shot unless **Hold view** is on, and **Reset view** returns to the preset. The plain scroll wheel never zooms the scene, so page scrolling keeps working. See [Viewer controls](#viewer-controls).
5. **The learner sets the pace.** Provide step back/forward, play/pause and speed, and keep the defaults slow. Each beat is a full snapshot, so stepping backwards costs nothing.
6. **Labels are always readable.** Labels are DOM elements (drei `<Html>`) that always face the camera, sit on or beside their object, and are never smaller than 11px. Use `zIndexRange={[10, 0]}` so they never cover site chrome.

## Quality bar (references)

| Aspect | Reference |
|---|---|
| Teaching pace, one idea per beat | [Bartosz Ciechanowski](https://ciechanow.ski/) |
| Guided camera per beat in a CS scene | [LLM Visualization (Bycroft)](https://bbycroft.net/llm) |
| Visual language: isometric, clean, readable | [Cloudcraft](https://www.cloudcraft.co/), [Isoflow](https://isoflow.io/) |
| Performance and graceful fallback | [How we built the GitHub globe](https://github.blog/engineering/engineering-principles/how-we-built-the-github-globe/) |
| Polish ceiling (look only, not the navigation) | [Bruno Simon](https://bruno-simon.com/), [R3F examples](https://r3f.docs.pmnd.rs/getting-started/examples) |
| 2D baseline the 3D view must beat | [Loupe](http://latentflip.com/loupe/), [CNN Explainer](https://poloclub.github.io/cnn-explainer/) |

**Style:** an orthographic, isometric-style camera. Flat-shaded Lambert materials in a limited palette where each color means one role (frame, object, array, reference, focus/root, unmarked). No PBR or realism, no bloom or neon, no textures.

## Architecture

```
utils/<story>.ts               beat model (pure data, unit-tested)
visualizations/2d/<Name>2D.tsx SVG renderer of one beat
visualizations/3d/<Name>3D.tsx R3F renderer of one beat (lazy chunk); a thin wrapper when a shared view fits
sections/<Story>.tsx           shell: code panel, caption, controls, 2D/3D toggle
```

- **Tech:** `three`, `@react-three/fiber` and `@react-three/drei` (`CameraControls`, `Html`, `QuadraticBezierLine`, `RoundedBox`).
- **Loading:** the 3D renderer is `React.lazy`-loaded. three.js must **never** be in the entry graph. Do not add a `manualChunks` rule for three, because that made `index.html` preload it. Check after a build that the `WebGLRenderer` code only appears in the lazy chunk.
- **Fallbacks:**
  - No WebGL: the 3D toggle is disabled.
  - `prefers-reduced-motion`: instant camera cuts and no tweens or pulses.
  - A render error: an `ErrorBoundary` falls back to the 2D view.
  - While the chunk loads: the 2D view shows with a "Loading 3D…" overlay.
- **Camera framing:** each shot defines a world-space box, a view direction and pixel padding for labels. The zoom is computed from the projected box (`frameShot`), so shots fit any viewer size. The view direction comes from the learner's preset (isometric by default, front, or top).
- **Type gotcha:** R3F adds its elements to the global JSX namespace, so `React.ElementType` without props resolves to `never` for `className`. Type icon components as `LucideIcon` or give `ElementType` explicit props.

## Viewer controls

Every 3D story uses the shared toolbar and camera (`src/shared/components/viz/Viewer3DToolbar.tsx`, `src/shared/viz3d/`), never its own. The toolbar sits in the viewer's top-right corner.

| Control | Mouse / touch | Keyboard (story focused) |
|---|---|---|
| Step | Step buttons | ← → |
| Orbit | Left-drag, one finger | Shift + arrows |
| Pan | Right-drag, or Pan mode + left-drag; two fingers | |
| Zoom | Buttons, Ctrl/⌘ + wheel, pinch; plain wheel only in full screen | `+` `-` |
| View preset | Isometric, Front, Top | |
| Hold view | Toggle | `H` |
| Reset view | Button | `0` |
| Full screen (2D too) | Button | `F` |

- Zoom stays between 0.5× and 3× of the fitted shot, and panning stays inside the scene's bounds plus a margin.
- A plain wheel over the viewer scrolls the page and shows a short "Use Ctrl + scroll to zoom" hint.
- Full screen covers the whole story section, so the caption and controls stay visible.
- Labels that leave the frame while the learner moves the camera are hidden and tagged `data-viz-offframe`. Label checks run on the preset shots from the isometric preset; views the learner chooses are not checked.

## Without sight or a mouse

Every 3D view keeps these. `src/shared/viz3d/viewAccess.test.tsx` checks them on each section with a 3D view: **add a new section to its list**.

- **Name and description.** The canvas is one image. Its name says what is drawn and the beat's title; its description is the beat's caption, word for word. `SceneCanvas` (and `GraphCanvas`, which uses it) takes them as `label` and `description`; never use R3F's `Canvas` directly. A Playground step has no caption, so its `label` says the whole step.
- **Focus order.** Tab goes through the same stops in 3D as in 2D. The toolbar is one more, where the drawing is.
- **The toolbar is one stop.** ↑ and ↓, Home and End move inside it, Enter or Space presses a button. ← and → still step the story.

## Review checklist (pass/fail)

1. From the 3D view alone, a learner can explain the story's key insight (for Stack ↔ Heap: *why Bob survives `bob = null`*).
2. Every label is readable at every preset shot (isometric preset). Zooming, panning and the other presets never show a clipped label.
3. It runs smoothly on a normal laptop. 3D loads only on toggle, and 2D pages are the same size as before.
4. Switching views mid-story keeps the beat.
5. With no WebGL or with reduced motion on, it falls back correctly.
6. It meets the look and feel of the references above.
7. It passes [without sight or a mouse](#without-sight-or-a-mouse).

## Shipped 3D views

| Module › section | Story (spec) | 3D renderer |
|---|---|---|
| JavaScript › Memory Heap & Objects | Stack ↔ Heap (the first story, built before specs) | `StackHeapView3D`, through `StackHeap3D.tsx` |
| JavaScript › Event Loop & Coordination | [Event Loop](stories/javascript/event-loop.md) | `EventLoopView3D`, through `EventLoop3D.tsx` |
| JavaScript › Garbage Collection | [Garbage Collection](stories/javascript/garbage-collection.md) | `StackHeapView3D` |
| JavaScript › Garbage Collection | [Generational Collection](stories/javascript/generational-collection.md) | `StackHeapView3D` |
| Git › Branching & Merging | [Branch Pointers](stories/git/branch-pointers.md) | `BranchPointers3D.tsx` |
| Git › Visualization (scenario) | [Ship a feature](stories/git/ship-a-feature.md) | `ShipAFeature3D.tsx` |
| Database › Indexing & Optimization | [How Many Pages Does It Read?](stories/database/how-many-pages-does-it-read.md) | `HowManyPagesDoesItRead3D.tsx` |
| Backend › Request Lifecycle | [Does Every Request Reach the Database?](stories/backend/does-every-request-reach-the-database.md) | `DoesEveryRequestReachTheDatabase3D.tsx` |
| System Design › Visualization (scenario) | [The newsletter at noon](stories/systemdesign/the-newsletter-at-noon.md) | `TheNewsletterAtNoon3D.tsx` |
| React › Reconciliation | [Which Row Is Which?](stories/react/which-row-is-which.md) | `WhichRowIsWhich3D.tsx` |

`StackHeapView3D` and `EventLoopView3D` are shared views in `src/shared/viz3d/`. The Playground's lenses draw traces with the same two ([ADR 0004](adr/0004-playground-traces-share-the-snapshot.md)).

### Commit graph kit

The two Git views are separate scenes built from one kit, `src/shared/viz3d/commitgraph/`. The views of some other modules use its canvas, arrows and focus pad. A new Git story starts from it and never copies a renderer:

| File | Holds |
|---|---|
| `layout.ts` | `commitPos`, `commitBox` (for shots) and `parentArc`, over a grid of columns and rows |
| `theme.ts` | The colours and words for commit states, branches, parent arrows and focus |
| `blocks.tsx` | `CommitBlock`, `CardSlab` (refs, reflogs, pull requests) and `FocusPad`, with their enter, exit and state animations |
| `arrows.tsx` | `Arrow`, which swings when its target changes, and `ArrowHead` for other lines |
| `labels.tsx` | `GraphLabel` and `CommitName` |
| `GraphCanvas.tsx` | The canvas, background and lights |

The story keeps what is its own: where its regions stand, its shots, what its labels say and any colour only it uses.

## Gate for a new 3D view

The original rollout gate, the owner's sign-off before 3D left the prototype, passed in September 2026: the look and feel in PR #170 (Branch Pointers) and PR #173 (Ship a feature), the viewer controls in PR #172. Any module may now have 3D views. Each new one passes these steps:

1. The owner approves the story's spec, which says why depth carries meaning. If it doesn't, the spec says "2D only".
2. The `verify-viz` 3D checklist passes.
3. Every item of the [review checklist](#review-checklist-passfail) passes, and the owner signs off on the look and feel (item 6) in the pull request.
