import React from 'react';
import { useReducedMotion } from '../../../../../shared/hooks/useReducedMotion';
import {
  TIER_NAME,
  isFocused,
  isOld,
  secondsLeft,
  type StoryBeat,
} from '../../../utils/doesEveryRequestReachTheDatabaseStory';
import { useStoryMotion } from '../doesEveryRequestReachTheDatabaseMotion';
import {
  COLORS,
  FONT,
  LAYOUTS,
  LINE,
  MONO_CHAR,
  drawBeat,
  type LinkDrawing,
  type Orientation,
  type Point,
  type TierBox,
} from './doesEveryRequestReachTheDatabaseGeometry';

interface DoesEveryRequestReachTheDatabase2DProps {
  beat: StoryBeat;
  /** `portrait` is the phone's layout; the section decides, the view never looks. */
  orientation?: Orientation;
}

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const RADIUS = 6;
const HEAD = { long: 9, wide: 5 };

/** What the drawing shows, in words. */
function describeBeat(beat: StoryBeat): string {
  const [entry] = beat.cache;
  const hops = beat.hops.map(
    ({ from, to, text }, i) => `${i + 1}, ${TIER_NAME[from]} to ${TIER_NAME[to]}: ${text}`
  );
  return [
    `Request through the tiers: ${beat.title}.`,
    `Time: ${beat.time} seconds.`,
    hops.length ? `Messages: ${hops.join('; ')}.` : 'No messages yet.',
    entry
      ? `Shared cache: price ${entry.price}, ${secondsLeft(beat, entry)} seconds left${isOld(beat) ? ', old' : ''}.`
      : 'Shared cache: empty.',
    `Database: price ${beat.database.price}, reads so far: ${beat.reads}.`,
  ].join(' ');
}

const Text: React.FC<{
  at: Point;
  text: string;
  name?: string;
  fill?: string;
  bold?: boolean;
}> = ({ at: { x, y }, text, name, fill = COLORS.ink, bold }) => (
  <text
    data-text={name}
    x={x}
    y={y}
    fontSize={FONT}
    fontWeight={bold ? 700 : undefined}
    fontFamily={MONO}
    fill={fill}
  >
    {text}
  </text>
);

/** The box of a tier. A field in focus stands on a pad; an old entry has a red outline. */
const Tier: React.FC<{ box: TierBox; beat: StoryBeat; old: boolean; countedNow: boolean }> = ({
  box: { tier, x, y, w, h, lines },
  beat,
  old,
  countedNow,
}) => {
  const focused = isFocused(beat, tier);
  const fields = [...new Set(lines.flatMap(({ field }) => (field ? [field] : [])))];
  return (
    <g data-viz-label data-tier={tier} data-focused={focused}>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={RADIUS}
        fill={COLORS.box}
        stroke={focused ? COLORS.focus : COLORS.border}
        strokeWidth={focused ? 3 : 1.5}
      />
      {fields.map((field) => {
        const own = lines.filter((line) => line.field === field);
        const isPad = isFocused(beat, field);
        const isRed = old && field === 'cache.entry';
        if (!isPad && !isRed) return null;
        return (
          <rect
            key={field}
            data-field={field}
            data-old={isRed}
            x={own[0].x - 5}
            y={own[0].y - 12}
            width={Math.max(...own.map(({ text }) => text.length)) * MONO_CHAR + 10}
            height={own.length * LINE}
            rx={3}
            fill={isPad ? COLORS.focusPad : 'none'}
            stroke={isRed ? COLORS.old : COLORS.focus}
            strokeWidth={isRed ? 2 : 1.25}
          />
        );
      })}
      {lines.map((line, i) => (
        <Text
          key={i}
          at={line}
          text={line.text}
          name={i === 0 ? 'name' : 'state'}
          bold={i === 0 || (countedNow && line.field === 'database.reads')}
          fill={
            old && line.field === 'cache.entry'
              ? COLORS.old
              : i === 0 || line.field
                ? COLORS.ink
                : COLORS.inkSoft
          }
        />
      ))}
    </g>
  );
};

/** An arrowhead with its tip at `tip`, pointing away from `from`. */
const Head: React.FC<{ from: Point; tip: Point; color: string; end: string }> = ({
  from,
  tip,
  color,
  end,
}) => {
  const length = Math.hypot(tip.x - from.x, tip.y - from.y);
  const [dx, dy] = [(tip.x - from.x) / length, (tip.y - from.y) / length];
  const [bx, by] = [tip.x - dx * HEAD.long, tip.y - dy * HEAD.long];
  return (
    <path
      data-head={end}
      d={`M ${tip.x} ${tip.y} L ${bx - dy * HEAD.wide} ${by + dx * HEAD.wide} L ${bx + dy * HEAD.wide} ${by - dx * HEAD.wide} Z`}
      fill={color}
    />
  );
};

const LinkLine: React.FC<{ link: LinkDrawing }> = ({ link: { id, from, to, state, arrived } }) => {
  const color =
    state === 'idle'
      ? COLORS.border
      : state === 'waiting'
        ? COLORS.waiting
        : arrived.lower && arrived.upper
          ? COLORS.both
          : arrived.lower
            ? COLORS.request
            : COLORS.answer;
  return (
    <g data-link={id} data-state={state}>
      <path
        d={`M ${from.x} ${from.y} L ${to.x} ${to.y}`}
        stroke={color}
        strokeWidth={state === 'idle' ? 1.25 : 3}
      />
      {arrived.lower && <Head from={from} tip={to} color={COLORS.request} end="lower" />}
      {arrived.upper && <Head from={to} tip={from} color={COLORS.answer} end="upper" />}
    </g>
  );
};

/** The six tiers, what each of them holds, and the messages of the beat between them. */
const DoesEveryRequestReachTheDatabase2D: React.FC<DoesEveryRequestReachTheDatabase2DProps> = ({
  beat,
  orientation = 'landscape',
}) => {
  const reducedMotion = useReducedMotion();
  const { state, shown } = useStoryMotion(beat, reducedMotion);
  const at = drawBeat(beat, orientation, state, shown);
  const { width, height } = LAYOUTS[orientation].view;
  const enter = reducedMotion ? undefined : 'drd-enter';
  // Idle lines first: a used one stands on top where they cross
  const links = [...at.links].sort(
    (a, b) => Number(a.state !== 'idle') - Number(b.state !== 'idle')
  );
  const countedNow = beat.hops
    .slice(0, shown)
    .some(({ op, kind }) => op === 'read' && kind === 'request');

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="h-full w-full"
      role="img"
      aria-label={describeBeat(beat)}
    >
      <style>{`
        .drd-enter { animation: drd-fade 180ms ease-out both; }
        @keyframes drd-fade { from { opacity: 0; } to { opacity: 1; } }
        @media (prefers-reduced-motion: reduce) { .drd-enter { animation: none; } }
      `}</style>

      <Text at={at.time} text={at.time.text} name="time" fill={COLORS.inkSoft} bold />

      {links.map((link) => (
        <LinkLine key={link.id} link={link} />
      ))}

      {at.tiers.map((box) => (
        <Tier key={box.tier} box={box} beat={beat} old={isOld(state)} countedNow={countedNow} />
      ))}

      {at.links.map(
        ({ id, label }) =>
          label && (
            // Another beat's label on the same link is another label
            <g key={`${beat.id} ${id}`} data-viz-label data-label={id} className={enter}>
              <rect
                x={label.x}
                y={label.y}
                width={label.w}
                height={label.h}
                rx={4}
                fill={COLORS.plate}
                stroke={COLORS.border}
                strokeWidth={1}
              />
              {label.lines.map(({ hop, text, x, y }) => (
                <g key={hop.n} data-hop={hop.n} className={enter}>
                  <Text at={{ x, y }} text={text} fill={COLORS[hop.kind]} bold />
                </g>
              ))}
            </g>
          )
      )}
    </svg>
  );
};

export default DoesEveryRequestReachTheDatabase2D;
