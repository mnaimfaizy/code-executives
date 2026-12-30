/**
 * The least width, in CSS pixels, of a lens's 3D viewer: labels are DOM cards of a fixed size,
 * so a narrower viewer cannot keep them apart. Both lenses set it as `min-w-[760px]`; the
 * Playground reads it here to widen the lens pane when the learner chooses 3D.
 */
export const VIEWER_3D_MIN_WIDTH = 760;

/** Said by a lens in a window too narrow for the 3D viewer, where only 2D can be chosen. */
export const NARROW_3D_NOTE = '3D needs a wider window (768 px or more)';

/** Shown in full screen, which hides the page, while a question of Predict mode is open. */
export const QUESTION_NOTE = 'A question comes before the next step: step on to go to it';
