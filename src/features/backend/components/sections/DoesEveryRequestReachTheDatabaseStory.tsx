import React, { lazy, useRef } from 'react';
import { usePhoneScreen, useReducedMotion, useStoryViewer } from '../../../../shared/hooks';
import { useViewChoice } from '../../../../shared/hooks/useViewChoice';
import StoryCaption from '../../../../shared/components/viz/StoryCaption';
import StoryCodePanel from '../../../../shared/components/viz/StoryCodePanel';
import StoryControls from '../../../../shared/components/viz/StoryControls';
import View3DBoundary from '../../../../shared/components/viz/View3DBoundary';
import ViewToggle from '../../../../shared/components/viz/ViewToggle';
import Viewer3DToolbar from '../../../../shared/components/viz/Viewer3DToolbar';
import { Viewer3DHint, WheelZoomHint } from '../../../../shared/components/viz/ViewerHints';
import { useStoryPlayback } from '../../../../shared/components/viz/useStoryPlayback';
import { STORY_PHONE_BLEED } from '../../../../shared/components/viz/storyLayout';
import DoesEveryRequestReachTheDatabase2D from '../visualizations/2d/DoesEveryRequestReachTheDatabase2D';
import { STORY_BEATS, STORY_CODE } from '../../utils/doesEveryRequestReachTheDatabaseStory';
import { DRAWING_MAX, SPLIT } from './doesEveryRequestReachTheDatabaseSplit';

// three.js + R3F only download when the learner switches to 3D.
const DoesEveryRequestReachTheDatabase3D = lazy(
  () => import('../visualizations/3d/DoesEveryRequestReachTheDatabase3D')
);

const VIEW_KEY = 'code-executives.does-every-request-reach-the-database-story.view';
const CODE_LINES = STORY_CODE.split('\n');

/** The Does Every Request Reach the Database? story: a miss, a hit and a price change. */
const DoesEveryRequestReachTheDatabaseStory: React.FC = () => {
  const playback = useStoryPlayback(STORY_BEATS.length);
  const { index, go } = playback;
  const rootRef = useRef<HTMLDivElement>(null);
  const phone = usePhoneScreen();
  const reducedMotion = useReducedMotion();
  const { view, webgl, chooseView } = useViewChoice(VIEW_KEY);
  const is3D = view === '3d';
  const viewer = useStoryViewer({ rootRef, is3D, step: go });
  const fullscreen = viewer.fullscreen.isFullscreen;
  const beat = STORY_BEATS[index];
  const view2D = (
    <DoesEveryRequestReachTheDatabase2D
      beat={beat}
      orientation={phone ? 'portrait' : 'landscape'}
    />
  );

  return (
    <div
      ref={rootRef}
      className={`relative w-full border bg-gradient-to-br from-slate-50 to-slate-200 p-4 shadow-xl sm:p-6 ${
        fullscreen
          ? 'h-full overflow-y-auto bg-white'
          : `overflow-hidden rounded-2xl ${STORY_PHONE_BLEED}`
      }`}
      onKeyDown={viewer.onKeyDown}
      tabIndex={0}
      aria-label="Does every request reach the database story. Use the left and right arrow keys to step."
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-1 rounded-t-2xl max-sm:rounded-none bg-gradient-to-r from-slate-500 via-zinc-500 to-slate-500" />

      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-800">
            Does Every Request Reach the Database?
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Two servers share one cache and one database. Watch which requests need the database,
            and what happens to the copy in the cache when the price changes.
          </p>
        </div>
        <ViewToggle view={view} onChange={chooseView} webgl={webgl} />
      </div>

      {/* The drawing comes first; from 2xl the code stands to the left of it. */}
      <div className={SPLIT.row}>
        <div className={SPLIT.viewer}>
          <div
            data-viz-viewer
            data-view={is3D ? '3d' : '2d'}
            onWheel={viewer.onViewerWheel}
            className={`relative overflow-hidden rounded-xl border border-slate-300 bg-white shadow-lg ${
              fullscreen && (is3D || !phone) ? 'h-[75vh]' : is3D ? 'h-[420px] sm:h-[500px]' : ''
            }`}
          >
            {is3D ? (
              <>
                <View3DBoundary view2D={view2D}>
                  <DoesEveryRequestReachTheDatabase3D
                    beat={beat}
                    camera={viewer.camera}
                    instant={reducedMotion}
                  />
                </View3DBoundary>
                <Viewer3DHint />
                <WheelZoomHint visible={viewer.wheelHint} />
                <Viewer3DToolbar
                  is3D
                  preset={viewer.camera.preset}
                  hold={viewer.camera.hold}
                  pan={viewer.camera.pan}
                  command={viewer.command}
                  setPreset={viewer.setPreset}
                  toggleHold={viewer.toggleHold}
                  togglePan={viewer.togglePan}
                  reset={viewer.reset}
                  fullscreen={viewer.fullscreen}
                />
              </>
            ) : (
              <div className={fullscreen ? 'h-full' : DRAWING_MAX}>{view2D}</div>
            )}
          </div>

          <StoryControls
            beats={STORY_BEATS}
            playback={playback}
            fullscreen={is3D ? undefined : viewer.fullscreen}
            accent="slate"
          />

          <div
            className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
            aria-live="polite"
          >
            <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
              Beat {index + 1} / {STORY_BEATS.length}
            </div>
            <h3 className="mb-2 text-base font-bold text-slate-900">{beat.title}</h3>
            <p className="text-sm leading-relaxed text-slate-700" data-testid="story-caption">
              <StoryCaption text={beat.caption} />
            </p>
          </div>
        </div>

        <div className={SPLIT.code}>
          <StoryCodePanel lines={CODE_LINES} activeLine={beat.line} />
          <p className="text-sm text-slate-700" data-testid="line-note">
            {beat.lineNote}
          </p>
        </div>
      </div>

      <div className="mt-4 space-y-3 text-sm leading-relaxed text-slate-700">
        <p className="rounded-lg border-l-4 border-slate-500 bg-white p-3 text-slate-900">
          No. The server asks the shared cache first. Only after a miss does the server itself ask
          the database, and then it stores a copy that every server can use. When the price changes,
          the code has to delete that copy. Otherwise, readers can get the old price until the entry
          expires.
        </p>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            A hit is not a shorter way into the system. The cache and the database are both one step
            behind the servers. What a hit saves is the second trip, to the database.
          </li>
          <li>
            Here, the load balancer takes turns. That is a common default, for example in nginx and
            in AWS’s Application Load Balancer, but not a rule. Other settings are possible.
          </li>
          <li>
            If the app forgets to delete the entry, readers get the old price until the entry
            expires. Here, that is up to 60 seconds after it was stored.
          </li>
          <li>
            Even with the delete, a slow reader can put the old price back for a short time: it
            reads 1000 before the change and stores it after the delete. Then the old price stays
            until that entry expires.
          </li>
          <li>
            The app could also overwrite the entry with the new price, but when two changes overlap,
            the older price can end up in the cache.
          </li>
          <li>
            Letting the entry expire, without a delete, is enough where an old price does no harm
            for a while.
          </li>
          <li>
            This way of using a cache is called cache-aside. Some caching systems offer read-through
            instead: there, the app gets its data through the cache.
          </li>
        </ul>
      </div>
    </div>
  );
};

export default DoesEveryRequestReachTheDatabaseStory;
