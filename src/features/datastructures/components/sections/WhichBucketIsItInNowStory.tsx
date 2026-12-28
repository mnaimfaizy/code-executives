import React from 'react';
import StoryShell from '../../../../shared/components/viz/StoryShell';
import TryInPlaygroundLink from '../../../../shared/components/viz/TryInPlaygroundLink';
import WhichBucketIsItInNow2D from '../visualizations/2d/hash/WhichBucketIsItInNow2D';
import {
  EXCERPT_LINES,
  STORY_BEATS,
  STORY_CODE,
  excerptFor,
} from '../../utils/whichBucketIsItInNowStory';

/** The Which Bucket Is It in Now? story: what a resize does to a hash table. 2D only. */
const WhichBucketIsItInNowStory: React.FC = () => (
  <StoryShell
    name="Which bucket is it in now"
    title="Which Bucket Is It in Now? How a hash table grows"
    intro="Each box is an entry with its key, its value and its hash code. Watch which bucket each one is in, before and after the table grows."
    beats={STORY_BEATS}
    code={STORY_CODE}
    excerpt={{ of: excerptFor, lines: EXCERPT_LINES, noCall: 'The empty table' }}
    draw={(beat, orientation) => <WhichBucketIsItInNow2D beat={beat} orientation={orientation} />}
  >
    <p className="rounded-lg border-l-4 border-indigo-500 bg-white p-3 text-slate-900">
      The hash code belongs to the key. The bucket number also depends on the size of the table. So
      a resize places every entry again, and that can separate keys that shared a bucket, but not
      always.
    </p>
    <p>
      This is a small table for teaching. Real ones use other calculations and limits. Many keep
      chains, as this one does, but not all. In Python’s <code>dict</code>, each place in the table
      holds at most one entry. If a key’s place is taken, Python looks at other places, in an order
      that depends on the hash code. This is called open addressing, or probing.
    </p>
    <TryInPlaygroundLink example="which-bucket-is-it-in-now-story" lens="stack-heap">
      step through <code>set</code> and <code>resize</code>. Then add{' '}
      <code>set(&apos;milk&apos;, 5);</code> before the last line, and see which bucket milk gets.
    </TryInPlaygroundLink>
  </StoryShell>
);

export default WhichBucketIsItInNowStory;
