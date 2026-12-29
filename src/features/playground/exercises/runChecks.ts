/**
 * Running an exercise's checks on the learner's code, in the language of the exercise.
 *
 * In JavaScript, each check is one run in the sandbox: the learner's code, followed by one line that hands
 * the entry function to the sandbox's check hook. The sandbox calls the function with the
 * check's arguments and compares the result itself (see `sandboxRuntime.ts`), so the verdict
 * never depends on what the code printed. An exercise whose entry function returns a promise
 * says so (`awaits`), and the sandbox compares what the promise is fulfilled with.
 *
 * The code runs instrumented, like a traced run, because the tracer's step limit is what
 * ends an endless loop: an untraced `while (true) {}` never yields, and nothing in the page
 * can stop it. One run per check gives every check the full step budget and a clean start.
 * Once a check hits the step limit the rest are skipped: code that does not end rarely ends
 * for the next arguments, and each such run costs the learner a wait.
 *
 * In Python the same holds, with the tracing wrapper in place of the instrumenter and Pyodide's
 * worker in place of the sandbox (`wrapPythonCodeWithCheck`). A check that runs into the time
 * limit also skips the rest: stopping it cost the worker, and the next one loads Pyodide again.
 */

import { wrapPythonCodeWithCheck } from '../instrumentation/PythonInstrumenter';
import { instrument, resolveTraceLimits, type TraceLimits } from '../tracer';
import type {
  CheckReport,
  CheckResult,
  CheckValue,
  ChecksRun,
  Exercise,
  ExerciseCheck,
  ExerciseLanguage,
  PythonCheckReport,
  SandboxCheck,
} from './types';

/** The name the appended line calls the sandbox's check hook by. */
export const CHECK_HOOK = '__pgCheck__';

/**
 * A check's step budget: the same as a watched run's, so a call that passes its check can
 * always be watched to its end. The checks use small inputs and need a few hundred steps at
 * most. A larger budget would not be cheap: every step snapshots the whole stack, so a
 * recursion that never ends costs the square of the limit.
 */
export const CHECK_TRACE_LIMITS: TraceLimits = resolveTraceLimits();

export const CHECK_MAX_STEPS = CHECK_TRACE_LIMITS.maxSteps;

/** How long the sandbox gets for one check before the host gives up on it. */
export const CHECK_TIMEOUT_MS = 5_000;

export type CheckCode =
  | { ok: true; code: string }
  | { ok: false; run: Extract<ChecksRun, { kind: 'syntax-error' | 'untraceable' }> };

const lineCount = (code: string): number => code.split('\n').length;

/** The instrumented code of a check run: the learner's code, then the entry handed to the hook. */
export function buildCheckCode(code: string, entry: string): CheckCode {
  const source = `${code}\n;${CHECK_HOOK}(typeof ${entry} === "function" ? ${entry} : undefined);`;
  const instrumented = instrument(source);
  if (instrumented.ok) return { ok: true, code: instrumented.code };
  const { message, line } = instrumented.error;
  if (line === undefined) {
    // The position at the end of the message is one in the rewritten code
    return {
      ok: false,
      run: { kind: 'untraceable', message: message.replace(/\s*\(\d+:\d+\)$/, '') },
    };
  }
  // Code that never closes a bracket fails on the appended line: point at the learner's last line
  return {
    ok: false,
    run: { kind: 'syntax-error', message, line: Math.min(line, lineCount(code)) },
  };
}

/** A string as Python's `repr` writes it, so an expected value looks like a returned one. */
function pythonString(text: string): string {
  const quote = text.includes("'") && !text.includes('"') ? '"' : "'";
  const escaped = text
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r')
    .replace(/\t/g, '\\t');
  return quote + (quote === "'" ? escaped.replace(/'/g, "\\'") : escaped) + quote;
}

/** A value as the learner would write it in code, on one line. */
export function formatValue(value: CheckValue, language: ExerciseLanguage): string {
  const inside = (item: CheckValue): string => formatValue(item, language);
  const python = language === 'python';
  if (value === null || typeof value !== 'object') {
    if (!python) return JSON.stringify(value);
    if (value === null) return 'None';
    if (typeof value === 'boolean') return value ? 'True' : 'False';
    return typeof value === 'string' ? pythonString(value) : String(value);
  }
  if (Array.isArray(value)) return `[${value.map(inside).join(', ')}]`;
  const entries = Object.entries(value);
  if (entries.length === 0) return '{}';
  if (python) {
    return `{${entries.map(([key, slot]) => `${pythonString(key)}: ${inside(slot)}`).join(', ')}}`;
  }
  return `{ ${entries.map(([key, slot]) => `${key}: ${inside(slot)}`).join(', ')} }`;
}

/** The call a check makes, e.g. `twoSum([2, 7, 11, 15], 9)`. */
export function formatCall(
  { entry, language }: Pick<Exercise, 'entry' | 'language'>,
  check: ExerciseCheck
): string {
  return `${entry}(${check.args.map((arg) => formatValue(arg, language)).join(', ')})`;
}

/**
 * The code a watched check runs: the learner's code plus the one call. The call is on a line
 * of its own after the learner's last line, so the steps inside the code keep their lines.
 */
export function buildWatchCode(code: string, exercise: Exercise, check: ExerciseCheck): string {
  const end = exercise.language === 'python' ? '' : ';';
  return `${code}\n${formatCall(exercise, check)}${end}`;
}

export function sandboxCheck(exercise: Exercise, check: ExerciseCheck): SandboxCheck {
  return {
    hook: CHECK_HOOK,
    args: check.args,
    expected: check.expected,
    anyOrder: exercise.compare === 'any-order',
    ...(exercise.awaits ? { awaits: true } : {}),
  };
}

/** A hidden check reports only that it passed or failed. */
function toResult(index: number, check: ExerciseCheck, report: CheckReport): CheckResult {
  if (check.hidden) {
    const status = report.status === 'pass' || report.status === 'skipped' ? report.status : 'fail';
    return { index, hidden: true, status };
  }
  return { ...report, index, hidden: false };
}

const unavailable = (error: unknown): CheckReport => ({
  status: 'unavailable',
  message: error instanceof Error ? error.message : 'The check did not run',
});

const ranWith = (results: CheckResult[]): ChecksRun => ({
  kind: 'ran',
  results,
  passed: results.every((result) => result.status === 'pass'),
});

/**
 * Runs every check of a JavaScript exercise on `code`, one after the other. `run` sends one
 * check to the sandbox with the instrumented code and resolves with its report.
 */
export async function runChecks(
  exercise: Exercise,
  code: string,
  run: (instrumentedCode: string, check: SandboxCheck) => Promise<CheckReport>
): Promise<ChecksRun> {
  const built = buildCheckCode(code, exercise.entry);
  if (!built.ok) return built.run;

  const results: CheckResult[] = [];
  let stopped = false;
  for (const [index, check] of exercise.checks.entries()) {
    if (stopped) {
      results.push(toResult(index, check, { status: 'skipped' }));
      continue;
    }
    const report = await run(built.code, sandboxCheck(exercise, check)).catch(unavailable);
    if (report.status === 'step-limit') stopped = true;
    results.push(toResult(index, check, report));
  }
  return ranWith(results);
}

/**
 * Runs every check of a Python exercise on `code`, one after the other. `run` sends one check to
 * Python's worker with the wrapped code and resolves with its report.
 */
export async function runPythonChecks(
  exercise: Exercise,
  code: string,
  run: (wrappedCode: string) => Promise<PythonCheckReport>
): Promise<ChecksRun> {
  const results: CheckResult[] = [];
  let stopped = false;
  for (const [index, check] of exercise.checks.entries()) {
    if (stopped) {
      results.push(toResult(index, check, { status: 'skipped' }));
      continue;
    }
    const wrapped = wrapPythonCodeWithCheck(code, {
      entry: exercise.entry,
      args: check.args,
      expected: check.expected,
      anyOrder: exercise.compare === 'any-order',
    });
    const report = await run(wrapped).catch(unavailable);
    // Every check would find the same one, so the first says it for all
    if (report.status === 'syntax-error') {
      const { message, line } = report;
      return {
        kind: 'syntax-error',
        message,
        ...(line === undefined ? {} : { line: Math.min(line, lineCount(code)) }),
      };
    }
    if (report.status === 'step-limit' || report.status === 'unavailable') stopped = true;
    results.push(toResult(index, check, report));
  }
  return ranWith(results);
}

/** What a result says in words, for the task panel and for a screen reader. */
export function describeResult(
  result: CheckResult,
  { entry, language }: Pick<Exercise, 'entry' | 'language'>
): string {
  const threw = language === 'python' ? 'raised an error' : 'threw';
  switch (result.status) {
    case 'pass':
      return 'Passed';
    case 'fail':
      return 'Failed';
    case 'threw':
      return result.beforeCall
        ? `Failed: the code ${threw} before ${entry} was called. ${result.message ?? ''}`.trim()
        : `Failed: ${entry} ${threw}. ${result.message ?? ''}`.trim();
    case 'missing':
      return `Failed: no function named ${entry} was found. Define it at the top level of the code.`;
    case 'step-limit':
      return `Failed: stopped after ${CHECK_MAX_STEPS.toLocaleString('en-US')} steps. A loop or a recursion does not end, or the code takes far more steps than this small input needs.`;
    case 'not-reached':
      return `Failed: the code ended before ${entry} could be called. Remove a top-level return.`;
    case 'never-settled':
      return `Failed: the promise ${entry} returned was never fulfilled or rejected. Something it waits for never happens.`;
    case 'skipped':
      return 'Not run: an earlier check was stopped before it finished.';
    case 'unavailable':
      return `Did not run: ${result.message ?? 'the sandbox did not answer'}.`;
  }
}
