/**
 * The proof that the Python exercises are right, on the machine's own `python3`: every solution
 * passes all its checks and can be watched to its end, and every starter code fails at least
 * one. What the data must look like is tested with the JavaScript ones in `exercises.test.ts`.
 */
import { describe, it, expect } from 'vitest';
import { pythonExercises } from './pythonExercises';
import { buildWatchCode, runPythonChecks } from './runChecks';
import { pythonSupported, runCheckInPython, runPython } from '../instrumentation/pythonForTests';
import { prepareTrace } from '../components/visualizations/lenses/stackHeapLensModel';

/** As for JavaScript: a learner's slower but correct way still ends inside the step budget. */
const SOLUTION_MAX_STEPS = 600;

describe('the Python exercises', () => {
  it('are in Python, with an id that says so, and are taught in the Python module', () => {
    for (const exercise of pythonExercises) {
      expect(exercise.language).toBe('python');
      expect(exercise.id).toMatch(/^python-/);
      expect(exercise.teaches?.[0].moduleId).toBe('python');
    }
  });

  it('name no term of JavaScript to the learner', () => {
    for (const { task, hints, solution, checks } of pythonExercises) {
      const words = [task, ...hints, solution.explanation, ...checks.map((c) => c.explanation)];
      expect(words.join('\n')).not.toMatch(/\b(array|null|undefined|Map|throws|object literal)\b/);
    }
  });

  describe.skipIf(!pythonSupported).each(pythonExercises)('$id, run by Python', (exercise) => {
    it('passes every check with its solution', async () => {
      const run = await runPythonChecks(exercise, exercise.solution.code, runCheckInPython);
      expect(run.kind === 'ran' && run.results.map((result) => result.status)).toEqual(
        exercise.checks.map(() => 'pass')
      );
    });

    it('fails with the starter code, which runs without an error', async () => {
      const run = await runPythonChecks(exercise, exercise.starterCode, runCheckInPython);
      expect(run.kind === 'ran' && run.passed).toBe(false);
      expect(run.kind === 'ran' && run.results.map((result) => result.status)).toEqual(
        exercise.checks.map(() => 'fail')
      );
    });

    it('has a solution that every check can be watched to the end of, in few steps the lens draws', () => {
      for (const check of exercise.checks) {
        const watched = runPython(buildWatchCode(exercise.solution.code, exercise, check));
        expect(watched.stderr).toBe('');
        expect(watched.outcome).toBe('completed');
        expect(watched.steps.length).toBeGreaterThan(1);
        expect(watched.steps.length).toBeLessThanOrEqual(SOLUTION_MAX_STEPS);
        const lens = prepareTrace(watched.steps);
        expect(lens.steps.every((step) => step.status === 'drawn')).toBe(true);
      }
    });
  });
});
