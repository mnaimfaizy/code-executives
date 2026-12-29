import React from 'react';
import { useReducedMotion } from '../../../../../shared/hooks/useReducedMotion';
import { EVENT_LOOP_CSS } from '../../../../../shared/components/viz/eventloop/eventLoopGeometry';
import {
  CallbackCard,
  EdgeTag,
  RegionEmphasis,
} from '../../../../../shared/components/viz/eventloop/eventLoopParts';
import {
  RegionPanel,
  StackFrames,
} from '../../../../../shared/components/viz/stackheap/StackFrames2D';
import {
  MONO,
  STACK_CSS,
  stackBoxes,
  type Box,
} from '../../../../../shared/components/viz/stackheap/stackGeometry';
import { vizPalette, type EntityColors } from '../../../../../shared/viz/palette';
import {
  LOOP_PHASES,
  isFocused,
  loopWord,
  placeOf,
  running,
  runningFrom,
  type LoopEntry,
  type LoopPhase,
  type ShotId,
  type StoryBeat,
} from '../../../utils/theTimerIsAlreadyDueStory';
import {
  MARKER_H,
  MARKER_W,
  loopDrawing,
  type LoopDrawing,
  type Orientation,
  type RegionId,
} from './theTimerIsAlreadyDueGeometry';

const P = vizPalette.light;
/** The existing tags' 11 units would be under 10px on a 360px phone. */
const TAG_SIZE = 12;

/** Everything always shows, so a shot only says which regions the beat is about. */
const SHOT_REGIONS: Record<ShotId, readonly RegionId[]> = {
  overview: [],
  'stack-pool': ['stack', 'pool'],
  'pool-loop': ['pool', 'loop'],
  'stack-microtasks': ['stack', 'microtasks'],
  'stack-loop': ['stack', 'loop'],
};

const PHASES: Record<LoopPhase, { name: string; note: string }> = {
  poll: { name: 'POLL', note: 'finished work' },
  check: { name: 'CHECK', note: 'setImmediate' },
  timers: { name: 'TIMERS', note: 'setTimeout' },
};

/** The tag on the running frame: where its callback waited, in that place's colours. */
const FRAME_TAG: Record<
  NonNullable<ReturnType<typeof runningFrom>>,
  { text: string; colors: EntityColors }
> = {
  pool: { text: 'POLL', colors: P.poolJob },
  poll: { text: 'POLL', colors: P.poolJob },
  microtasks: { text: 'MICROTASK', colors: P.microtask },
  check: { text: 'CHECK', colors: P.immediate },
  timers: { text: 'TIMERS', colors: P.timer },
};

const ENTRY_COLORS: Record<LoopEntry['source'], EntityColors> = {
  promise: P.microtask,
  immediate: P.immediate,
  timeout: P.timer,
};

/** What the drawing shows, in words. */
function describe(beat: StoryBeat): string {
  const frame = beat.frames[beat.frames.length - 1];
  const job = beat.pool.jobs[0];
  const waits = [...beat.microtasks, ...beat.poll, ...beat.check, ...beat.timers].map((e) => {
    const place =
      placeOf(beat, e.id) === 'microtasks' ? 'the microtask queue' : placeOf(beat, e.id);
    return `${e.label} waits in ${place}${e.due ? ' and is due' : ''}`;
  });
  return [
    `Node event loop: ${beat.title}`,
    frame ? `${frame.name} is running` : 'No code is running',
    `The loop is ${loopWord(beat)}`,
    job
      ? `The thread pool works on ${job.label}, then ${job.callback.label}`
      : 'The pool has no job',
    ...waits,
  ].join('. ');
}

/** The pill in the column of the phase the loop is in. Asleep, it is an outline. */
const LoopMarker: React.FC<{ asleep: boolean; focused: boolean }> = ({ asleep, focused }) => (
  <>
    <rect
      className="el-shape"
      width={MARKER_W}
      height={MARKER_H}
      rx={MARKER_H / 2}
      fill={asleep ? P.label.bg : P.text.secondary}
      stroke={focused ? P.focus : P.text.secondary}
      strokeWidth={focused ? 2.5 : 1.5}
      strokeDasharray={asleep ? '4 3' : undefined}
    />
    <text
      x={MARKER_W / 2}
      y={MARKER_H / 2 + 4}
      fontSize={12}
      fontWeight={700}
      textAnchor="middle"
      fill={asleep ? P.text.secondary : P.label.bg}
    >
      {asleep ? 'LOOP ASLEEP' : 'LOOP IS HERE'}
    </text>
  </>
);

/** Stands where the first line of a card would, under the caption of its place. */
const EmptyWord: React.FC<{ x: number; card: Box; text?: string }> = ({
  x,
  card,
  text = 'empty',
}) => (
  <text x={x} y={card.y + 20} fontSize={12} fontFamily={MONO} fill={P.region.note}>
    {text}
  </text>
);

const PhaseColumns: React.FC<{ at: LoopDrawing; beat: StoryBeat }> = ({ at, beat }) => (
  <>
    {at.smallNames.map(({ text, x, y, anchor }) => (
      <text key={text} x={x} y={y} fontSize={12} textAnchor={anchor} fill={P.region.note}>
        {text}
      </text>
    ))}
    {LOOP_PHASES.map((phase) => {
      const { box, nameY, noteY, card } = at.columns[phase];
      const current = beat.loop.at === phase;
      return (
        <g key={phase} data-viz-phase={phase} data-viz-current={current || undefined}>
          <rect
            className="el-shape"
            x={box.x}
            y={box.y}
            width={box.w}
            height={box.h}
            rx={10}
            fill={P.label.bg}
            stroke={current ? P.region.label : P.region.stroke}
            strokeWidth={current ? 2 : 1}
          />
          <text
            x={box.x + 8}
            y={nameY}
            fontSize={12}
            fontWeight={700}
            letterSpacing={1}
            fill={P.region.label}
          >
            {PHASES[phase].name}
          </text>
          <text x={box.x + 8} y={noteY} fontSize={12} fill={P.region.note}>
            {PHASES[phase].note}
          </text>
          {beat[phase].length === 0 && <EmptyWord x={box.x + 8} card={card} />}
        </g>
      );
    })}
    {at.arrows.map(({ x1, x2, y }) => (
      <g key={x1}>
        {x2 - x1 > 14 && (
          <path d={`M${x1 + 4} ${y} H${x2 - 9}`} stroke={P.reference.stroke} strokeWidth={2} />
        )}
        <path
          d={`M${x2 - 9} ${y - 5} L${x2 - 2} ${y} L${x2 - 9} ${y + 5} Z`}
          fill={P.reference.stroke}
        />
      </g>
    ))}
  </>
);

interface TheTimerIsAlreadyDue2DProps {
  beat: StoryBeat;
  /** `portrait` on a phone. Default `landscape`. */
  orientation?: Orientation;
}

/**
 * Node's event loop on one beat: what runs, what waits and where, and which phase the loop is in.
 * A due timer keeps its place: only its outline and a tag change, because its phase has to come.
 */
const TheTimerIsAlreadyDue2D: React.FC<TheTimerIsAlreadyDue2DProps> = ({
  beat,
  orientation = 'landscape',
}) => {
  const reducedMotion = useReducedMotion();
  const enter = reducedMotion ? undefined : 'el-enter';
  const at = loopDrawing(orientation);
  const { stack, microtasks } = at.regions;
  const focused = (key: string) => isFocused(beat, key);
  const from = runningFrom(beat);
  const job = beat.pool.jobs[0];

  const REGIONS: { id: RegionId; title: string; note?: string }[] = [
    { id: 'stack', title: 'CALL STACK', note: 'running now' },
    { id: 'microtasks', title: 'MICROTASK QUEUE', note: 'all, after each callback' },
    {
      id: 'pool',
      title: 'THREAD POOL',
      note: `${beat.pool.threads} threads, ${beat.pool.jobs.length} at work`,
    },
    { id: 'loop', title: 'EVENT LOOP' },
  ];

  const waiting = [
    ...beat.microtasks.map((entry) => ({ entry, card: at.cards.microtasks, place: 'microtasks' })),
    ...LOOP_PHASES.flatMap((phase) =>
      beat[phase].map((entry) => ({ entry, card: at.columns[phase].card, place: phase }))
    ),
  ];

  return (
    <svg
      viewBox={`0 0 ${at.width} ${at.height}`}
      className="h-full w-full"
      role="img"
      aria-label={describe(beat)}
    >
      <style>{STACK_CSS + EVENT_LOOP_CSS}</style>

      {REGIONS.map(({ id, title, note }) => (
        <g key={id} data-viz-region={id}>
          <RegionPanel at={at.regions[id]} title={title} palette={P} letterSpacing={1} />
          {SHOT_REGIONS[beat.shot].includes(id) && (
            <RegionEmphasis at={at.regions[id]} palette={P} />
          )}
          {note && (
            <text
              x={at.regions[id].labelX}
              y={at.regions[id].noteY}
              fontSize={12}
              fill={P.region.note}
            >
              {note}
            </text>
          )}
        </g>
      ))}
      <text
        x={at.state.x}
        y={at.state.y}
        fontSize={12}
        fontWeight={700}
        textAnchor="end"
        fill={focused('loop') ? P.text.onFocus : P.text.secondary}
        data-viz-loop-state
      >
        {loopWord(beat)}
      </text>
      <PhaseColumns at={at} beat={beat} />

      {/* What runs */}
      {running(beat) === undefined && <EmptyWord x={stack.labelX} card={at.cards.microtasks} />}
      <StackFrames
        frames={beat.frames}
        boxes={stackBoxes(beat.frames, at.stackFloor, stack.w, stack.x)}
        palette={P}
        focused={focused}
        extra={(_, b) =>
          from && (
            <g data-viz-running={from}>
              <EdgeTag
                right={b.x + b.w}
                top={b.y}
                text={FRAME_TAG[from].text}
                fill={FRAME_TAG[from].colors.fill}
                stroke={FRAME_TAG[from].colors.stroke}
                textFill={P.text.primary}
                size={TAG_SIZE}
              />
            </g>
          )
        }
      />

      {/* What waits */}
      {beat.microtasks.length === 0 && (
        <EmptyWord x={microtasks.labelX} card={at.cards.microtasks} />
      )}
      {job ? (
        <g transform={`translate(${at.cards.pool.x} ${at.cards.pool.y})`} data-viz-job={job.id}>
          <g className={enter}>
            <CallbackCard
              width={at.cards.pool.w}
              label={job.label}
              note={`then ${job.callback.label}`}
              colors={P.poolJob}
              focused={focused(job.id)}
              noteFocused={focused(job.callback.id)}
              tag="HASHING"
              tagSize={TAG_SIZE}
              palette={P}
            />
          </g>
        </g>
      ) : (
        <EmptyWord x={at.cards.pool.x + 8} card={at.cards.pool} text="no job" />
      )}
      {waiting.map(({ entry, card, place }) => (
        <g
          key={entry.id}
          transform={`translate(${card.x} ${card.y})`}
          data-viz-entry={entry.id}
          data-viz-in={place}
          data-viz-due={entry.due}
        >
          <g className={enter}>
            <CallbackCard
              width={card.w}
              label={entry.label}
              note={
                entry.delay === undefined ? entry.source : `${entry.source} · ${entry.delay} ms`
              }
              colors={ENTRY_COLORS[entry.source]}
              focused={focused(entry.id)}
              // Until its delay is over, a timer cannot run even when its phase comes.
              dashed={entry.source === 'timeout' && !entry.due}
              tag={entry.due ? 'DUE' : undefined}
              tagSize={TAG_SIZE}
              palette={P}
            />
          </g>
        </g>
      ))}

      {/* Where the loop is */}
      {beat.loop.at !== 'before' && beat.loop.at !== 'ended' && (
        <g
          className={reducedMotion ? undefined : 'el-move'}
          style={{
            transform: `translate(${at.columns[beat.loop.at].marker.x}px, ${at.columns[beat.loop.at].marker.y}px)`,
          }}
          data-viz-marker={beat.loop.at}
        >
          <g className={enter}>
            <LoopMarker asleep={beat.loop.asleep} focused={focused('loop')} />
          </g>
        </g>
      )}
    </svg>
  );
};

export default TheTimerIsAlreadyDue2D;
