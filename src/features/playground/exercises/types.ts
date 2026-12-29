/**
 * An exercise: a task in the Playground with a goal, checks that pass or fail on the
 * learner's code, and hints (CONTEXT.md, ADR 0004 decision 5).
 *
 * Pure data. An exercise is in one language, and its code, its checks and its solution are too.
 */

import type { LearningModuleId } from '../../../shared/constants/moduleNavigation';
import type { PlaygroundLanguage, VisualizationLens } from '../types';

/** The languages an exercise can be in: those `runChecks.ts` has a runner for. */
export type ExerciseLanguage = Extract<PlaygroundLanguage, 'javascript' | 'python'>;

export type ExerciseLevel = 'easy' | 'medium' | 'hard';

/** Plain data: what a check passes in and expects back. It crosses `postMessage` unchanged. */
export type CheckValue =
  null | boolean | number | string | CheckValue[] | { [key: string]: CheckValue };

/** One call of the entry function and the result it must return. */
export interface ExerciseCheck {
  /** The arguments of the call, in order. */
  args: CheckValue[];
  /** What the call must return, compared by structural equality. */
  expected: CheckValue;
  /** Shown when the check fails: why this result is the right one. */
  explanation?: string;
  /** A hidden check reports only that it passed or failed. */
  hidden?: boolean;
}

/** A reference solution, shown to the learner when they ask for it. */
export interface ExerciseSolution {
  /** Complete code for the editor: it passes every check of its exercise. */
  code: string;
  /**
   * The idea, in two to four plain sentences for a learner: why it works and what it costs.
   * `backticks` mark code, and any term of art is explained where it appears.
   */
  explanation: string;
}

/** A section of a module that teaches what an exercise practices. */
export interface ExerciseLesson {
  /** The module the section belongs to. */
  moduleId: LearningModuleId;
  /** The section's name, exactly as the sidebar spells it, e.g. `Hash Tables`. */
  section: string;
  /**
   * The section's name with its module's, e.g. `Data Structures: Hash Tables`: for the
   * Playground and for another module's page. A module's own page shows `section` alone.
   */
  label: string;
  /** The section's address, e.g. `/datastructures?section=Hash%20Tables`. */
  href: string;
}

export interface Exercise {
  /** Stable, and the value of `?exercise=` in a link. Lower-case letters, digits and hyphens. */
  id: string;
  title: string;
  /** What the learner writes it in. The editor switches to it when the exercise opens. */
  language: ExerciseLanguage;
  level: ExerciseLevel;
  /**
   * The task in one plain sentence of at most 110 characters, for a list of exercises on a
   * module page. It says what to do, not which technique does it.
   */
  summary: string;
  /**
   * The sections that teach what this exercise practices. The first is the "Learn this first"
   * link in the Playground; every one of them lists the exercise at its end. Absent when no
   * section teaches the idea.
   */
  teaches?: ExerciseLesson[];
  /**
   * What to write and the goal, as prose. Paragraphs are separated by an empty line and
   * `backticks` mark code. Anything a check relies on is stated here: how a list or a tree
   * is passed in, and whether the order of a result matters.
   */
  task: string;
  /** The code the editor starts with. It fails at least one check. */
  starterCode: string;
  /** The name of the function the checks call. The learner's code must define it at top level. */
  entry: string;
  checks: ExerciseCheck[];
  /** Revealed one at a time, in this order. */
  hints: string[];
  /** Shown only after the learner asks for it and confirms. */
  solution: ExerciseSolution;
  /** The lens selected when the exercise opens, and when a check is watched with no lens on. */
  suggestedLens: VisualizationLens;
  /**
   * `any-order`: the result is a list whose order the task leaves open, so a check compares
   * the lists as collections. Set it only when the task says "in any order".
   */
  compare?: 'any-order';
  /**
   * The entry function returns a promise: a check waits for it and compares the value it is
   * fulfilled with. Timers take no real time in a check, and `performance.now()` moves only with
   * them, so a check can expect an exact number of milliseconds. JavaScript only.
   */
  awaits?: true;
}

/**
 * How one check ended.
 * - `pass` / `fail`: the entry function returned; `actual` is what it returned.
 * - `threw`: an error nothing caught; `beforeCall` when it came before the entry function ran.
 * - `missing`: the code defines no function with the entry's name.
 * - `step-limit`: the run was stopped, most often an endless loop.
 * - `not-reached`: the code ended before the check could call the entry function.
 * - `never-settled`: the check waited for a promise, and nothing was left that could settle it.
 * - `unavailable`: the sandbox did not answer.
 * - `skipped`: not run, because an earlier check did not finish: it hit the step limit or, in
 *   Python, the time limit.
 */
export type CheckStatus =
  | 'pass'
  | 'fail'
  | 'threw'
  | 'missing'
  | 'step-limit'
  | 'not-reached'
  | 'never-settled'
  | 'unavailable'
  | 'skipped';

/** What the sandbox, or Python's worker, reports for one check. */
export interface CheckReport {
  status: CheckStatus;
  /** What the entry function returned, as text on one line, in the exercise's language. */
  actual?: string;
  /** The error, for `threw` and `unavailable`. */
  message?: string;
  beforeCall?: boolean;
}

/**
 * What one Python check run reports. Python finds a syntax error when it compiles the code, so
 * the run itself says so; for JavaScript the instrumenter finds it before anything runs.
 */
export type PythonCheckReport =
  CheckReport | { status: 'syntax-error'; message: string; line?: number };

/** What the sandbox needs to run one check. */
export interface SandboxCheck {
  /** The name the code calls the check hook by. */
  hook: string;
  args: CheckValue[];
  expected: CheckValue;
  anyOrder: boolean;
  /** The entry function returns a promise, and the check is on what it is fulfilled with. */
  awaits?: true;
}

/** One check's result as the task panel shows it. A hidden check keeps only pass, fail or skipped. */
export interface CheckResult extends CheckReport {
  /** Position in the exercise's `checks`. */
  index: number;
  hidden: boolean;
}

/** The result of the Check action. */
export type ChecksRun =
  /** The code did not parse, so no check ran. */
  | { kind: 'syntax-error'; message: string; line?: number }
  /** The code parses but the tracer cannot rewrite it, so no check ran. */
  | { kind: 'untraceable'; message: string }
  | { kind: 'ran'; results: CheckResult[]; passed: boolean };
