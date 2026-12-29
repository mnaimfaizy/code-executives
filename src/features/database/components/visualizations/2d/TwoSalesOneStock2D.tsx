import React from 'react';
import { useReducedMotion } from '../../../../../shared/hooks/useReducedMotion';
import {
  STATE_WORD,
  WORKERS,
  expected,
  holdsText,
  isFocused,
  replyText,
  type ScenarioBeat,
  type ShotId,
} from '../../../utils/twoSalesOneStockScenario';
import {
  COLORS,
  drawBeat,
  type Orientation,
  type Region,
  type TextLine,
} from './twoSalesOneStockGeometry';

interface TwoSalesOneStock2DProps {
  beat: ScenarioBeat;
  /** `portrait` is the phone's layout; the section decides, the view never looks. */
  orientation?: Orientation;
}

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const RADIUS = 7;
const HEADING_H = 21;

/** The regions that a shot is about: they get the heavier outline. */
const IN_SHOT: Record<ShotId, Region['id'][]> = {
  overview: ['w1', 'db', 'w2'],
  first: ['w1', 'db'],
  second: ['w2', 'db'],
};

/** What the drawing shows, in words. */
function describeBeat(beat: ScenarioBeat): string {
  const { workers, stock } = beat;
  const nameOf = (id: string) => `worker ${id.replace('w', '')}`;
  return [
    `Two workers and PostgreSQL: ${beat.title}.`,
    ...WORKERS.map((id) => {
      const { state, level } = workers[id];
      const reply = replyText(beat, id);
      return `${nameOf(id).replace('w', 'W')}: ${STATE_WORD[state]}${
        level ? ` at ${level}` : ''
      }, holds ${holdsText(beat, id)}${reply ? `, last reply: ${reply.replace(/ +/g, ' ')}` : ''}.`;
    }),
    `Committed stock: ${stock.committed}.`,
    stock.uncommitted
      ? `Not committed: ${stock.uncommitted.qty}, by ${nameOf(stock.uncommitted.by)}.`
      : 'No change is waiting for a commit.',
    stock.lockedBy ? `The row is locked by ${nameOf(stock.lockedBy)}.` : 'The row is not locked.',
    `It should end at ${expected()}.`,
  ].join(' ');
}

const Line: React.FC<{ line: TextLine; fill: string; bold?: boolean }> = ({ line, fill, bold }) => (
  <text
    x={line.x}
    y={line.y}
    fontSize={line.size}
    fontWeight={bold ? 700 : undefined}
    fontFamily={MONO}
    textAnchor={line.anchor}
    fill={fill}
    // An error has two spaces after its first word
    style={{ whiteSpace: 'pre' }}
  >
    {line.text}
  </text>
);

/** The band behind a region's name: round above, straight below. */
const headingBand = ({ x, y, w }: Region) =>
  `M ${x} ${y + HEADING_H} L ${x} ${y + RADIUS} C ${x} ${y + 3} ${x + 3} ${y} ${x + RADIUS} ${y} L ${x + w - RADIUS} ${y} C ${x + w - 3} ${y} ${x + w} ${y + 3} ${x + w} ${y + RADIUS} L ${x + w} ${y + HEADING_H} Z`;

const RegionView: React.FC<{ region: Region; beat: ScenarioBeat; motion: boolean }> = ({
  region,
  beat,
  motion,
}) => {
  const { id, x, y, w, h, name, headings, facts } = region;
  const state = id === 'db' ? undefined : beat.workers[id].state;
  const base = id === 'db' ? COLORS.db : COLORS.worker;
  const stroke =
    state === 'error' ? COLORS.error.stroke : state === 'waiting' ? COLORS.focus : base.stroke;
  const heading =
    state === 'error' ? COLORS.error.heading : state === 'waiting' ? COLORS.framed : base.heading;
  const nameInk =
    state === 'error' ? COLORS.error.ink : state === 'waiting' ? COLORS.onFocus : base.name;
  const inShot = IN_SHOT[beat.shot].includes(id);
  return (
    <g data-viz-label data-region={id} data-state={state} data-in-shot={inShot}>
      <rect x={x} y={y} width={w} height={h} rx={RADIUS} fill={base.fill} />
      <path d={headingBand(region)} fill={heading} />
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={RADIUS}
        fill="none"
        stroke={stroke}
        strokeWidth={inShot ? 2.5 : 1.25}
        strokeDasharray={state === 'waiting' ? '7 4' : undefined}
      />
      <Line line={name} fill={nameInk} bold />
      {headings.map((line) => (
        <Line key={line.text} line={line} fill={COLORS.inkSoft} />
      ))}
      {facts.map(({ id: factId, lines, frame }) => {
        const focused = isFocused(beat, factId);
        const isState = factId.endsWith('.state');
        return (
          <g key={factId} data-fact={factId} data-focused={focused}>
            {focused && (
              <rect
                // Fades in again on each beat that puts it in focus
                key={beat.id}
                className={motion ? 'tso-focus' : ''}
                x={frame.x}
                y={frame.y}
                width={frame.w}
                height={frame.h}
                rx={4}
                fill={COLORS.framed}
                stroke={COLORS.focus}
                strokeWidth={1.25}
              />
            )}
            {lines.map((line, i) => (
              <Line
                key={i}
                line={line}
                fill={focused ? COLORS.onFocus : isState ? nameInk : COLORS.ink}
                bold={focused || isState || line.size > 12}
              />
            ))}
          </g>
        );
      })}
    </g>
  );
};

/** Both workers with what they sent and hold, and the one row between them. */
const TwoSalesOneStock2D: React.FC<TwoSalesOneStock2DProps> = ({
  beat,
  orientation = 'landscape',
}) => {
  const motion = !useReducedMotion();
  const { view, regions, waits } = drawBeat(beat, orientation);
  return (
    <svg
      viewBox={`0 0 ${view.width} ${view.height}`}
      className="h-full w-full"
      role="img"
      aria-label={describeBeat(beat)}
    >
      <style>{`
        .tso-focus { animation: tso-fade 400ms ease-out both; }
        @keyframes tso-fade { from { opacity: 0; } to { opacity: 1; } }
        @media (prefers-reduced-motion: reduce) { .tso-focus { animation: none; } }
      `}</style>
      {regions.map((region) => (
        <RegionView key={region.id} region={region} beat={beat} motion={motion} />
      ))}
      {waits.map(({ worker, from, to }) => {
        const [dx, dy] = [Math.sign(to.x - from.x), Math.sign(to.y - from.y)];
        const base = { x: to.x - dx * 8, y: to.y - dy * 8 };
        return (
          <g key={worker} data-waits={worker}>
            <line
              x1={from.x}
              y1={from.y}
              x2={base.x}
              y2={base.y}
              stroke={COLORS.focus}
              strokeWidth={3}
            />
            <path
              d={`M ${to.x} ${to.y} L ${base.x - dy * 6} ${base.y - dx * 6} L ${base.x + dy * 6} ${base.y + dx * 6} Z`}
              fill={COLORS.focus}
            />
          </g>
        );
      })}
    </svg>
  );
};

export default TwoSalesOneStock2D;
