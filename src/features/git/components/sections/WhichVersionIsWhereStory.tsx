import React from 'react';
import WhichVersionIsWhere2D from '../visualizations/2d/WhichVersionIsWhere2D';
import { STORY_BEATS, STORY_CODE } from '../../utils/whichVersionIsWhereStory';
import GitStoryShell from './GitStoryShell';

const WhichVersionIsWhereStory: React.FC = () => (
  <GitStoryShell
    title="Which version is where?"
    intro="One file, four versions, three places. The version numbers are ours: Git does not number a file's versions."
    note="When this story says a version is gone, Git cannot bring it back. Your editor may keep its own history."
    code={STORY_CODE}
    beats={STORY_BEATS}
    outputOf={(beat) => (beat.action?.kind === 'look' ? beat.action.output : undefined)}
    outputTitle="Git's output"
    renderView={(beat, orientation) => (
      <WhichVersionIsWhere2D beat={beat} orientation={orientation} />
    )}
  />
);

export default WhichVersionIsWhereStory;
