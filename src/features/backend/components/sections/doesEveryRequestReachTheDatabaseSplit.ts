/**
 * How the Does Every Request Reach the Database? section divides its width. Its longest line of
 * code needs about 482px, more than the 38% of the shared `STORY_SPLIT`, so beside the drawing
 * the code gets 45%. Below `2xl` there is no room for both, and the code comes last.
 */

/** Written out whole: Tailwind cannot see built class names. */
export const SPLIT = {
  row: 'flex min-w-0 flex-col gap-3 2xl:flex-row-reverse',
  /** The drawing, its controls and the caption. */
  viewer: 'flex min-w-0 flex-col gap-2 2xl:w-[55%]',
  code: 'flex min-w-0 flex-col gap-2 2xl:w-[45%]',
} as const;
export const VIEWER_SHARE = 0.55;

/** The drawing is at most this wide (px), so that the controls and the caption stay close to it. */
export const DRAWING_MAX_PX = 640;
export const DRAWING_MAX = 'mx-auto max-w-[640px]';
