import React, { lazy } from 'react';
import StoryShell from '../../../../shared/components/viz/StoryShell';
import HowManyPagesDoesItRead2D from '../visualizations/2d/HowManyPagesDoesItRead2D';
import { STORY_BEATS, STORY_CODE, counterText } from '../../utils/howManyPagesDoesItReadStory';

// three.js + R3F only download when the learner switches to 3D.
const HowManyPagesDoesItRead3D = lazy(
  () => import('../visualizations/3d/HowManyPagesDoesItRead3D')
);

const VIEW_KEY = 'code-executives.how-many-pages-does-it-read-story.view';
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
    view3D={{
      storageKey: VIEW_KEY,
      draw: (beat, camera, instant) => (
        <HowManyPagesDoesItRead3D beat={beat} camera={camera} instant={instant} />
      ),
      // The same two lines as in 2D. The last beat has no pages to count.
      overlay: (beat) =>
        beat.growth ? null : (
          <div
            data-testid="page-counter"
            className="rounded-md border border-slate-200 bg-white/95 px-2 py-1 font-mono text-xs leading-4 text-slate-600 shadow-sm"
          >
            <div className="font-bold text-amber-800">{counterText(beat)[0]}</div>
            <div>{counterText(beat)[1]}</div>
          </div>
        ),
    }}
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
