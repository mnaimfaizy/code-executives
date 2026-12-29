import React from 'react';
import { useReducedMotion } from '../../../../../shared/hooks/useReducedMotion';
import {
  isFocused,
  isTouched,
  matches,
  movedRows,
  operationText,
  pageOrder,
  type StoryBeat,
} from '../../../utils/whichRowIsWhichStory';
import { useStoryMotion } from '../whichRowIsWhichMotion';
import {
  BUTTON,
  COLORS,
  FONT,
  LINES,
  MONO_CHAR,
  PAD,
  LAYOUTS,
  drawBeat,
  type Box,
  type Link,
  type Orientation,
} from './whichRowIsWhichGeometry';

interface WhichRowIsWhich2DProps {
  beat: StoryBeat;
  /** `portrait` is the phone's layout; the section decides, the view never looks. */
  orientation?: Orientation;
}

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const RADIUS = 6;
const HEAD = 8;

/** What the drawing shows, in words. */
function describeBeat(beat: StoryBeat): string {
  const found = matches(beat);
  return [
    `List with ${beat.part === 'index' ? 'the index' : 'an id'} as key: ${beat.title}.`,
    beat.elements.length
      ? `New elements: ${beat.elements.map(({ name, key }) => `${name} with key ${key}`).join(', ')}.`
      : 'No new elements yet.',
    `Fibers: ${beat.fibers
      .map(({ key, likes, mark }) => `key ${key} with likes ${likes}${mark ? `, ${mark}` : ''}`)
      .join('; ')}.`,
    ...(found.length
      ? [
          `Matches: ${found.map(({ element, fiber }) => `${element.name} to key ${fiber.key}`).join(', ')}.`,
        ]
      : []),
    `Page, from the top: ${pageOrder(beat)
      .map((name) => `${name} with likes ${beat.page.find((row) => row.name === name)!.likes}`)
      .join(', ')}.`,
    ...(beat.operations.length
      ? [
          `Changes to the page: ${beat.operations
            .map((operation) => operationText(beat, operation).replace('<li>', 'row'))
            .join(', then ')}.`,
        ]
      : []),
    ...(movedRows(beat).length ? ['C has not moved.'] : []),
  ].join(' ');
}

interface TextProps {
  x: number;
  y: number;
  name?: string;
  fill?: string;
  bold?: boolean;
  /** The field is what the beat is about: it stands on a marked ground. */
  focused?: boolean;
  text: string;
  opacity?: number;
}

const Text: React.FC<TextProps> = ({ x, y, name, text, fill, bold, focused, opacity }) => (
  <g data-viz-label data-text={name} data-focused={focused} opacity={opacity}>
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
}> = ({ box, colors, focused }) => (
  <rect
    width={box.w}
    height={box.h}
    rx={RADIUS}
    fill={colors.fill}
    stroke={focused ? COLORS.focus : colors.stroke}
    strokeWidth={focused ? 3 : 1.5}
  />
);

/** From an element to its fiber: a line with a head. */
const MatchLink: React.FC<{ link: Link }> = ({ link: { from, to, lit } }) => {
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  const [dx, dy] = [(to.x - from.x) / length, (to.y - from.y) / length];
  const base = { x: to.x - dx * HEAD, y: to.y - dy * HEAD };
  const color = lit ? COLORS.focus : COLORS.match;
  return (
    <>
      <path
        d={`M ${from.x} ${from.y} L ${base.x} ${base.y}`}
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

/** From a fiber to its `<li>`: a dashed line with a dot at each end. */
const OwnsLink: React.FC<{ link: Link }> = ({ link: { from, to, lit } }) => {
  const color = lit ? COLORS.focus : COLORS.owns;
  return (
    <>
      <path
        d={`M ${from.x} ${from.y} L ${to.x} ${to.y}`}
        stroke={color}
        strokeWidth={lit ? 3 : 1.75}
        strokeDasharray="5 4"
      />
      <circle cx={from.x} cy={from.y} r={3} fill={color} />
      <circle cx={to.x} cy={to.y} r={3} fill={color} />
    </>
  );
};

const Drawing: React.FC<{
  beat: StoryBeat;
  orientation: Orientation;
  passed: number;
  enter: string;
}> = ({ beat, orientation, passed, enter }) => {
  const at = drawBeat(beat, orientation, passed);
  return (
    <>
      {at.headings.map(({ text, x, y }) => (
        <Text key={text} name="heading" text={text} x={x} y={y} fill={COLORS.inkSoft} bold />
      ))}

      <rect
        x={at.column.x}
        y={at.column.y}
        width={at.column.w}
        height={at.column.h}
        rx={RADIUS}
        fill={COLORS.column.fill}
        stroke={COLORS.column.stroke}
        strokeWidth={1}
      />
      {at.empty.map((box) => (
        <rect
          key={box.y}
          data-empty
          x={box.x}
          y={box.y}
          width={box.w}
          height={box.h}
          rx={RADIUS}
          fill="none"
          stroke={COLORS.column.stroke}
          strokeWidth={1}
          strokeDasharray="3 4"
        />
      ))}

      {at.matches.map((link) => (
        <g key={link.id} data-match={link.id} data-lit={link.lit} className={enter}>
          <MatchLink link={link} />
        </g>
      ))}

      {at.elements.map(({ element: { id, key, name }, ...box }) => (
        <g key={id} data-element={id} transform={`translate(${box.x} ${box.y})`}>
          <g className={enter}>
            <Frame box={box} colors={COLORS.element} focused={isTouched(beat, id)} />
            <Text
              name="key"
              text={`key ${key}`}
              x={PAD}
              y={LINES.element[0]}
              focused={isFocused(beat, `${id}.key`)}
            />
            <Text name="name" text={`name ${name}`} x={PAD} y={LINES.element[1]} />
          </g>
        </g>
      ))}

      {at.fibers.map(({ fiber: { id, key, likes }, note, ...box }) => (
        <g key={id} data-fiber={id} transform={`translate(${box.x} ${box.y})`}>
          <Frame box={box} colors={COLORS.fiber} focused={isTouched(beat, id)} />
          <Text
            name="key"
            text={`key ${key}`}
            x={PAD}
            y={LINES.fiber[0]}
            focused={isFocused(beat, `${id}.key`)}
          />
          <Text
            name="likes"
            text={`likes ${likes}`}
            x={PAD}
            y={LINES.fiber[1]}
            focused={isFocused(beat, `${id}.likes`)}
          />
          {note && (
            <Text
              name="note"
              text={note}
              x={PAD}
              y={LINES.fiber[2]}
              fill={COLORS.inkSoft}
              focused={isFocused(beat, `${id}.mark`)}
            />
          )}
        </g>
      ))}

      {at.page.map(({ row: { id, name, likes }, nameOpacity, moving, ...box }) => {
        const button = { x: box.w - BUTTON.right - BUTTON.w, y: BUTTON.top };
        return (
          <g key={id} data-li={id} data-moving={moving} transform={`translate(${box.x} ${box.y})`}>
            <Frame box={box} colors={COLORS.li} focused={isTouched(beat, id)} />
            <Text
              name="name"
              text={name}
              x={PAD + 3}
              y={LINES.li}
              opacity={nameOpacity}
              focused={isFocused(beat, `${id}.name`)}
              bold
            />
            <rect
              x={button.x}
              y={button.y}
              width={BUTTON.w}
              height={BUTTON.h}
              rx={4}
              fill={COLORS.li.button}
              stroke={COLORS.li.stroke}
              strokeWidth={1}
            />
            <Text
              name="likes"
              text={`${likes}`}
              x={button.x + (BUTTON.w - MONO_CHAR) / 2}
              y={LINES.li}
            />
          </g>
        );
      })}

      {/* Over the rows, so that a row on its way does not hide its own link */}
      {at.owns.map((link) => (
        <g key={link.id} data-owns={link.id} data-lit={link.lit}>
          <OwnsLink link={link} />
        </g>
      ))}

      {at.changes.map(({ text, x, y }, i) => (
        <Text
          key={text}
          name={i === 0 ? 'changes' : 'change'}
          text={text}
          x={x}
          y={y}
          fill={i === 0 ? COLORS.inkSoft : COLORS.ink}
          bold={i === 0}
        />
      ))}
    </>
  );
};

/** The new elements, React's fibers and the rows on the page, and how they belong together. */
const WhichRowIsWhich2D: React.FC<WhichRowIsWhich2DProps> = ({
  beat,
  orientation = 'landscape',
}) => {
  const reducedMotion = useReducedMotion();
  const { shown, passed, presence } = useStoryMotion(beat, reducedMotion);
  const { width, height } = LAYOUTS[orientation].view;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="h-full w-full"
      role="img"
      aria-label={describeBeat(beat)}
    >
      <style>{`
        .wrw-enter { animation: wrw-fade 450ms ease-out both; }
        @keyframes wrw-fade { from { opacity: 0; } to { opacity: 1; } }
        @media (prefers-reduced-motion: reduce) { .wrw-enter { animation: none; } }
      `}</style>
      <g key={shown.part} data-part={shown.part} opacity={presence}>
        <Drawing
          beat={shown}
          orientation={orientation}
          passed={passed}
          enter={reducedMotion ? '' : 'wrw-enter'}
        />
      </g>
    </svg>
  );
};

export default WhichRowIsWhich2D;
