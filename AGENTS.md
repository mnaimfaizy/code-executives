# AGENTS.md

Code Executives is a React 19 + Vite + TypeScript site that teaches programming through step-by-step visualizations. This file holds the repository's rules: what an agent must follow and can't infer from the code. Decisions and their reasons live in [docs/adr/](docs/adr/).

## Commands

Scripts are in `package.json`. Before reporting any code change done, run all four:

```bash
npx tsc -b && npm run lint && npm run test:run && npm run build
```

After editing anything in `.agents/`, run `npm run agents:sync` and commit the generated files; CI runs `npm run agents:check`.

<!-- review-rules:start -->
## Rules

### Dependencies
- npm only, exact versions (`save-exact`), lockfile committed. CI runs `npm ci` with a frozen lockfile and fails `npm audit --audit-level=high`.
- Every dependency change follows the `add-dependency` skill and `.github/instructions/dependency-security.instructions.md`, and needs the owner's approval.
- Keep the Axios guardrails in `package.json` `overrides`. Workflow actions are pinned to full commit SHAs with minimal `permissions`.

### Visualizations
- New visualizations are **stories**: one beat model (`src/features/<module>/utils/<storyId>Story.ts`, pure data, tested) rendered by a 2D view and, optionally, a 3D view. Both views render the same beat; 2D is the default.
- Literal, not metaphor: draw the concept itself (frames, objects, requests), never everyday stand-ins.
- A **scenario** is a story that follows a whole workplace workflow, with a cast, a timeline and up to 2 choice points whose paths never rejoin ([ADR 0003](docs/adr/0003-scenarios-with-choice-points.md)). Scenarios live in the module's Visualization page, deep-linked with `?scenario=<id>`. Terms are defined in [CONTEXT.md](CONTEXT.md).
- 3D follows [docs/3D-Visualization-Standard.md](docs/3D-Visualization-Standard.md). three.js is imported only from a `React.lazy` renderer and never reaches the entry bundle; `manualChunks` has no rule for it.
- Motion respects `useReducedMotion` (`src/shared/hooks`).

### Playground
- There is exactly one Playground, at `/playground` (`src/features/playground/`). No module gets a playground of its own ([ADR 0004](docs/adr/0004-playground-traces-share-the-snapshot.md)).
- A trace's steps and a story's beats hold the same snapshot and are drawn by the same 2D and 3D views. A lens chooses which regions are drawn; it never brings its own renderer.
- A trace is never presented as a story: no authored captions, and no garbage-collection sweep, because a run cannot observe one.
- JavaScript first; other languages emit the same snapshot.
- Predict mode's questions belong to examples, never to exercises. An author gives the step, the kind and the wrong choices; the answer is read from the run ([ADR 0008](docs/adr/0008-predict-mode-asks-about-an-example.md)). Nothing on the page may give an answer before it is asked for, and nothing about it is stored or counted.

### Progress
- Progress is the learner's plain record; a milestone is earned on top of it ([ADR 0005](docs/adr/0005-progress-and-milestones-not-gamification.md)). It belongs to the whole site, on one page at `/progress`. No module gets a progress or achievements section of its own.
- A milestone is earned only from what a check proves: exercises passed and quiz results. Never from reading, playing a story or using a feature.
- No points, levels, streaks or leaderboards, and nothing that depends on a clock or a calendar. No milestone for a module as a whole.
- Seeing a solution takes nothing away. A milestone is stored when earned and never taken back.
- The quiz shows correct answers, a percentage and time taken; no points or tiers.
- Say "progress" and "milestone", not "achievement" or "gamification".

### Code
- Icon props are typed `LucideIcon`: R3F's global JSX types make a bare `React.ElementType` reject `className`.
- Light mode only, except the Playground, which is dark ([ADR 0004](docs/adr/0004-playground-traces-share-the-snapshot.md)). Tailwind v4 can't see class names built at runtime (`bg-${color}-50`): write classes out literally or map them through a fixed object.
- Browser support: use Baseline widely available web features directly; a newer feature needs a fallback. The `modern-web-guidance` skill (vendored, read its files, never run its npx CLI) has the patterns.
- Tests sit next to the code as `*.test.ts(x)`.

### Modules, sections and navigation
- A section is selected by `?section=<Label>`. The keys of a page's `sectionComponents` must equal the sidebar labels exactly; an unknown label silently falls back to Introduction.
- Section labels live in **two** places that must change together: `src/components/Sidebar.tsx` (`sidebarSections`, drives the UI) and `src/shared/constants/moduleNavigation.ts` (`baseModuleNavigationSections`, resolves quiz references). The "Quiz" item is appended automatically, only for a module that has a quiz bank.
- Every module id needs a `theme.colors` entry in `src/utils/theme.ts`, and a new primary colour needs a `colorMap` entry in `Sidebar.tsx`.

### Quiz banks
- Banks live at the repository root in `quiz-banks/<moduleId>.quiz.json`; the file's `moduleId` must equal its filename or the bank is silently rejected.
- `references` are exact section labels from `moduleNavigation.ts`. 30+ questions per bank; existing ids stay stable, new ids continue the sequence.

### Pull requests
- A pull request that changes anything a visitor can see shows **before and after screenshots** in its description, so the owner can review it by looking ([ADR 0006](docs/adr/0006-before-and-after-screenshots.md)). Something entirely new needs only the after.
- They are real captures of the running site, never mock-ups. Both show the same page, in the same state, at the same window size. If the layout changes on a phone, add a phone-width pair.
- If a capture isn't possible, say which one is missing and why, and give the exact steps to see both states: the branches, the commands, the page and what to click.
- Keep the screenshot files out of the branch that gets merged.
<!-- review-rules:end -->

## Agents: the architect and the specialists

The session you talk to is the **architect**: it analyzes, plans, decides, and delegates focused work to specialists so its own context stays free for analysis. Specialists never delegate further; every handoff returns to the architect.

| Specialist | Owns |
|---|---|
| `viz-story-writer` | Story or scenario spec (`docs/stories/<module>/<id>.md`), then the beat model and its tests |
| `viz-2d-builder` | SVG renderer and the story section shell with the 2D/3D toggle |
| `viz-3d-builder` | The lazy R3F renderer, wired into the toggle |
| `module-quiz-generator` | `quiz-banks/<module>.quiz.json` |

Story pipeline: research → owner's decisions → story writer (spec) → **owner approves the spec** → story writer (beat model) → 2D builder → 3D builder. The architect stops at the approval gate every time.

**Research comes before a decision.** Before asking the owner to decide anything about a story or scenario that rests on a technical fact, the architect has a research sub-agent establish that fact from primary sources (the language or web specification, official documentation, source code) and, where it can be run, by experiment. The question then says what was checked and what could not be established ([ADR 0007](docs/adr/0007-research-before-spec-decisions.md)).

When dispatching a specialist, give it the module, section, story id, and the files it may touch. Each specialist returns a report of ≤ 200 words: files touched, checks run with pass/fail, open issues. Read the diff only when the report raises a doubt. Specialists work within installed dependencies; adding one is the architect's call, with the owner's approval.

## Where things live

- `.agents/agents/` and `.agents/skills/`: the only place agent definitions and skills are edited. `.claude/` and `.github/agents/` hold generated copies (see [ADR 0002](docs/adr/0002-agents-directory.md)).
- `docs/adr/`: architecture decisions. Record new repository-wide rules as an ADR and link it here.
- `docs/RESEARCH/`: the source material each module's content and stories must agree with.
- `docs/stories/`: approved story specs.
