import React from 'react';
import { useReducedMotion } from '../../../../../shared/hooks/useReducedMotion';
import { MONO } from '../../../../../shared/components/viz/stackheap/stackGeometry';
import {
  boxText,
  runningSearches,
  stopReason,
  type StoryBeat,
} from '../../../utils/theBoxIsEmptyStory';
import {
  BAND_HALF,
  BOX_H,
  COLORS,
  NOW_Y,
  TEXT_SIZE,
  drawingOf,
  quoted,
  type Orientation,
} from './theBoxIsEmptyGeometry';

/** New things fade in, in place. The band and the strokes that end at `now` move with the time. */
const CSS = `
  @keyframes tb-fade { from { opacity: 0; } to { opacity: 1; } }
  .tb-enter { animation: tb-fade 450ms ease-out both; }
  .tb-time { transition: transform 500ms ease-in-out; }
  @media (prefers-reduced-motion: reduce) {
    .tb-enter { animation: none; }
    .tb-time { transition: none; }
  }
`;

/** The lines that a value can stand on. The searches draw their own strokes. */
const TIME_LINES = ['typed', 'mapped', 'filtered', 'output'] as const;

/** What the drawing shows, in words. */
function describe(beat: StoryBeat): string {
  const running = new Set(runningSearches(beat));
  const out = beat.values.filter((v) => v.line === 'output');
  return [
    `Time lines: ${beat.title}`,
    `${beat.now} ms`,
    `The search box holds ${boxText(beat) ? quoted(boxText(beat)) : 'nothing'}`,
    ...beat.filteredOut.map(
      (s) => `filter stopped the text at ${s.at} ms: ${stopReason(s.text).replace(/, .*/, '')}`
    ),
    ...beat.searches.map((s) =>
      running.has(s)
        ? `The search for ${s.term} runs and is due at ${s.dueAt} ms`
        : `The search for ${s.term} was ${s.end!.reason} at ${s.end!.at} ms`
    ),
    out.length
      ? `The output has ${out.map((v) => quoted(v.text)).join(', ')} and is open`
      : 'The output is empty and open',
  ].join('. ');
}

export interface TheBoxIsEmpty2DProps {
  beat: StoryBeat;
  orientation: Orientation;
}

/** One line per step of the chain, with the time from left to right. */
const TheBoxIsEmpty2D: React.FC<TheBoxIsEmpty2DProps> = ({ beat, orientation }) => {
  const reducedMotion = useReducedMotion();
  const enter = reducedMotion ? undefined : 'tb-enter';
  const time = reducedMotion ? undefined : 'tb-time';
  const { layout, now, texts, boxes, crosses, searches, links, frames } = drawingOf(
    beat,
    orientation
  );

  /** A stroke that grows with the time: one unit long, stretched to its length. */
  const stroke = (from: number, to: number, y: number, color: string, width: number) => (
    <line
      className={time}
      x2={1}
      stroke={color}
      strokeWidth={width}
      style={{ transform: `translate(${from}px, ${y}px) scale(${to - from}, 1)` }}
    />
  );

  return (
    <svg
      role="img"
      aria-label={describe(beat)}
      viewBox={`0 0 ${layout.width} ${layout.height}`}
      className="block h-full w-full"
      preserveAspectRatio="xMidYMid meet"
    >
      <style>{CSS}</style>

      <g className={time} style={{ transform: `translate(${now}px, 0px)` }} data-viz-now>
        <rect
          x={-BAND_HALF}
          y={2}
          width={2 * BAND_HALF}
          height={layout.height - 6}
          rx={6}
          fill={COLORS.band}
        />
        <text y={NOW_Y} fontSize={TEXT_SIZE} fontWeight={700} textAnchor="middle" fill={COLORS.now}>
          now
        </text>
      </g>

      {TIME_LINES.map((line) => (
        <g key={line} data-viz-line={line}>
          {stroke(layout.x0, now, layout.y[line], COLORS.quiet, 1.5)}
        </g>
      ))}

      {links.map(({ key, x, from, to }) => (
        <line
          key={key}
          className={enter}
          data-viz-link={key}
          x1={x}
          x2={x}
          y1={from}
          y2={to}
          stroke={COLORS.quiet}
          strokeWidth={1}
        />
      ))}

      {frames.map(({ key, ...rect }) => (
        <rect
          key={key}
          className={enter}
          data-viz-focus={key}
          {...rect}
          rx={7}
          fill="none"
          stroke={COLORS.focus}
          strokeWidth={2}
        />
      ))}

      {searches.map((s) => (
        <g key={s.id} className={enter} data-viz-search={s.id}>
          {s.due !== undefined && (
            <line
              data-viz-due
              x1={s.to}
              x2={s.due}
              y1={s.y}
              y2={s.y}
              stroke={s.color}
              strokeWidth={2}
              strokeDasharray="4 4"
            />
          )}
          {stroke(s.from, s.to, s.y, s.color, 3)}
          <circle cx={s.from} cy={s.y} r={4} fill={s.color} />
          {s.stoppedAt !== undefined && (
            <line
              className={enter}
              data-viz-cut
              x1={s.stoppedAt}
              x2={s.stoppedAt}
              y1={s.y - 8}
              y2={s.y + 8}
              stroke={COLORS.stopped}
              strokeWidth={3}
            />
          )}
        </g>
      ))}

      {boxes.map((box) => (
        <g key={box.id} className={enter} data-viz-box={box.id}>
          <rect
            x={box.x - box.width / 2}
            y={box.y - BOX_H / 2}
            width={box.width}
            height={BOX_H}
            rx={5}
            fill={box.colors.fill}
            stroke={box.focused ? COLORS.focus : box.colors.line}
            strokeWidth={box.focused ? 2 : 1}
          />
          <text
            x={box.x}
            y={box.y + 4}
            fontSize={TEXT_SIZE}
            fontFamily={MONO}
            textAnchor="middle"
            fill={box.colors.text}
          >
            {box.text}
          </text>
        </g>
      ))}

      {crosses.map(({ id, x, y, focused }) => (
        <g key={id} className={enter} data-viz-cross={id}>
          <path
            d={`M${x - 5} ${y - 5}l10 10m0 -10l-10 10`}
            stroke={COLORS.stopped}
            strokeWidth={2.5}
            fill="none"
          />
          {focused && (
            <circle cx={x} cy={y} r={9} fill="none" stroke={COLORS.focus} strokeWidth={2} />
          )}
        </g>
      ))}

      {texts.map(({ key, x, y, anchor, text, code, color, bold }) => (
        <text
          key={key}
          className={enter}
          data-viz-text={key}
          x={x}
          y={y}
          fontSize={TEXT_SIZE}
          fontWeight={bold ? 700 : undefined}
          textAnchor={anchor}
          fill={color}
        >
          {text}
          {code !== undefined && <tspan fontFamily={MONO}>{code}</tspan>}
        </text>
      ))}
    </svg>
  );
};

export default TheBoxIsEmpty2D;
