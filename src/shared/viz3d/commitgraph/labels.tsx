/**
 * DOM labels of a commit graph, on the shared `Label`.
 *
 * THREE.JS SIDE: this module imports drei. Import it ONLY from `src/shared/viz3d/` or a
 * renderer that a story section loads with `React.lazy`.
 */
import React from 'react';
import { MONO } from '../primitives';
import { Label, type LabelProps } from '../primitives.labels';
import { STATE_TAG, type CommitState } from './theme';

/** The white card every commit and ref wears. Its border and padding go in `className`. */
export const GraphLabel: React.FC<LabelProps> = ({ className = '', ...label }) => (
  <Label {...label} className={`bg-white/95 ${className}`} />
);

/** A commit's id and, unless it is live, the word for its state. */
export const CommitName: React.FC<{
  id: string;
  state: CommitState;
  /** The commit is gone or leaving: its id is struck through. */
  struck?: boolean;
  /** False drops the state's word, e.g. while the commit leaves. */
  tagged?: boolean;
}> = ({ id, state, struck = false, tagged = true }) => {
  const tag = tagged ? STATE_TAG[state] : null;
  return (
    <div className="flex items-center justify-center gap-1.5">
      <span
        style={{ fontFamily: MONO }}
        className={`text-[12px] font-bold ${
          state === 'live' ? 'text-orange-800' : 'text-slate-500'
        } ${struck ? 'line-through' : ''}`}
      >
        {id}
      </span>
      {tag && (
        <span
          className={`font-bold ${state === 'reflog-only' ? 'text-slate-500' : 'text-rose-600'}`}
        >
          {tag}
        </span>
      )}
    </div>
  );
};
