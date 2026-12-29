import React, { useId } from 'react';
import {
  COMMITS,
  REGION_IDS,
  STORY_BEATS,
  changedBy,
  gained,
  isFocused,
  rateOn,
  tagFor,
  transferText,
  type CommitCard,
  type RegionId,
  type ShotId,
  type StoryBeat,
} from '../../../utils/whyTheBadCommitComesBackStory';
import {
  ARROW,
  CROSS,
  REF_TEXT,
  cardBox,
  labelBox,
  messageLines,
  parentArrow,
  rowBox,
  transferLine,
  viewOf,
  type Orientation,
  type RefName,
} from './whyTheBadCommitComesBackGeometry';

interface WhyTheBadCommitComesBack2DProps {
  beat: StoryBeat;
  /** `portrait` makes the cards narrower and higher, for a phone. The section decides. */
  orientation?: Orientation;
}

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const FOCUS = '#f59e0b'; // amber-500
const LINK = '#64748b'; // slate-500
const MOVE = '#c2410c'; // orange-700
const STOPPED = '#475569'; // slate-600, beside the cross
const REJECTED = '#be123c'; // rose-700

const NAME: Record<RegionId, string> = {
  you: 'Your copy',
  server: 'The server',
  ben: "Ben's copy",
};

/** The rows a shot keeps in frame. All three always show, so a shot only sets the outline. */
const IN_SHOT: Record<ShotId, RegionId[]> = {
  overview: [],
  you: ['you'],
  'you-server': ['you', 'server'],
  ben: ['ben'],
  'server-ben': ['server', 'ben'],
};

const describe = (beat: StoryBeat) =>
  REGION_IDS.map(
    (id) =>
      `${NAME[id]}: main is at ${COMMITS[beat.regions[id].refs.main].message}, ${rateOn(beat, id)}.`
  ).join(' ');

const CommitView: React.FC<{ card: CommitCard; orientation: Orientation; focused: boolean }> = ({
  card,
  orientation,
  focused,
}) => {
  const b = cardBox(orientation, card.cell);
  const { gitId } = COMMITS[card.commit];
  const bad = card.commit === 'bad';
  const faded = card.state === 'reflog';
  const tag = tagFor(card);
  const cx = b.x + b.w / 2;
  return (
    <>
      <rect
        className="bc-shape"
        x={b.x}
        y={b.y}
        width={b.w}
        height={b.h}
        rx={7}
        fill={faded ? '#f8fafc' : bad ? '#ffe4e6' : '#ffffff'}
        stroke={focused ? FOCUS : faded ? '#94a3b8' : bad ? '#e11d48' : '#f97316'}
        strokeWidth={focused ? 3 : 1.5}
        strokeDasharray={faded ? '5 3' : undefined}
      />
      <text
        x={cx}
        y={b.y + 16}
        textAnchor="middle"
        fontSize={12}
        fontWeight={700}
        fontFamily={MONO}
        className={faded ? 'fill-slate-600' : bad ? 'fill-rose-800' : 'fill-orange-800'}
      >
        {bad ? `${gitId} bad` : gitId}
      </text>
      {messageLines(orientation, card.commit).map((line, i) => (
        <text
          key={line}
          x={cx}
          y={b.y + 32 + i * 15}
          textAnchor="middle"
          fontSize={12}
          className={faded ? 'fill-slate-600' : 'fill-slate-900'}
        >
          {line}
        </text>
      ))}
      {tag && (
        <text
          data-tag={card.id}
          x={cx}
          y={b.y + b.h + 14}
          textAnchor="middle"
          fontSize={12}
          fontWeight={700}
          className="fill-slate-600"
        >
          {tag}
        </text>
      )}
    </>
  );
};

const WhyTheBadCommitComesBack2D: React.FC<WhyTheBadCommitComesBack2DProps> = ({
  beat,
  orientation = 'landscape',
}) => {
  const uid = useId();
  const markerId = (kind: string) => `bc-${kind}-${uid}`;
  const view = viewOf(orientation);
  const inShot = IN_SHOT[beat.shot];
  const index = STORY_BEATS.findIndex((b) => b.id === beat.id);
  const previous = index > 0 ? STORY_BEATS[index - 1] : undefined;

  return (
    <svg
      viewBox={`0 0 ${view.width} ${view.height}`}
      className="block h-full w-full"
      role="img"
      aria-label={`Why the bad commit comes back: ${beat.title}. ${describe(beat)}`}
    >
      <style>{`
        .bc-shape { transition: fill 500ms, stroke 300ms, stroke-width 300ms; }
        .bc-label { transition: transform 600ms ease-in-out; }
        .bc-enter { animation: bc-fade 400ms ease-out both; }
        .bc-leave { animation: bc-leave 700ms ease-in both; }
        @keyframes bc-fade { from { opacity: 0; } to { opacity: 1; } }
        @keyframes bc-leave { from { opacity: 1; } to { opacity: 0; } }
        @media (prefers-reduced-motion: reduce) {
          .bc-shape, .bc-label { transition: none; }
          .bc-enter { animation: none; }
          .bc-leave { display: none; }
        }
      `}</style>
      <defs>
        {[
          ['link', LINK],
          ['move', MOVE],
          ['stopped', STOPPED],
        ].map(([kind, color]) => (
          <marker
            key={kind}
            id={markerId(kind)}
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth={ARROW.head}
            markerHeight={ARROW.head}
            orient="auto"
          >
            <path d="M 0 0 L 10 5 L 0 10 z" fill={color} />
          </marker>
        ))}
      </defs>

      {REGION_IDS.map((id) => {
        const region = beat.regions[id];
        const row = rowBox(orientation, id);
        const got = gained(index, id);
        const gone = (previous?.regions[id].commits ?? []).filter(
          (c) => !region.commits.some((now) => now.id === c.id)
        );
        const heavy = inShot.includes(id);
        const rate = `discount.js: ${rateOn(beat, id)}`;
        const rateW = rate.length * 7.25 + 8;
        const right = row.x + row.w - 7;
        return (
          <g key={id} data-region={id}>
            <rect
              className="bc-shape"
              x={row.x}
              y={row.y}
              width={row.w}
              height={row.h}
              rx={10}
              fill={id === 'server' ? '#f1f5f9' : '#fff7ed'}
              stroke={heavy ? '#ea580c' : id === 'server' ? '#cbd5e1' : '#fed7aa'}
              strokeWidth={heavy ? 2.5 : 1}
            />
            <g data-viz-label>
              <text
                x={row.x + 7}
                y={row.y + 15}
                fontSize={12}
                fontWeight={700}
                className="fill-slate-900"
              >
                {NAME[id]}
              </text>
              {beat.actor === id && (
                <g data-actor={id}>
                  <rect
                    x={row.x + 78}
                    y={row.y + 3}
                    width={62}
                    height={16}
                    rx={8}
                    fill="#fef3c7"
                    stroke={FOCUS}
                  />
                  <text
                    x={row.x + 109}
                    y={row.y + 15}
                    textAnchor="middle"
                    fontSize={12}
                    className="fill-amber-900"
                  >
                    runs this
                  </text>
                </g>
              )}
              {isFocused(beat, `${id}.rate`) && (
                <rect
                  x={right + 4 - rateW}
                  y={row.y + 3}
                  width={rateW}
                  height={16}
                  rx={4}
                  fill="#fde68a"
                />
              )}
              <text
                data-rate={id}
                x={right}
                y={row.y + 15}
                textAnchor="end"
                fontSize={12}
                fontFamily={MONO}
                className="fill-slate-800"
              >
                {rate}
              </text>
            </g>

            {region.commits.map((card) => {
              const { parent } = COMMITS[card.commit];
              const to = parent && region.commits.find((c) => c.commit === parent);
              if (!to) return null;
              const a = parentArrow(orientation, card.cell, to.cell);
              return (
                <line
                  key={card.id}
                  data-parent={card.id}
                  className="bc-enter"
                  x1={a.x1}
                  y1={a.y}
                  x2={a.x2}
                  y2={a.y}
                  stroke={LINK}
                  strokeWidth={1.75}
                  strokeDasharray={card.state === 'reflog' ? '3 2' : undefined}
                  markerEnd={`url(#${markerId('link')})`}
                />
              );
            })}

            {/* What this command took out of the row */}
            {gone.map((card) => (
              <g
                key={`gone:${beat.id}:${card.id}`}
                aria-hidden
                data-gone={card.id}
                className="bc-leave"
              >
                <CommitView card={card} orientation={orientation} focused={false} />
              </g>
            ))}

            {region.commits.map((card) => (
              <g
                key={card.id}
                data-viz-label
                data-commit={card.id}
                data-state={card.state}
                className="bc-enter"
                style={{ animationDelay: `${Math.max(0, got.indexOf(card.commit)) * 350}ms` }}
              >
                <CommitView
                  card={card}
                  orientation={orientation}
                  focused={isFocused(beat, card.id)}
                />
              </g>
            ))}

            {(['main', 'originMain'] as RefName[]).map((ref) => {
              const b = labelBox(orientation, region, ref);
              if (!b) return null;
              const focused = isFocused(beat, `${id}.${ref}`);
              const isMain = ref === 'main';
              return (
                <g
                  key={ref}
                  data-viz-label
                  data-ref={`${id}.${ref}`}
                  className="bc-label"
                  style={{ transform: `translate(${b.x}px, ${b.y}px)` }}
                >
                  <rect
                    className="bc-shape"
                    width={b.w}
                    height={b.h}
                    rx={5}
                    fill={isMain ? '#9a3412' : '#e0f2fe'}
                    stroke={focused ? FOCUS : isMain ? '#9a3412' : '#0284c7'}
                    strokeWidth={focused ? 3 : 1}
                  />
                  <text
                    x={b.w / 2}
                    y={13}
                    textAnchor="middle"
                    fontSize={12}
                    fontWeight={700}
                    className={isMain ? 'fill-white' : 'fill-sky-800'}
                  >
                    {REF_TEXT[ref]}
                  </text>
                </g>
              );
            })}
          </g>
        );
      })}

      <TransferLine beat={beat} index={index} orientation={orientation} markerId={markerId} />
    </svg>
  );
};

/** Between two rows: an arrow to the row that the push or pull changes, and what it did. */
const TransferLine: React.FC<{
  beat: StoryBeat;
  index: number;
  orientation: Orientation;
  markerId: (kind: string) => string;
}> = ({ beat, index, orientation, markerId }) => {
  const { transfer } = beat;
  if (!transfer) return null;
  const line = transferLine(orientation, transfer.clone);
  const target = changedBy(transfer);
  // The server is below you and above Ben.
  const down = transfer.clone === 'you' ? target === 'server' : target === 'ben';
  const [y1, y2] = down ? [line.top + 3, line.bottom - 3] : [line.bottom - 3, line.top + 3];
  const middle = (line.top + line.bottom) / 2;
  const x = line.arrowX;
  return (
    <g key={beat.id} data-viz-label data-transfer={down ? 'down' : 'up'} className="bc-enter">
      <line
        x1={x}
        y1={y1}
        x2={x}
        y2={y2}
        stroke={transfer.rejected ? STOPPED : MOVE}
        strokeWidth={ARROW.width}
        markerEnd={`url(#${markerId(transfer.rejected ? 'stopped' : 'move')})`}
      />
      {transfer.rejected && (
        <path
          data-rejected
          d={`M ${line.crossX - CROSS} ${middle - CROSS} l ${2 * CROSS} ${2 * CROSS} m 0 ${-2 * CROSS} l ${-2 * CROSS} ${2 * CROSS}`}
          stroke={REJECTED}
          strokeWidth={2.5}
        />
      )}
      <text
        x={line.textX}
        y={line.textY}
        fontSize={12}
        fontWeight={700}
        className={transfer.rejected ? 'fill-rose-800' : 'fill-orange-800'}
      >
        {transferText(index)}
      </text>
    </g>
  );
};

export default WhyTheBadCommitComesBack2D;
