import React from 'react';
import StoryShell from '../../../../shared/components/viz/StoryShell';
import HowManyPagesDoesItRead2D from '../visualizations/2d/HowManyPagesDoesItRead2D';
import { STORY_BEATS, STORY_CODE } from '../../utils/howManyPagesDoesItReadStory';

const LINK = 'font-semibold text-indigo-700 underline underline-offset-2 hover:text-indigo-900';

/** The How Many Pages Does It Read? story: a full scan, a lookup and a range. */
const HowManyPagesDoesItReadStory: React.FC = () => (
  <StoryShell
    name="How many pages does it read"
    title="How Many Pages Does It Read? Index lookup and full scan"
    intro="Each box is a page. The upper boxes are the index, the lower boxes are the table. Watch how many pages each query reads. The layout is PostgreSQL’s: the index is separate from the table."
    beats={STORY_BEATS}
    code={STORY_CODE}
    draw={(beat, orientation) => <HowManyPagesDoesItRead2D beat={beat} orientation={orientation} />}
  >
    <p className="rounded-lg border-l-4 border-indigo-500 bg-white p-3 text-slate-900">
      An index leads to a row’s location in a few pages, and each row still has to be fetched from
      the table. For a few rows in a big table, that saves almost everything. For many scattered
      rows, reading the whole table can take fewer pages.
    </p>
    <ul className="list-disc space-y-2 pl-5">
      <li>
        This is a tiny model. Real pages hold far more entries, often hundreds, so two to four
        levels cover millions of rows. In real tables, the point where a full scan wins is
        different.
      </li>
      <li>
        MySQL’s InnoDB stores its tables differently: an entry in an index like this one leads to a
        record in another index, so these counts do not apply to it.
      </li>
      <li>
        Measured in SQLite, which also has a different layout: with 10 million rows, a full scan
        read 233,198 pages and a lookup through an index read 8.
      </li>
      <li>A page that is read may already be in memory. So the number of pages is not a time.</li>
      <li>
        With <code>LIMIT 1</code>, a scan can stop at the first match. A primary key or a unique
        constraint creates an index in PostgreSQL. This table has neither.
      </li>
    </ul>
    <p>
      How does the tree split and grow? See{' '}
      <a href="/datastructures?section=B-Trees" className={LINK}>
        B-Trees in Data Structures
      </a>
      . How does the database choose a plan? See{' '}
      <a href="/database?section=Query%20Processor" className={LINK}>
        Query Processor
      </a>
      .
    </p>
  </StoryShell>
);

export default HowManyPagesDoesItReadStory;
