import React, { lazy } from 'react';
import StoryShell from '../../../../shared/components/viz/StoryShell';
import WhichRowIsWhich2D from '../visualizations/2d/WhichRowIsWhich2D';
import { STORY_BEATS, codeFor, operationText, partLabel } from '../../utils/whichRowIsWhichStory';

// three.js + R3F only download when the learner switches to 3D.
const WhichRowIsWhich3D = lazy(() => import('../visualizations/3d/WhichRowIsWhich3D'));

const VIEW_KEY = 'code-executives.which-row-is-which-story.view';

/** The Which Row Is Which? story: the same move with the index as key, and with an id. */
const WhichRowIsWhichStory: React.FC = () => (
  <StoryShell
    name="Which row is which"
    title="Which Row Is Which? Keys and state in a list"
    intro="Each column is one layer: the new elements, React’s fibers, and the rows on the page. Fibers keep their place in the drawing. A row on the page keeps its place unless React moves it, so you can see which rows move. A real page closes the gap."
    beats={STORY_BEATS}
    code={codeFor}
    codeLabel={partLabel}
    draw={(beat, orientation) => <WhichRowIsWhich2D beat={beat} orientation={orientation} />}
    view3D={{
      storageKey: VIEW_KEY,
      draw: (beat, camera, instant) => (
        <WhichRowIsWhich3D beat={beat} camera={camera} instant={instant} />
      ),
      overlayAt: 'bottom',
      // The same list as in 2D, on the beats that change the page
      overlay: (beat) =>
        beat.operations.length === 0 ? null : (
          <div
            data-testid="page-changes"
            className="rounded-md border border-slate-200 bg-white/95 px-2 py-1 font-mono text-[11px] leading-4 text-slate-800 shadow-sm"
          >
            <div className="font-bold text-slate-600">changes to the page</div>
            {beat.operations.map((operation, i) => (
              <div key={operation.li}>
                {i + 1}. {operationText(beat, operation)}
              </div>
            ))}
          </div>
        ),
    }}
  >
    <p className="rounded-lg border-l-4 border-indigo-500 bg-white p-3 text-slate-900">
      A key tells React which row is which. State stays with the key, not with the text on the
      screen. So use an id that belongs to the item.
    </p>
    <ul className="list-disc space-y-2 pl-5">
      <li>
        Without a <code>key</code>, React uses the index. So <code>{'key={index}'}</code> only hides
        the warning.
      </li>
      <li>
        An index is fine for a list that never changes its order and only gains or loses rows at the
        end.
      </li>
      <li>
        React matches elements and calls your components in the same render. The story shows this
        step by step. The page changes only afterwards, in the commit.
      </li>
      <li>
        The moves were recorded with React 19.3. Another version may choose other moves. Which row
        keeps its state does not depend on that.
      </li>
    </ul>
  </StoryShell>
);

export default WhichRowIsWhichStory;
