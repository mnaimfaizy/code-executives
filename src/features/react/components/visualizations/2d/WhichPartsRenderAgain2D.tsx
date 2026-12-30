import React, { useState } from 'react';
import { useReducedMotion } from '../../../../../shared/hooks/useReducedMotion';
import {
  isFocused,
  partLabel,
  remembered,
  type MadeThing,
  type StoryBeat,
} from '../../../utils/whichPartsRenderAgainStory';
import {
  COLORS,
  FONT,
  LAYOUTS,
  LINES,
  MONO_CHAR,
  PAD,
  THING_NAMES,
  callsText,
  changeText,
  checkText,
  drawBeat,
  type Box,
  type Link,
  type Orientation,
} from './whichPartsRenderAgainGeometry';

interface WhichPartsRenderAgain2DProps {
  beat: StoryBeat;
  /** `portrait` is the phone's layout; the section decides, the view never looks. */
  orientation?: Orientation;
}

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const RADIUS = 6;
const HEAD = 8;

const listOf = (things: MadeThing[]) =>
  things.map(({ kind, call }) => `${THING_NAMES[kind]} of call ${call}`).join(', ');

/** What the drawing shows, in words. */
function describeBeat(beat: StoryBeat): string {
  const kept = remembered(beat);
  return [
    `${partLabel(beat)}. ${beat.title.replaceAll('`', '')}.`,
    `Counter has count ${beat.counter.count} and was ${callsText(beat.counter.calls)}.`,
    `Tips was ${callsText(beat.tips.calls)}.`,
    `Counter made: ${listOf(beat.things)}.`,
    ...(kept.length ? [`Counter remembers: ${listOf(kept)}.`] : []),
    `Is <Tips /> the same element as last time? ${checkText(beat)}.`,
    `Change to the page: ${changeText(beat)}.`,
    `The page shows a button with Clicks: ${beat.page.count}, and the text Tips.`,
  ].join(' ');
}

interface TextProps {
  x: number;
  y: number;
  name: string;
  text: string;
  fill?: string;
  bold?: boolean;
  /** The text is what the beat is about: it stands on a marked ground. */
  focused?: boolean;
}

const Text: React.FC<TextProps> = ({ x, y, name, text, fill, bold, focused }) => (
  <g data-viz-label data-text={name} data-focused={focused}>
    {focused && (
      <rect
        x={x - 4}
        y={y - 12}
        width={text.length * MONO_CHAR + 8}
        height={16}
        rx={3}
        fill={COLORS.marked}
        stroke={COLORS.focus}
        strokeWidth={1.5}
      />
    )}
    <text
      x={x}
      y={y}
      fontSize={FONT}
      fontWeight={bold || focused ? 700 : undefined}
      fontFamily={MONO}
      fill={focused ? COLORS.onFocus : (fill ?? COLORS.ink)}
    >
      {text}
    </text>
  </g>
);

const Frame: React.FC<{
  box: Box;
  colors: { fill: string; stroke: string };
  focused: boolean;
  dashed?: boolean;
}> = ({ box, colors, focused, dashed }) => (
  <rect
    x={box.x}
    y={box.y}
    width={box.w}
    height={box.h}
    rx={RADIUS}
    fill={colors.fill}
    stroke={focused ? COLORS.focus : colors.stroke}
    strokeWidth={focused ? 3 : 1.5}
    strokeDasharray={dashed ? '5 4' : undefined}
  />
);

/** From a container to its content: a line with a head. Its segments are vertical or horizontal. */
const LinkLine: React.FC<{ link: Link }> = ({ link: { points, lit } }) => {
  const to = points[points.length - 1];
  const last = points[points.length - 2];
  const [dx, dy] = [Math.sign(to.x - last.x), Math.sign(to.y - last.y)];
  const base = { x: to.x - dx * HEAD, y: to.y - dy * HEAD };
  const color = lit ? COLORS.focus : COLORS.link;
  return (
    <>
      <path
        d={`M ${[...points.slice(0, -1), base].map(({ x, y }) => `${x} ${y}`).join(' L ')}`}
        fill="none"
        stroke={color}
        strokeWidth={lit ? 3 : 1.75}
      />
      <path
        d={`M ${to.x} ${to.y} L ${base.x - dy * 4.5} ${base.y + dx * 4.5} L ${base.x + dy * 4.5} ${base.y - dx * 4.5} Z`}
        fill={color}
      />
    </>
  );
};

const colorsOf = ({ kind, memory }: MadeThing) => {
  if (memory === 'replaced') return COLORS.replaced;
  return kind === 'function' ? COLORS.function : COLORS.element;
};

const Drawing: React.FC<{ beat: StoryBeat; orientation: Orientation; enter: string }> = ({
  beat,
  orientation,
  enter,
}) => {
  const at = drawBeat(beat, orientation);
  const countFocused = isFocused(beat, 'page.count');
  return (
    <>
      {at.headings.map((heading) => (
        <Text key={heading.text} name="heading" {...heading} fill={COLORS.inkSoft} bold />
      ))}

      {at.links.map((link) => (
        <g key={link.id} data-link={link.id} data-lit={link.lit} className={enter}>
          <LinkLine link={link} />
        </g>
      ))}

      {at.components.map(({ id, lines, ...box }) => (
        <g key={id} data-component={id}>
          <Frame
            box={box}
            colors={COLORS.component}
            focused={isFocused(beat, id) || isFocused(beat, `${id}.calls`)}
          />
          {lines.map((text, i) => (
            <Text
              key={i}
              name={`${id}.${i}`}
              text={text}
              x={box.x + PAD}
              y={box.y + LINES[i]}
              bold={i === 0}
              focused={
                i === lines.indexOf(callsText(beat[id].calls)) && isFocused(beat, `${id}.calls`)
              }
            />
          ))}
        </g>
      ))}

      {at.things.map(({ thing, lines, ...box }) => (
        <g key={thing.id} data-thing={thing.id} data-memory={thing.memory} className={enter}>
          <Frame
            box={box}
            colors={colorsOf(thing)}
            focused={isFocused(beat, thing.id)}
            dashed={thing.memory === 'replaced'}
          />
          {lines.map((text, i) => (
            <Text
              key={i}
              name={i === 0 ? 'name' : 'memory'}
              text={text}
              x={box.x + PAD}
              y={box.y + LINES[i]}
              fill={thing.memory === 'replaced' || i > 0 ? COLORS.inkSoft : COLORS.ink}
            />
          ))}
        </g>
      ))}

      <g data-page>
        <Frame box={at.page} colors={COLORS.page} focused={countFocused} />
        <rect
          x={at.button.x}
          y={at.button.y}
          width={at.button.w}
          height={at.button.h}
          rx={4}
          fill={COLORS.page.button}
          stroke={COLORS.page.stroke}
          strokeWidth={1}
        />
        <Text name="clicks" {...at.button.label} focused={countFocused} />
        <Text name="page-tips" {...at.pageTips} />
      </g>

      <Text name="question" {...at.question} fill={COLORS.inkSoft} />
      <Text name="answer" {...at.answer} bold focused={isFocused(beat, 'check')} />
      <Text name="change" {...at.change} />
    </>
  );
};

/** The two components, the things that `Counter` made on each call, and the page. */
const WhichPartsRenderAgain2D: React.FC<WhichPartsRenderAgain2DProps> = ({
  beat,
  orientation = 'landscape',
}) => {
  const reducedMotion = useReducedMotion();
  // Between the parts, the last drawing of the old part fades out before the new part fades in
  const [parts, setParts] = useState<{ shown: StoryBeat; leaving?: StoryBeat; changed: boolean }>({
    shown: beat,
    changed: false,
  });
  if (parts.shown !== beat) {
    const change = parts.shown.part !== beat.part;
    setParts({
      shown: beat,
      leaving: change ? parts.shown : undefined,
      changed: parts.changed || change,
    });
  }
  const leaving = reducedMotion ? undefined : parts.leaving;
  const { width, height } = LAYOUTS[orientation].view;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="h-full w-full"
      role="img"
      aria-label={describeBeat(beat)}
    >
      <style>{`
        .wpr-enter { animation: wpr-fade 450ms ease-out both; }
        .wpr-part-in { animation: wpr-fade 350ms ease-out 300ms both; }
        .wpr-part-out { animation: wpr-fade 300ms ease-in reverse both; }
        @keyframes wpr-fade { from { opacity: 0; } to { opacity: 1; } }
        @media (prefers-reduced-motion: reduce) {
          .wpr-enter, .wpr-part-in, .wpr-part-out { animation: none; }
        }
      `}</style>
      {leaving && (
        <g
          key={`${leaving.part}-leaving`}
          data-leaving={leaving.part}
          className="wpr-part-out"
          onAnimationEnd={() => setParts((now) => ({ ...now, leaving: undefined }))}
        >
          <Drawing beat={leaving} orientation={orientation} enter="" />
        </g>
      )}
      <g
        key={beat.part}
        data-part={beat.part}
        className={parts.changed && !reducedMotion ? 'wpr-part-in' : undefined}
      >
        <Drawing beat={beat} orientation={orientation} enter={reducedMotion ? '' : 'wpr-enter'} />
      </g>
    </svg>
  );
};

export default WhichPartsRenderAgain2D;
