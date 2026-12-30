import React from 'react';
import StoryShell from '../../../../shared/components/viz/StoryShell';
import WhichPartsRenderAgain2D from '../visualizations/2d/WhichPartsRenderAgain2D';
import { STORY_BEATS, STORY_CODE, partLabel } from '../../utils/whichPartsRenderAgainStory';

const NOTES = [
  'To render a component means that React calls it. The page changes only where the result is different.',
  "React also calls a child when the child's own state changes, or a context that it reads. The compiler does not stop that.",
  'Recorded on 30 December 2026 with React 19.3.0 and React Compiler 1.0.0, in a simulated browser (jsdom). We counted calls. We did not measure speed. Another version of the compiler may remember other things.',
  'In development, Strict Mode calls each component twice. The story counts without it.',
];

/** The Which Parts Render Again? story: one click, without the React Compiler and with it. */
const WhichPartsRenderAgainStory: React.FC = () => (
  <StoryShell
    name="Which parts render again"
    title="Which Parts Render Again?"
    intro="One click, two runs of the same code: first without the React Compiler, then with it. The drawing shows the four things that `Counter` makes on each call, and the page."
    beats={STORY_BEATS}
    code={STORY_CODE}
    codeLabel={partLabel}
    draw={(beat, orientation) => <WhichPartsRenderAgain2D beat={beat} orientation={orientation} />}
  >
    <p className="rounded-lg border-l-4 border-indigo-500 bg-white p-3 text-slate-900">
      When a component renders again, its children do too, by default. With the React Compiler, a
      component remembers its elements. If it returns the same element as last time, React can skip
      that child.
    </p>
    <ul className="list-disc space-y-2 pl-5">
      {NOTES.map((note) => (
        <li key={note}>{note}</li>
      ))}
    </ul>
  </StoryShell>
);

export default WhichPartsRenderAgainStory;
