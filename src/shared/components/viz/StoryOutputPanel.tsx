import React from 'react';

export interface StoryOutputPanelProps {
  /** Says whose output it is, e.g. "Git's output". */
  title: string;
  /** What each beat's command printed; `undefined` on a beat that shows none. */
  outputs: readonly (string | undefined)[];
  /** Index of the current beat. */
  index: number;
}

/**
 * What the current beat's command printed, for below a story's code. Long lines wrap.
 *
 * From `md` up the panel keeps the height of the story's longest output on every beat, because
 * the picture is below it there and would jump. On a phone it takes only the room it needs.
 */
const StoryOutputPanel: React.FC<StoryOutputPanelProps> = ({ title, outputs, index }) => {
  const current = outputs[index];
  return (
    <div
      className={`grid rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 shadow ${
        current === undefined ? 'invisible max-md:hidden' : ''
      }`}
    >
      <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
        {title}
      </div>
      <div className="grid">
        {outputs.map(
          (output, i) =>
            i !== index &&
            output !== undefined && (
              <pre key={i} aria-hidden className={`${OUTPUT} invisible max-md:hidden`}>
                {output}
              </pre>
            )
        )}
        {current !== undefined && (
          <pre className={`${OUTPUT} text-slate-200`} aria-label={title}>
            {current}
          </pre>
        )}
      </div>
    </div>
  );
};

/** All outputs share one grid cell, so the tallest sets the height. */
const OUTPUT =
  'col-start-1 row-start-1 min-w-0 whitespace-pre-wrap break-words text-[12.5px] leading-5';

export default StoryOutputPanel;
