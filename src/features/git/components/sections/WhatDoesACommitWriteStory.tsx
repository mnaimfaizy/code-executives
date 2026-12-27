import React from 'react';
import WhatDoesACommitWrite2D from '../visualizations/2d/WhatDoesACommitWrite2D';
import { STORY_BEATS, STORY_CODE, type StoryBeat } from '../../utils/whatDoesACommitWriteStory';
import GitStoryShell from './GitStoryShell';

const outputOf = (beat: StoryBeat) => {
  if (beat.id !== 'show-compares') return beat.output;
  // Git prints the commit's own lines first. They hold an id that differs for everyone.
  return (
    <>
      <span className="italic text-slate-400">{'(first: commit id, author, date, message)\n'}</span>
      {beat.output}
    </>
  );
};

const WhatDoesACommitWriteStory: React.FC = () => (
  <GitStoryShell
    title="What does a commit write?"
    intro="You change one line in one file and commit it. What does Git write, and what does it use again?"
    note="Blob and tree ids are real: with the same files you get the same ones. A commit's id also depends on the author and the time, so yours would be different. The picture shows a commit's message instead, also for its parent."
    code={STORY_CODE}
    beats={STORY_BEATS}
    outputOf={outputOf}
    outputTitle="Git's output"
    renderView={(beat, orientation) => (
      <WhatDoesACommitWrite2D beat={beat} orientation={orientation} />
    )}
  />
);

export default WhatDoesACommitWriteStory;
