import React from 'react';
import { useReducedMotion } from '../../../../../../shared/hooks/useReducedMotion';
import { IN_BETWEEN_MS, useInBetween } from '../shared/useInBetween';
import {
  STORY_BEATS,
  calculationText,
  chainOf,
  hasTwoPlacements,
  hashOf,
  isFocused,
  keysOf,
  lengthOf,
  linkOf,
  type StoryBeat,
} from '../../../../utils/whichBucketIsItInNowStory';
import {
  COLORS,
  ENTRY_LINES,
  FONT,
  drawBeat,
  type ArrayDrawing,
  type Arrow,
  type Orientation,
  type TextLine,
} from './whichBucketIsItInNowGeometry';

interface WhichBucketIsItInNow2DProps {
  beat: StoryBeat;
  /** `portrait` is the phone's layout; the section decides, the view never looks. */
  orientation?: Orientation;
}

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

/** What the drawing shows, in words. */
function describeBeat(beat: StoryBeat): string {
  const { arrays } = drawBeat(beat, 'landscape');
  return [
    `Hash table: ${beat.title}.`,
    ...arrays.flatMap(({ id, name, places }) => [
      `${name.text}, ${lengthOf(beat, id)} buckets:`,
      ...places.map(({ oldLink }, bucket) => {
        const holds = oldLink
          ? `leads to ${linkOf(beat, id, String(bucket))}, which has moved`
          : chainOf(beat, id, bucket).join(' to ') || 'null';
        return `bucket ${bucket}: ${holds}${bucket < places.length - 1 ? ',' : '.'}`;
      }),
    ]),
    ...keysOf(beat).map((key) => `${key} has hash code ${hashOf(beat, key)}.`),
    ...(calculationText(beat).length ? [`Calculation: ${calculationText(beat).join(', ')}.`] : []),
  ].join(' ');
}

const Line: React.FC<{ line: TextLine; name: string; fill: string; weight?: number }> = ({
  line,
  name,
  fill,
  weight,
}) => (
  <text
    data-viz-label
    data-text={name}
    x={line.x}
    y={line.y}
    fontSize={FONT}
    fontWeight={weight}
    fontFamily={MONO}
    fill={fill}
  >
    {line.text}
  </text>
);

const BucketColumn: React.FC<{ array: ArrayDrawing; beat: StoryBeat; className: string }> = ({
  array: { id, name, unused, places },
  beat,
  className,
}) => {
  const whole = isFocused(beat, id);
  const colors = unused ? COLORS.unused : { ...COLORS.place, ink: COLORS.ink };
  return (
    <g data-array={id} data-unused={unused} data-focused={whole} className={className}>
      <Line
        line={name}
        name="array-name"
        fill={unused ? COLORS.unused.ink : COLORS.variable}
        weight={700}
      />
      {places.map(({ id: slot, x, y, w, h, number, filled, oldLink }) => {
        const focused = whole || isFocused(beat, slot);
        return (
          <g key={slot} data-viz-label data-place={slot} data-focused={focused}>
            <Line line={number} name="bucket-number" fill={COLORS.inkSoft} />
            <rect
              x={x}
              y={y}
              width={w}
              height={h}
              rx={4}
              fill={colors.fill}
              stroke={focused ? COLORS.focus : colors.stroke}
              strokeWidth={focused ? 3 : 1.5}
              strokeDasharray={unused ? '5 3' : undefined}
            />
            {filled ? (
              <circle
                cx={x + w / 2}
                cy={y + h / 2}
                r={3.5}
                fill={unused ? COLORS.unused.stroke : COLORS.arrow}
              />
            ) : (
              <text
                x={x + w / 2}
                y={y + 22}
                fontSize={FONT}
                fontFamily={MONO}
                textAnchor="middle"
                fill={colors.ink}
              >
                null
              </text>
            )}
            {oldLink && (
              <Line
                line={oldLink}
                name="old-link"
                fill={unused ? COLORS.unused.ink : COLORS.inkSoft}
              />
            )}
          </g>
        );
      })}
    </g>
  );
};

const LinkArrow: React.FC<{ arrow: Arrow; focused: boolean; className: string }> = ({
  arrow: { id, from, to },
  focused,
  className,
}) => {
  const color = focused ? COLORS.focus : COLORS.arrow;
  return (
    <g data-link={id} data-focused={focused} className={className}>
      <line
        x1={from.x}
        y1={from.y}
        x2={to.x - 7}
        y2={to.y}
        stroke={color}
        strokeWidth={focused ? 3 : 1.75}
      />
      <path
        d={`M ${to.x} ${to.y} L ${to.x - 8} ${to.y - 4.5} L ${to.x - 8} ${to.y + 4.5} Z`}
        fill={color}
      />
    </g>
  );
};

/** The table's arrays, the chains, and the calculation that gives a bucket number. */
const WhichBucketIsItInNow2D: React.FC<WhichBucketIsItInNow2DProps> = ({
  beat,
  orientation = 'landscape',
}) => {
  const reducedMotion = useReducedMotion();
  const index = STORY_BEATS.findIndex((b) => b.id === beat.id);
  // Two placements on one beat: the first entry moves, then the second.
  const between = useInBetween(index, hasTwoPlacements, reducedMotion);
  const at = drawBeat(beat, orientation, between);
  const cls = (name: string) => (reducedMotion ? '' : name);

  return (
    <svg
      viewBox={`0 0 ${at.view.width} ${at.view.height}`}
      className="h-full w-full"
      role="img"
      aria-label={describeBeat(beat)}
    >
      <style>{`
        .wbi-move { transition: transform ${IN_BETWEEN_MS - 50}ms ease-in-out; }
        .wbi-enter { animation: wbi-fade 400ms ease-out both; }
        .wbi-link { animation: wbi-fade 200ms ease-out ${IN_BETWEEN_MS - 250}ms both; }
        @keyframes wbi-fade { from { opacity: 0; } to { opacity: 1; } }
        @media (prefers-reduced-motion: reduce) {
          .wbi-move { transition: none; }
          .wbi-enter, .wbi-link { animation: none; }
        }
      `}</style>

      {at.arrays.map((array) => (
        <BucketColumn key={array.id} array={array} beat={beat} className={cls('wbi-enter')} />
      ))}

      {at.arrows.map((arrow) => (
        <LinkArrow
          // A link whose end has moved in the drawing is a new arrow, and appears again
          key={`${arrow.id} ${arrow.to.x} ${arrow.to.y}`}
          arrow={arrow}
          focused={isFocused(beat, arrow.id)}
          className={cls('wbi-link')}
        />
      ))}

      {at.entries.map(({ key, x, y, w, h, lines }) => {
        const focused = isFocused(beat, key);
        return (
          <g
            key={key}
            data-viz-label
            data-entry={key}
            data-focused={focused}
            className={cls('wbi-move')}
            style={{ transform: `translate(${x}px, ${y}px)` }}
          >
            <g className={cls('wbi-enter')}>
              <rect
                width={w}
                height={h}
                rx={6}
                fill={COLORS.entry.fill}
                stroke={focused ? COLORS.focus : COLORS.entry.stroke}
                strokeWidth={focused ? 3 : 1.5}
              />
              {lines.map((text, i) => (
                <text
                  key={i}
                  x={w / 2}
                  y={i === 0 ? ENTRY_LINES.key : ENTRY_LINES.hash}
                  fontSize={FONT}
                  fontWeight={i === 0 ? 700 : undefined}
                  fontFamily={MONO}
                  textAnchor="middle"
                  fill={COLORS.ink}
                >
                  {text}
                </text>
              ))}
            </g>
          </g>
        );
      })}

      {at.calculation.map((line) => (
        <Line
          key={line.text}
          line={line}
          name="calculation"
          fill={beat.calculated.length ? COLORS.onFocus : COLORS.ink}
          weight={700}
        />
      ))}
      {at.digits.map((line) => (
        <Line key={`${line.x} ${line.y}`} line={line} name="digits" fill={COLORS.ink} />
      ))}
    </svg>
  );
};

export default WhichBucketIsItInNow2D;
