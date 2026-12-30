import {
  learningModuleConfigs,
  type LearningModuleId,
} from '../../../shared/constants/moduleNavigation';
import type { ExerciseLesson } from './types';

/**
 * A lesson keeps its module and its section apart, and a full label that names both: the
 * Playground shows a lesson outside the module's own page, where the section's name alone
 * would not say where it leads. `section` is the sidebar's label and the address is the
 * section's own (`moduleNavigation.ts`): `exercises.test.ts` checks both.
 */
export const lesson = (
  moduleId: LearningModuleId,
  section: string,
  href: string
): ExerciseLesson => ({
  moduleId,
  section,
  label: `${learningModuleConfigs[moduleId].title}: ${section}`,
  href,
});

export const dataStructures = (section: string): ExerciseLesson =>
  lesson('datastructures', section, `/datastructures?section=${encodeURIComponent(section)}`);

/** Big-O addresses its sections by slug. */
export const bigO = (section: string, slug: string): ExerciseLesson =>
  lesson('bigo', section, `/bigo?section=${slug}`);

export const javaScript = (section: string): ExerciseLesson =>
  lesson('javascript', section, `/javascript?section=${encodeURIComponent(section)}`);
