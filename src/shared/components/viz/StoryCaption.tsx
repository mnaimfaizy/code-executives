import React from 'react';

/** A caption's text: what stands in `backticks` is drawn as code. */
const StoryCaption: React.FC<{ text: string }> = ({ text }) => (
  <>
    {text.split('`').map((part, i) =>
      i % 2 ? (
        <code key={i} className="rounded bg-slate-100 px-1 py-px text-[0.92em] text-slate-900">
          {part}
        </code>
      ) : (
        part
      )
    )}
  </>
);

export default StoryCaption;
