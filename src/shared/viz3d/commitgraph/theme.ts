/**
 * What a commit graph's colours and words mean, the same in every Git story. One colour, one
 * role (docs/3D-Visualization-Standard.md, "Style"). A story adds its own roles beside these.
 *
 * Pure data: no React, no three.js.
 */

/**
 * `live` = reachable from a ref; `reflog-only` = reachable only through a reflog;
 * `unreachable` = reachable from nothing; `collected` = deleted by gc.
 */
export type CommitState = 'live' | 'reflog-only' | 'unreachable' | 'collected';

export const GRAPH_PALETTE = {
  commit: '#fb923c',
  reflogOnly: '#cbd5e1',
  unreachable: '#fb7185',
  branch: '#f87171',
  focus: '#f59e0b',
} as const;

export const GRAPH_LINE = {
  parent: '#64748b',
  focus: '#f59e0b',
} as const;

/** Solid colour of a commit block. A collected commit keeps the colour it fades out in. */
export const COMMIT_COLOR: Record<CommitState, string> = {
  live: GRAPH_PALETTE.commit,
  'reflog-only': GRAPH_PALETTE.reflogOnly,
  unreachable: GRAPH_PALETTE.unreachable,
  collected: GRAPH_PALETTE.unreachable,
};

/** The word a commit's label adds to its id. A live commit needs none. */
export const STATE_TAG: Record<CommitState, string | null> = {
  live: null,
  'reflog-only': 'reflog only',
  unreachable: 'unreachable',
  collected: 'deleted by gc',
};
