import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import PlaygroundLayout from './components/layout/PlaygroundLayout';
import PaneResizer from './components/layout/PaneResizer';
import PlaygroundToolbar from './components/layout/PlaygroundToolbar';
import SettingsPanel from './components/layout/SettingsPanel';
import MonacoEditor from './components/editor/MonacoEditor';
import EditorTabs from './components/editor/EditorTabs';
import SandboxFrame from './components/execution/SandboxFrame';
import ConsoleOutput from './components/execution/ConsoleOutput';
import PythonRunner from './components/execution/PythonRunner';
import StepControls from './components/instrumentation/StepControls';
import StepNarration from './components/instrumentation/StepNarration';
import VisualizationCanvas from './components/visualizations/VisualizationCanvas';
import { VIEWER_3D_MIN_WIDTH } from './components/visualizations/lensViewer';
import RightPaneTabs, { type SidePaneTab } from './components/layout/RightPaneTabs';
import PaneTabList, { type PaneTabItem } from './components/layout/PaneTabList';
import LensSelector from './components/visualizations/LensSelector';
import PredictPanel from './components/predict/PredictPanel';
import TaskPanel from './components/exercises/TaskPanel';
import ConfirmBar, { type ConfirmRequest } from './components/exercises/ConfirmBar';
import { SolutionSeenContext } from './components/exercises/solutionSeenContext';
import { usePlaygroundState } from './hooks/usePlaygroundState';
import { useSandbox } from './hooks/useSandbox';
import { usePyodide } from './hooks/usePyodide';
import { useTrace } from './hooks/useTrace';
import { usePaneLayout } from './hooks/usePaneLayout';
import { usePaneTabs, type PaneTab } from './hooks/usePaneTabs';
import { usePredict } from './predict/usePredict';
import { consoleAtStep } from './predict/consoleAtStep';
import { guardLoops, instrument, resolveTraceLimits, type Trace } from './tracer';
import { transpileTypeScript } from './services/transpileTypeScript';
import { examples, type Example } from './utils/examples';
import { entryText } from './utils/entryText';
import { getDefaultTemplate } from './utils/codeTemplates';
import {
  replacePlaygroundUrl,
  resolvePlaygroundStart,
  sourceOf,
  type PlaygroundStart,
} from './utils/playgroundStart';
import { exerciseGroups, LANGUAGE_LABELS } from './exercises/exercises';
import { loadProgress, useExerciseProgress } from './exercises/exerciseProgress';
import { useMilestonesReached } from './exercises/useMilestonesReached';
import {
  buildWatchCode,
  formatCall,
  runChecks,
  runPythonChecks,
  CHECK_TIMEOUT_MS,
  CHECK_TRACE_LIMITS,
} from './exercises/runChecks';
import type { ChecksRun, Exercise, ExerciseCheck } from './exercises/types';
import type { ConsoleEntry, VisualizationLens } from './types';
import {
  loadSettings,
  saveSettings,
  type PlaygroundSettings,
} from './components/layout/playgroundSettings';
import './components/theme/playground-theme.css';

const EXERCISE_GROUPS = exerciseGroups();

const PANE_STYLE: React.CSSProperties = {
  background: 'var(--pg-bg-surface-translucent)',
  backdropFilter: 'blur(8px)',
  border: '1px solid var(--pg-border)',
};

/** What the address bar asks for, read once when the Playground opens */
function readStart(): PlaygroundStart {
  const saved = loadProgress();
  return resolvePlaygroundStart(window.location.search, (id) => saved[id]?.code);
}

const PlaygroundApp: React.FC = () => {
  // A link opens an exercise or an example (utils/playgroundLink.ts)
  const [start] = useState(readStart);

  const { language, code, executionState, setLanguage, setCode, setExecutionState, resetCode } =
    usePlaygroundState(start);

  const sandbox = useSandbox();
  const pyodide = usePyodide();

  // The example in the editor, for the link back to its story or section, and for its questions
  const [loadedExample, setLoadedExample] = useState<Example | null>(start.example);

  // Predict mode holds the steps at each question the example asks
  const predict = usePredict(loadedExample, code);
  const trace = useTrace(predict.gate);
  const openQuestion =
    predict.next && trace.stepCount > 0 && trace.index === predict.next.at - 1
      ? predict.next
      : null;
  /** Counts the times the learner is brought to the question: one way of stepping on ends there */
  const [questionFocus, setQuestionFocus] = useState(0);

  // Instrumented mode toggle
  const [instrumentedMode, setInstrumentedMode] = useState(true);

  // Visualization lens
  const [activeLens, setActiveLens] = useState<VisualizationLens>(start.lens);

  // The open exercise (null in free play), and what its Task panel shows
  const [exercise, setExercise] = useState<Exercise | null>(start.exercise);
  const [checksRun, setChecksRun] = useState<ChecksRun | null>(null);
  /** The code the results in `checksRun` are for */
  const [checkedCode, setCheckedCode] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [hintsShown, setHintsShown] = useState(0);
  /** What the lens shows the steps of: one check on the learner's code, or the solution */
  const [watched, setWatched] = useState<number | 'solution' | null>(null);
  const exerciseProgress = useExerciseProgress();
  /** The exercise a Check was started for: its results are dropped if another one is open by then */
  const exerciseIdRef = useRef<string | null>(start.exercise?.id ?? null);

  // The right pane shows the Task or the Console. In a narrow window every pane is a tab.
  const paneTabs = usePaneTabs(
    start.exercise ? { front: 'task', side: 'task' } : { front: 'editor', side: 'console' }
  );
  const { tabbed, show: showPane, showRun, showNoSteps } = paneTabs;

  // A question asked in the page before the learner's code is replaced
  const [confirmRequest, setConfirmRequest] = useState<ConfirmRequest | null>(null);

  // Resizable pane layout
  const paneLayout = usePaneLayout();
  const lensPaneRef = useRef<HTMLDivElement>(null);
  const { widenMiddle } = paneLayout;

  /**
   * The 3D view needs a wider viewer than the lens pane has by default. At the moment the
   * learner chooses 3D, the pane is widened to fit it if the window has the room; after
   * that the dividers are the learner's again.
   */
  const handleLensViewChange = useCallback(
    (view: '2d' | '3d'): void => {
      const pane = lensPaneRef.current;
      const viewer = pane?.querySelector('[data-viz-viewer]');
      if (view !== '3d' || !pane || !viewer) return;
      const paneWidth = pane.getBoundingClientRect().width;
      // What the pane puts around the viewer (its border) stays around the wider one
      const around = paneWidth - viewer.getBoundingClientRect().width;
      widenMiddle({ pane: paneWidth, needed: VIEWER_3D_MIN_WIDTH + Math.max(0, around) });
    },
    [widenMiddle]
  );

  // Settings
  const [settings, setSettings] = useState<PlaygroundSettings>(loadSettings);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const settingsContainerRef = useRef<HTMLDivElement>(null);

  // Close settings on a press outside. A pointer event, because a tap on something that is not
  // a control sends no mouse event on iOS.
  useEffect(() => {
    if (!settingsOpen) return;
    const handler = (e: PointerEvent): void => {
      if (
        settingsContainerRef.current &&
        !settingsContainerRef.current.contains(e.target as Node)
      ) {
        setSettingsOpen(false);
      }
    };
    document.addEventListener('pointerdown', handler);
    return () => document.removeEventListener('pointerdown', handler);
  }, [settingsOpen]);

  // The Console's entries, by language. While a run asks questions it follows the steps.
  const allEntries = language === 'python' ? pyodide.entries : sandbox.entries;
  const printedSoFar = predict.active
    ? consoleAtStep(allEntries, {
        running: executionState === 'running',
        steps: trace.steps,
        index: trace.index,
        done: predict.next === null,
      })
    : allEntries;
  /**
   * The last entry the learner cleared while a run asked questions. The entries stay, because the
   * steps count them and later ones are still to come; those up to this one are not shown again.
   */
  const [clearedId, setClearedId] = useState<string | null>(null);
  const consoleEntries = printedSoFar.slice(
    allEntries.findIndex((entry) => entry.id === clearedId) + 1
  );
  const consoleWaits =
    predict.active && trace.stepCount > 0 && printedSoFar.length < allEntries.length
      ? language === 'python'
        ? 'Predict is on: what the run printed shows once every question is answered.'
        : 'Predict is on: what the run printed shows as you step.'
      : undefined;

  /** Show the steps of a run that ended, and the questions it answers if Predict is on */
  const showSteps = useCallback(
    (ended: Trace, entries: ConsoleEntry[] = [], openAt?: number): void => {
      predict.load({ trace: ended, printed: entries.map(entryText) });
      trace.loadTrace(ended, openAt);
    },
    [predict, trace]
  );

  /**
   * Run JavaScript in the sandbox, traced or not, and show the steps of a traced run.
   * `rateLimit: false` is for a run a control in the page starts on its own.
   * `openAt` is the index of the step to show first.
   */
  const runJavaScript = useCallback(
    (
      js: string,
      traced: boolean,
      options: {
        mapLine?: (line: number) => number;
        hiddenNames?: string[];
        rateLimit?: boolean;
        openAt?: number;
      } = {}
    ): void => {
      const { mapLine, hiddenNames, rateLimit, openAt } = options;
      if (traced) {
        const instrumented = instrument(js, { hiddenNames });
        if (!instrumented.ok) {
          // Nothing runs, so the Console says why there are no steps: a syntax error
          // has a line, code the tracer cannot rewrite has none
          const { message, line } = instrumented.error;
          if (line === undefined) {
            // The position at the end of the message is one in the rewritten code
            const reason = message.replace(/\s*\(\d+:\d+\)$/, '');
            sandbox.reportError(`${reason}. No steps were recorded; turn Trace off to run it.`);
          } else {
            sandbox.reportError(`SyntaxError: ${message}`, mapLine ? mapLine(line) : line);
          }
          setExecutionState('error');
          showNoSteps();
          return;
        }
        sandbox
          .execute(instrumented.code, { mapLine, rateLimit, traceLimits: resolveTraceLimits() })
          .then((result) => {
            setExecutionState(result.error ? 'error' : 'completed');
            // A run that stopped at the step limit or on an error keeps its steps
            if (result.trace && result.trace.steps.length > 0) {
              showSteps(result.trace, result.entries, openAt);
            } else {
              showNoSteps();
            }
          });
      } else {
        // Trace off: the code only counts its loop turns and calls, so one that does not
        // end is stopped. Code the guard cannot parse runs as it is, and the engine
        // reports its syntax error.
        const guarded = guardLoops(js);
        sandbox
          .execute(guarded.ok ? guarded.code : js, {
            mapLine,
            rateLimit,
            guard: guarded.ok ? guarded.guard : undefined,
          })
          .then((result) => {
            setExecutionState(result.error ? 'error' : 'completed');
          });
      }
    },
    [sandbox, setExecutionState, showSteps, showNoSteps]
  );

  /** Run Python in its worker, traced or not, and show the steps of a traced run */
  const runPython = useCallback(
    (
      source: string,
      traced: boolean,
      options: { rateLimit?: boolean; openAt?: number } = {}
    ): void => {
      const { rateLimit, openAt } = options;
      const run = traced
        ? pyodide.runPythonInstrumented(source, { rateLimit })
        : pyodide.runPython(source);
      run.then((result) => {
        setExecutionState(result.error ? 'error' : 'completed');
        if (result.trace && result.trace.steps.length > 0) {
          showSteps(result.trace, undefined, openAt);
        } else if (traced) {
          showNoSteps();
        }
      });
    },
    [pyodide, setExecutionState, showSteps, showNoSteps]
  );

  // runEditor sets the execution state itself. An effect that copied `isRunning`
  // into it could run after a fast run had already completed (a TypeScript run
  // starts outside a click event) and leave the state stuck on 'running'.
  const runEditor = useCallback(
    (
      options: {
        rateLimit?: boolean;
        openAt?: number;
        /** Set by the Predict switch, which starts a traced run of its own */
        predictOn?: boolean;
      } = {}
    ): void => {
      const traced = instrumentedMode || options.predictOn === true;
      setExecutionState('running');
      trace.clear();
      setWatched(null);
      showRun(traced);
      // An earlier run's output would give the answers away
      if (predict.begin(traced, options.predictOn)) {
        sandbox.clearEntries();
        pyodide.clearEntries();
      }

      if (language === 'python') {
        runPython(code, traced, options);
        return;
      }

      if (language === 'typescript') {
        // The sandbox and the instrumenter take JavaScript: strip the types first,
        // and keep the way back to the lines of the TypeScript source
        transpileTypeScript(code).then((transpiled) => {
          if (!transpiled.ok) {
            sandbox.reportError(transpiled.message, transpiled.line);
            setExecutionState('error');
            showNoSteps();
            return;
          }
          runJavaScript(transpiled.code, traced, {
            ...options,
            mapLine: transpiled.mapLine,
            hiddenNames: transpiled.addedNames,
          });
        });
      } else {
        runJavaScript(code, traced, options);
      }
    },
    [
      language,
      code,
      sandbox,
      pyodide,
      setExecutionState,
      instrumentedMode,
      trace,
      predict,
      runJavaScript,
      runPython,
      showRun,
      showNoSteps,
    ]
  );

  const handleRun = useCallback((): void => runEditor(), [runEditor]);

  // ---- Predict mode ----

  /**
   * The Predict switch. The steps in the Trace pane may already have shown the answers, so turning
   * it on runs the example again from its first step. Without steps it waits for the learner's Run.
   */
  const handlePredictToggle = useCallback(
    (on: boolean): void => {
      predict.setOn(on);
      if (!on) return;
      setInstrumentedMode(true);
      if (trace.stepCount > 0) runEditor({ predictOn: true, rateLimit: false });
    },
    [predict, trace.stepCount, runEditor]
  );

  /**
   * Bring the learner to the question. In a narrow window it is in the Trace tab, and a lens in
   * full screen hides it, so full screen ends first.
   */
  const goToQuestion = useCallback((): void => {
    const focus = (): void => {
      showPane('trace');
      setQuestionFocus((count) => count + 1);
    };
    if (document.fullscreenElement) document.exitFullscreen().then(focus, focus);
    else focus();
  }, [showPane]);

  /** Answer the open question, or ask to be shown, and see the step it is about */
  const handleAnswer = useCallback(
    (choice: string | null): void => {
      predict.answer(choice);
      trace.passGate();
      goToQuestion();
    },
    [predict, trace, goToQuestion]
  );

  // Every way of stepping on ends at an open question, and says so by going to it
  const stepOn = (move: () => void) => (): void => (openQuestion ? goToQuestion() : move());
  const nextStep = stepOn(trace.nextStep);
  const lastStep = stepOn(trace.lastStep);
  const play = stepOn(trace.play);

  // The question is in the page, so full screen ends when one opens. The learner may go back to
  // full screen for a look at the drawing; stepping on then leads to the question all the same.
  const questionIsOpen = openQuestion !== null;
  useEffect(() => {
    if (questionIsOpen && document.fullscreenElement) void document.exitFullscreen();
  }, [questionIsOpen]);

  // A link that names a step opens on a run of its example, at that step. It starts from a
  // timer, because in development StrictMode takes the sandbox's listener away and puts it back
  // right after the first effects, and a run started before that would never be heard from.
  const linkedStepRef = useRef(start.step);
  useEffect(() => {
    if (linkedStepRef.current === undefined) return;
    const timer = setTimeout(() => {
      const step = linkedStepRef.current;
      linkedStepRef.current = undefined;
      if (step !== undefined) runEditor({ openAt: step - 1, rateLimit: false });
    }, 0);
    return () => clearTimeout(timer);
  }, [runEditor]);

  const handleStop = useCallback((): void => {
    // Python's worker or the sandbox's iframe: either way what is running is discarded
    if (language === 'python') pyodide.terminate();
    else sandbox.terminate();
    setExecutionState('idle');
  }, [language, sandbox, pyodide, setExecutionState]);

  const lastShownId = consoleEntries.at(-1)?.id;
  const handleClearConsole = useCallback((): void => {
    if (consoleWaits) {
      if (lastShownId !== undefined) setClearedId(lastShownId);
      return;
    }
    if (language === 'python') {
      pyodide.clearEntries();
    } else {
      sandbox.clearEntries();
    }
  }, [consoleWaits, lastShownId, language, sandbox, pyodide]);

  /** Drop everything the last run left: the Console, the steps, an exercise's results */
  const clearRun = useCallback((): void => {
    sandbox.clearEntries();
    pyodide.clearEntries();
    trace.clear();
    setChecksRun(null);
    setCheckedCode(null);
    setWatched(null);
  }, [sandbox, pyodide, trace]);

  // ---- Exercises ----

  const { saveCode, forgetCode, markPassed, markSolutionSeen, progress } = exerciseProgress;

  /** An exercise is open and the editor holds its language, so the code in it is its code */
  const inExercise = exercise !== null && language === exercise.language;

  // The milestones a pass earns are worked out once the pass is stored, not here
  const { reached: milestonesReached, notePassed } = useMilestonesReached(progress);

  const passedIds = useMemo(
    () => new Set(Object.keys(progress).filter((id) => progress[id].passed)),
    [progress]
  );

  const solutionSeenIds = useMemo(
    () => new Set(Object.keys(progress).filter((id) => progress[id].solutionSeen)),
    [progress]
  );

  /** The editor's change handler: an open exercise remembers the learner's code */
  const handleCodeChange = useCallback(
    (next: string): void => {
      setCode(next);
      if (exercise && inExercise) saveCode(exercise.id, next);
    },
    [setCode, exercise, inExercise, saveCode]
  );

  /**
   * True when replacing the editor's code would lose work: it is neither the default
   * template nor an example, and no exercise is keeping it.
   */
  const codeAtRisk =
    !inExercise &&
    code !== getDefaultTemplate(language) &&
    !examples.some((example) => example.code === code);

  const openExercise = useCallback(
    (next: Exercise): void => {
      exerciseIdRef.current = next.id;
      setExercise(next);
      setLoadedExample(null);
      setLanguage(next.language);
      setCode(progress[next.id]?.code ?? next.starterCode);
      setActiveLens(next.suggestedLens);
      setHintsShown(0);
      setChecking(false);
      clearRun();
      showPane('task');
      replacePlaygroundUrl({ exercise: next.id });
    },
    [setLanguage, setCode, progress, clearRun, showPane]
  );

  /** Open an exercise, asking first when the editor holds code nothing else keeps */
  const handleOpenExercise = useCallback(
    (next: Exercise): void => {
      if (exercise?.id === next.id) {
        showPane('task');
        return;
      }
      if (!codeAtRisk) {
        openExercise(next);
        return;
      }
      setConfirmRequest({
        title: `Open the exercise “${next.title}”?`,
        body: 'It replaces the code in the editor, and your changes to that code are not saved anywhere.',
        confirmLabel: 'Replace my code',
        cancelLabel: 'Keep my code',
        onConfirm: () => {
          setConfirmRequest(null);
          openExercise(next);
        },
      });
    },
    [exercise, codeAtRisk, openExercise, showPane]
  );

  /** Back to free play. The learner's code for the exercise stays remembered. */
  const handleLeaveExercise = useCallback((): void => {
    exerciseIdRef.current = null;
    setExercise(null);
    if (inExercise) setCode(getDefaultTemplate(language));
    setHintsShown(0);
    setChecking(false);
    clearRun();
    showPane('console');
    showPane('editor');
    replacePlaygroundUrl({});
  }, [inExercise, language, setCode, clearRun, showPane]);

  /** Put the starter code back, asking first when the learner has written something */
  const handleStartOver = useCallback((): void => {
    if (!exercise) return;
    const startOver = (): void => {
      setConfirmRequest(null);
      setLanguage(exercise.language);
      setCode(exercise.starterCode);
      forgetCode(exercise.id);
      setHintsShown(0);
      clearRun();
    };
    if (inExercise && code !== exercise.starterCode) {
      setConfirmRequest({
        title: `Start “${exercise.title}” over?`,
        body: 'It puts the starter code back and discards the code you wrote for this exercise.',
        confirmLabel: 'Discard my code',
        cancelLabel: 'Keep my code',
        onConfirm: startOver,
      });
    } else {
      startOver();
    }
  }, [exercise, inExercise, code, setLanguage, setCode, forgetCode, clearRun]);

  /** The Check action: run every check on the code in the editor */
  const handleCheck = useCallback((): void => {
    if (!exercise || !inExercise || checking) return;
    const checkedExercise = exercise;
    const checked = code;
    const python = exercise.language === 'python';
    const { reportError } = python ? pyodide : sandbox;
    setChecking(true);
    showPane('task');
    trace.clear();
    setWatched(null);
    const checksDone = python
      ? runPythonChecks(checkedExercise, checked, (wrappedCode) =>
          pyodide.runCheck(wrappedCode, CHECK_TIMEOUT_MS)
        )
      : runChecks(checkedExercise, checked, (instrumentedCode, check) =>
          sandbox.runCheck(instrumentedCode, check, CHECK_TRACE_LIMITS, CHECK_TIMEOUT_MS)
        );
    checksDone.then((run) => {
      // The learner opened something else while the checks ran
      if (exerciseIdRef.current !== checkedExercise.id) return;
      setChecking(false);
      setChecksRun(run);
      setCheckedCode(checked);
      // What went wrong outside a comparison also goes to the Console
      if (run.kind === 'syntax-error') {
        reportError(`SyntaxError: ${run.message}`, run.line);
      } else if (run.kind === 'untraceable') {
        reportError(`${run.message}. The checks did not run.`);
      } else {
        for (const result of run.results) {
          if (result.status === 'threw' && result.message) {
            const call = formatCall(checkedExercise, checkedExercise.checks[result.index]);
            reportError(`Check ${result.index + 1}, ${call}: ${result.message}`);
          }
        }
        if (run.passed) {
          notePassed(checkedExercise.id);
          markPassed(checkedExercise.id);
        }
      }
    });
  }, [
    exercise,
    inExercise,
    checking,
    code,
    trace,
    sandbox,
    pyodide,
    markPassed,
    notePassed,
    showPane,
  ]);

  /** Run `source` plus the one call of `check`, traced, into the lens. The editor is not touched. */
  const watchCall = useCallback(
    (source: string, check: ExerciseCheck, mark: number | 'solution'): void => {
      if (!exercise) return;
      setExecutionState('running');
      trace.clear();
      setWatched(mark);
      showRun(true);
      // The steps need a lens to be drawn in
      if (activeLens === 'none') setActiveLens(exercise.suggestedLens);
      const run = exercise.language === 'python' ? runPython : runJavaScript;
      run(buildWatchCode(source, exercise, check), true, { rateLimit: false });
    },
    [exercise, activeLens, trace, setExecutionState, runJavaScript, runPython, showRun]
  );

  /** Watch one check: run the learner's code plus that one call, traced, into the lens */
  const handleWatch = useCallback(
    (index: number): void => {
      const check = exercise?.checks[index];
      if (!check || check.hidden || !inExercise) return;
      watchCall(code, check, index);
    },
    [exercise, inExercise, code, watchCall]
  );

  /** Watch the solution run on the first visible check. The learner's code stays in the editor. */
  const handleWatchSolution = useCallback((): void => {
    const check = exercise?.checks.find((item) => !item.hidden);
    if (!exercise || !check || !inExercise) return;
    watchCall(exercise.solution.code, check, 'solution');
  }, [exercise, inExercise, watchCall]);

  /** Put the solution in the editor, asking first when the learner has written something */
  const handleLoadSolution = useCallback((): void => {
    // In another language the editor holds code no exercise keeps: Load is disabled there
    if (!exercise || !inExercise) return;
    const solution = exercise.solution.code;
    if (code === solution) return;
    const load = (): void => {
      setConfirmRequest(null);
      setCode(solution);
      saveCode(exercise.id, solution);
      // The steps in the lens were of the code that is gone; the check results are marked stale
      trace.clear();
      setWatched(null);
    };
    if (code !== exercise.starterCode) {
      setConfirmRequest({
        title: `Load the solution of “${exercise.title}” into the editor?`,
        body: 'It replaces the code you wrote for this exercise.',
        confirmLabel: 'Replace my code',
        cancelLabel: 'Keep my code',
        onConfirm: load,
      });
    } else {
      load();
    }
  }, [exercise, inExercise, code, setCode, saveCode, trace]);

  const handleReset = useCallback((): void => {
    if (inExercise) {
      handleStartOver();
      return;
    }
    resetCode();
    setLoadedExample(null);
    clearRun();
    if (!exercise) replacePlaygroundUrl({});
  }, [exercise, inExercise, handleStartOver, resetCode, clearRun]);

  const handleLoadExample = useCallback(
    (example: Example): void => {
      exerciseIdRef.current = null;
      setExercise(null);
      setLoadedExample(example);
      setLanguage(example.language);
      setCode(example.code);
      setActiveLens(example.suggestedLens);
      setHintsShown(0);
      setChecking(false);
      clearRun();
      // The right pane goes back to the Console; in a narrow window the code is in front
      showPane('console');
      showPane('editor');
      replacePlaygroundUrl({ example: example.id });
    },
    [setLanguage, setCode, clearRun, showPane]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent): void => {
      const mod = e.ctrlKey || e.metaKey;

      // Ctrl+Shift+Enter → run the open exercise's checks
      if (e.key === 'Enter' && mod && e.shiftKey && exercise) {
        e.preventDefault();
        handleCheck();
        return;
      }
      // Ctrl+Enter → Run code
      if (e.key === 'Enter' && mod && !e.shiftKey) {
        e.preventDefault();
        handleRun();
        return;
      }
      // Escape → stop execution or close settings
      if (e.key === 'Escape') {
        if (confirmRequest) {
          setConfirmRequest(null);
        } else if (settingsOpen) {
          setSettingsOpen(false);
        } else if (executionState === 'running') {
          handleStop();
        }
        return;
      }
      // Ctrl+L → clear console
      if (e.key === 'l' && mod) {
        e.preventDefault();
        handleClearConsole();
        return;
      }
      // Left/Right arrow, Space → stepping through the trace (when not in editor or any interactive element)
      const activeEl = document.activeElement;
      const target = e.target instanceof HTMLElement ? e.target : null;
      const inEditor =
        activeEl?.getAttribute('role') === 'tab' ||
        activeEl?.closest('.monaco-editor') !== null ||
        target?.closest('.monaco-editor') !== null ||
        activeEl?.tagName === 'TEXTAREA' ||
        activeEl?.tagName === 'INPUT' ||
        activeEl?.getAttribute('role') === 'textbox' ||
        activeEl?.getAttribute('contenteditable') === 'true';
      // With a modifier these keys belong to the 3D view (Shift + arrows orbit it), the browser
      // (Alt + Left goes back) or a screen reader
      const plainKey = !mod && !e.altKey && !e.shiftKey;
      if (!inEditor && plainKey && trace.stepCount > 0) {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          trace.prevStep();
          return;
        }
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          nextStep();
          return;
        }
        // Space → play/pause the steps
        if (e.key === ' ') {
          e.preventDefault();
          if (trace.isPlaying) {
            trace.pause();
          } else {
            play();
          }
          return;
        }
        // Home/End → first/last step
        if (e.key === 'Home') {
          e.preventDefault();
          trace.firstStep();
          return;
        }
        if (e.key === 'End') {
          e.preventDefault();
          lastStep();
          return;
        }
      }
      // ? → toggle keyboard shortcut reference (only when not in editor)
      if (e.key === '?' && !inEditor) {
        // Could be expanded to show a shortcut overlay
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    executionState,
    settingsOpen,
    confirmRequest,
    exercise,
    handleRun,
    handleCheck,
    handleStop,
    handleClearConsole,
    trace,
    nextStep,
    lastStep,
    play,
  ]);

  // A watched check's call is on a line after the learner's last one: nothing to highlight there.
  // The solution's steps are lines of the solution, which the Task panel shows, not the editor.
  const stepLine = trace.currentStep?.line;
  const watchingSolution = watched === 'solution';
  const highlightLine =
    !watchingSolution && stepLine !== undefined && stepLine <= code.split('\n').length
      ? stepLine
      : undefined;

  const consoleErrors = consoleEntries.filter((entry) => entry.type === 'error').length;

  const sideTabs: PaneTabItem<SidePaneTab>[] = [
    { id: 'task', label: 'Task', mark: exercise ? 'exercise open' : undefined },
    { id: 'console', label: 'Console', errors: consoleErrors },
  ];
  const allTabs: PaneTabItem<PaneTab>[] = [
    { id: 'editor', label: 'Editor' },
    { id: 'trace', label: 'Trace' },
    ...sideTabs,
  ];

  /**
   * A pane's place: a share of the row, or in a narrow window the whole area, one over the
   * other. A pane that is not in front is hidden, not unmounted and not taken out of the
   * layout: the editor keeps its undo history, and every pane its size and scroll position.
   */
  const placePane = (share: number, inFront: boolean): React.CSSProperties =>
    tabbed
      ? { ...PANE_STYLE, visibility: inFront ? 'visible' : 'hidden' }
      : { ...PANE_STYLE, width: `${share * 100}%` };
  const paneClass = `flex flex-col rounded-lg overflow-hidden ${tabbed ? 'absolute inset-1' : ''}`;
  /** The right pane's own panels carry these for the Task and the Console */
  const panelProps = (id: 'editor' | 'trace'): React.HTMLAttributes<HTMLDivElement> =>
    tabbed ? { role: 'tabpanel', id: `pg-tabpanel-${id}`, 'aria-labelledby': `pg-tab-${id}` } : {};

  return (
    <PlaygroundLayout>
      {/* Top toolbar */}
      <div className="pg-touch-targets relative shrink-0 z-20" ref={settingsContainerRef}>
        <SolutionSeenContext.Provider value={solutionSeenIds}>
          <PlaygroundToolbar
            language={language}
            onLanguageChange={setLanguage}
            activeLens={activeLens}
            onLensChange={setActiveLens}
            showLens={!tabbed}
            instrumentedMode={instrumentedMode}
            onInstrumentedModeChange={setInstrumentedMode}
            executionState={executionState}
            onRun={handleRun}
            onStop={handleStop}
            onReset={handleReset}
            onLoadExample={handleLoadExample}
            exerciseGroups={EXERCISE_GROUPS}
            passedExerciseIds={passedIds}
            activeExerciseId={exercise?.id ?? null}
            onOpenExercise={handleOpenExercise}
            onOpenSettings={() => setSettingsOpen((prev) => !prev)}
          />
        </SolutionSeenContext.Provider>
        {settingsOpen && (
          <SettingsPanel
            settings={settings}
            onChange={(next) => {
              setSettings(next);
              saveSettings(next);
            }}
            onClose={() => setSettingsOpen(false)}
          />
        )}
      </div>

      {confirmRequest && (
        <ConfirmBar request={confirmRequest} onCancel={() => setConfirmRequest(null)} />
      )}

      {/* Python loading indicator */}
      {language === 'python' && <PythonRunner loadingState={pyodide.loadingState} />}

      {/* A narrow window shows one pane at a time */}
      {tabbed && (
        <div
          className="pg-touch-targets shrink-0"
          style={{
            borderBottom: '1px solid var(--pg-border)',
            background: 'var(--pg-bg-surface)',
          }}
        >
          <PaneTabList
            label="Playground panes"
            tabs={allTabs}
            active={paneTabs.front}
            onChange={showPane}
            fill
          />
        </div>
      )}

      {/* Content area: three panes side by side, or one over the other behind the tabs */}
      <div className="relative flex-1 flex min-h-0 p-1 gap-0">
        {/* Editor Pane */}
        <div
          {...panelProps('editor')}
          data-testid="editor-pane"
          className={paneClass}
          style={placePane(paneLayout.dividers[0], paneTabs.front === 'editor')}
        >
          <EditorTabs
            language={language}
            onReset={handleReset}
            resetLabel={inExercise ? 'Start the exercise over with its starter code' : undefined}
            exerciseTitle={inExercise ? exercise.title : undefined}
            source={exercise ? null : sourceOf(loadedExample)}
          />
          <div className="flex-1 min-h-0">
            <MonacoEditor
              code={code}
              language={language}
              onChange={handleCodeChange}
              onExecute={handleRun}
              highlightLine={highlightLine}
              fontSize={settings.fontSize}
              wordWrap={settings.wordWrap}
            />
          </div>
        </div>

        {!tabbed && (
          <PaneResizer
            position={paneLayout.dividers[0]}
            onResize={(f) => paneLayout.setDivider(0, f)}
            onReset={paneLayout.resetDividers}
            aria-label="Resize editor and visualization panes"
          />
        )}

        {/* Visualization / Steps Pane */}
        <div
          ref={lensPaneRef}
          {...panelProps('trace')}
          data-testid="lens-pane"
          className={paneClass}
          style={placePane(
            paneLayout.dividers[1] - paneLayout.dividers[0],
            paneTabs.front === 'trace'
          )}
        >
          {/* The toolbar has no room for the lenses in a narrow window */}
          {tabbed && (
            <div
              className="pg-touch-targets px-1 py-1 shrink-0"
              style={{ borderBottom: '1px solid var(--pg-border)' }}
            >
              <LensSelector activeLens={activeLens} onLensChange={setActiveLens} />
            </div>
          )}
          {/* Visualization canvas (top portion) */}
          <div className={`flex-1 min-h-0 ${openQuestion ? 'max-md:min-h-[30%]' : ''}`}>
            <VisualizationCanvas
              lens={activeLens}
              steps={trace.steps}
              index={trace.index}
              language={language}
              queuesApproximate={trace.queuesApproximate}
              cover={
                openQuestion?.kind === 'callback'
                  ? 'entries'
                  : predict.callbackAhead
                    ? 'next'
                    : 'none'
              }
              questionOpen={openQuestion !== null}
              onViewChange={handleLensViewChange}
            />
          </div>
          {/* Step controls (bottom) */}
          <div
            className="pg-touch-targets max-md:min-h-0 max-md:overflow-y-auto"
            style={{
              borderTop: '1px solid var(--pg-border)',
            }}
          >
            <PredictPanel
              predict={predict}
              open={openQuestion}
              index={trace.index}
              traced={instrumentedMode}
              busy={executionState === 'running'}
              onToggle={handlePredictToggle}
              onAnswer={handleAnswer}
              focusRequest={questionFocus}
            />
            <StepControls
              index={trace.index}
              stepCount={trace.stepCount}
              step={trace.currentStep}
              isPlaying={trace.isPlaying}
              speed={trace.speed}
              onGoToStep={trace.goToStep}
              onNextStep={nextStep}
              onPrevStep={trace.prevStep}
              onFirstStep={trace.firstStep}
              onLastStep={lastStep}
              onPlay={play}
              onPause={trace.pause}
              onSetSpeed={trace.setSpeed}
              compact={activeLens !== 'none'}
            />
          </div>
        </div>

        {!tabbed && (
          <PaneResizer
            position={paneLayout.dividers[1]}
            onResize={(f) => paneLayout.setDivider(1, f)}
            onReset={paneLayout.resetDividers}
            aria-label="Resize visualization and console panes"
          />
        )}

        {/* Task and Console pane */}
        <div
          data-testid="side-pane"
          className={`pg-touch-targets ${paneClass}`}
          style={placePane(
            1 - paneLayout.dividers[1],
            paneTabs.front === 'task' || paneTabs.front === 'console'
          )}
        >
          <RightPaneTabs
            active={paneTabs.side}
            onChange={showPane}
            tabs={sideTabs}
            showTabs={!tabbed}
            onClearConsole={handleClearConsole}
            task={
              <TaskPanel
                exercise={exercise}
                groups={EXERCISE_GROUPS}
                passedIds={passedIds}
                solutionSeenIds={solutionSeenIds}
                milestonesReached={
                  exercise && milestonesReached?.exerciseId === exercise.id
                    ? milestonesReached.milestones
                    : undefined
                }
                onOpenExercise={handleOpenExercise}
                run={checksRun}
                checking={checking}
                stale={checkedCode !== null && checkedCode !== code}
                blockedReason={
                  exercise && !inExercise
                    ? `This exercise is in ${LANGUAGE_LABELS[exercise.language]}. Switch the language back to ${LANGUAGE_LABELS[exercise.language]} to check your code.`
                    : undefined
                }
                hintsShown={hintsShown}
                onRevealHint={() => setHintsShown((shown) => shown + 1)}
                onCheck={handleCheck}
                onWatch={handleWatch}
                watchedIndex={typeof watched === 'number' ? watched : null}
                onStartOver={handleStartOver}
                onLeave={handleLeaveExercise}
                onRevealSolution={() => {
                  if (exercise) markSolutionSeen(exercise.id);
                }}
                onLoadSolution={handleLoadSolution}
                onWatchSolution={handleWatchSolution}
                watchingSolution={watchingSolution}
                solutionLine={watchingSolution ? stepLine : undefined}
                solutionInEditor={inExercise && code === exercise.solution.code}
              />
            }
            console={
              <ConsoleOutput
                entries={consoleEntries}
                onClear={handleClearConsole}
                showHeader={tabbed}
                waiting={consoleWaits}
              />
            }
          />
        </div>
      </div>

      {/* Outside the panes, because one behind another tab is hidden from a screen reader too */}
      <StepNarration
        steps={trace.steps}
        index={trace.index}
        isPlaying={trace.isPlaying}
        note={
          openQuestion
            ? `A question before the next step: ${openQuestion.prompt.replaceAll('`', '')}`
            : undefined
        }
      />

      {/* Hidden sandbox iframe for JS/TS execution */}
      <SandboxFrame ref={sandbox.sandboxRef} />
    </PlaygroundLayout>
  );
};

export default PlaygroundApp;
