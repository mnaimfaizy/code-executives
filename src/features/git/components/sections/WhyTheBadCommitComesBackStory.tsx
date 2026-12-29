import React from 'react';
import { Link } from 'react-router-dom';
import { SHOW_SCENARIO } from '../../../../shared/components/viz/scenarioLink';
import WhyTheBadCommitComesBack2D from '../visualizations/2d/WhyTheBadCommitComesBack2D';
import { STORY_BEATS, STORY_CODE } from '../../utils/whyTheBadCommitComesBackStory';
import GitStoryShell from './GitStoryShell';

const WhyTheBadCommitComesBackStory: React.FC = () => (
  <>
    <GitStoryShell
      title="Why does the bad commit come back?"
      intro="You pushed a bad commit, and Ben already has it. First you try reset, then revert."
      note={
        <>
          Ids are from a real run. Yours would be different, because an id depends on the author and
          the time. Ben uses Git's default settings. With <code>git pull --rebase</code>, Git would
          leave the bad commit out on beat 6.
        </>
      }
      code={STORY_CODE}
      beats={STORY_BEATS}
      outputOf={(beat) => beat.output}
      outputTitle="Git's output, key lines"
      renderView={(beat, orientation) => (
        <WhyTheBadCommitComesBack2D beat={beat} orientation={orientation} />
      )}
    />
    <p className="mt-4 text-sm text-gray-700 max-sm:px-6">
      Rebase has the same problem with commits that others already have: it replaces them with new
      ones, and the old ones are still in your teammates' copies. The scenario{' '}
      <Link
        to="/git?section=Visualization&scenario=ship-a-feature"
        state={SHOW_SCENARIO}
        className="font-semibold text-orange-700 underline hover:text-orange-800"
      >
        Ship a Feature
      </Link>{' '}
      shows what a rebase does.
    </p>
  </>
);

export default WhyTheBadCommitComesBackStory;
