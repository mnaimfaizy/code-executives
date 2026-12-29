import React from 'react';
import { useReducedMotion } from '../../../../../../shared/hooks/useReducedMotion';
import { IN_BETWEEN_MS, useInBetween } from '../shared/useInBetween';
import {
  STORY_BEATS,
  changeText,
  changedLinks,
  isFocused,
  type Key,
  type Side,
  type StoryBeat,
} from '../../../../utils/whichLinksChangeStory';
import {
  COLORS,
  FONT,
  NODE_LINES,
  drawBeat,
  slotX,
  type Arrow,
  type Orientation,
  type TextLine,
} from './whichLinksChangeGeometry';

interface WhichLinksChange2DProps {
  beat: StoryBeat;
  /** `portrait` is the phone's layout; the section decides, the view never looks. */
  orientation?: Orientation;
}

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const SIDES: Side[] = ['left', 'right'];

const RADIUS = 6;
/** Where a node's two slots begin, under its key. */
const SLOTS_TOP = 17;
/** The coloured band behind a key: round at the top, straight above the slots. */
const keyBand = (w: number) =>
  `M 0 ${SLOTS_TOP} L 0 ${RADIUS} C 0 2 2 0 ${RADIUS} 0 L ${w - RADIUS} 0 C ${w - 2} 0 ${w} 2 ${w} ${RADIUS} L ${w} ${SLOTS_TOP} Z`;

const indexOf = (beat: StoryBeat) => STORY_BEATS.findIndex((b) => b.id === beat.id);

/** The beat with its new links, but every node still in the row of the beat before. */
function withRowsBefore(index: number): StoryBeat {
  const before = new Map(STORY_BEATS[index - 1].nodes.map((n) => [n.key, n.row]));
  const beat = STORY_BEATS[index];
  return { ...beat, nodes: beat.nodes.map((n) => ({ ...n, row: before.get(n.key) ?? n.row })) };
}

const movesNodes = (index: number) =>
  withRowsBefore(index).nodes.some((n, i) => n.row !== STORY_BEATS[index].nodes[i].row);

const slotText = (to: Key | null) => (to === null ? 'null' : `${to}`);

/** What the drawing shows, in words. */
function describeBeat(beat: StoryBeat): string {
  const change = changeText(indexOf(beat));
  return [
    `Binary search tree: ${beat.title.replaceAll('`', '')}.`,
    `root links to ${beat.root}.`,
    ...beat.nodes.map(
      ({ key, left, right, row }) =>
        `${key}: left ${slotText(left)}, right ${slotText(right)}${
          row === 'aside' ? ', not in the tree' : ''
        }.`
    ),
    ...(change ? [`Changed: ${change.replace('→', 'to')}.`] : []),
  ].join(' ');
}

const Line: React.FC<{ line: TextLine; fill: string; weight?: number; name: string }> = ({
  line,
  fill,
  weight,
  name,
}) => (
  <text
    data-viz-label
    data-text={name}
    x={line.x}
    y={line.y}
    fontSize={FONT}
    fontWeight={weight}
    fontFamily={line.mono ? MONO : undefined}
    textAnchor={line.anchor}
    fill={fill}
  >
    {line.text}
  </text>
);

/** An arrow, drawn so that a new target turns it: its start, its angle, then its length. */
const LinkArrow: React.FC<{
  arrow: Arrow;
  width: number;
  color: string;
  className: string;
  move: string;
}> = ({ arrow: { id, from, to }, width, color, className, move }) => {
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  const angle = (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;
  const place = `translate(${from.x}px, ${from.y}px) rotate(${angle}deg)`;
  const HEAD = 8;
  return (
    <g data-link={id} data-width={width} className={className} style={{ transform: place }}>
      <rect
        className={move}
        x={0}
        y={-width / 2}
        width={1}
        height={width}
        fill={color}
        style={{ transform: `scaleX(${length - HEAD + 1})` }}
      />
      <path
        className={move}
        d={`M 0 0 L ${-HEAD} -4 L ${-HEAD} 4 Z`}
        fill={color}
        style={{ transform: `translateX(${length}px)` }}
      />
      {id !== 'root' && <circle r={3.5} fill={color} />}
    </g>
  );
};

/** The tree with every node's two slots, the code's variables, and the link that changes. */
const WhichLinksChange2D: React.FC<WhichLinksChange2DProps> = ({
  beat,
  orientation = 'landscape',
}) => {
  const reducedMotion = useReducedMotion();
  const index = indexOf(beat);
  // The changed arrow swings first. The nodes move after it.
  const linksOnly = useInBetween(index, movesNodes, reducedMotion);
  const changed = changedLinks(index).map(({ id }) => id as string);
  const at = drawBeat(linksOnly ? withRowsBefore(index) : beat, orientation, changeText(index));
  const move = reducedMotion ? '' : 'wlc-move';
  const enter = reducedMotion ? '' : 'wlc-enter';

  return (
    <svg
      viewBox={`0 0 ${at.view.width} ${at.view.height}`}
      className="h-full w-full"
      role="img"
      aria-label={describeBeat(beat)}
    >
      <style>{`
        .wlc-move { transition: transform ${IN_BETWEEN_MS - 50}ms ease-in-out; }
        .wlc-enter { animation: wlc-fade 450ms ease-out both; }
        @keyframes wlc-fade { from { opacity: 0; } to { opacity: 1; } }
        @media (prefers-reduced-motion: reduce) {
          .wlc-move { transition: none; }
          .wlc-enter { animation: none; }
        }
      `}</style>

      {at.nodes.map(({ node, x, y, w, h }) => {
        const aside = node.row === 'aside';
        const focused = isFocused(beat, `${node.key}`);
        const ink = aside ? COLORS.aside.ink : COLORS.ink;
        return (
          <g
            key={node.key}
            data-viz-label
            data-node={node.key}
            data-row={node.row}
            data-focused={focused}
            className={move}
            style={{ transform: `translate(${x}px, ${y}px)` }}
          >
            <g className={enter}>
              <rect width={w} height={h} rx={RADIUS} fill={COLORS.node.fill} />
              {!aside && <path d={keyBand(w)} fill={COLORS.node.key} />}
              <text
                x={w / 2}
                y={NODE_LINES.key}
                fontSize={FONT}
                fontWeight={700}
                fontFamily={MONO}
                textAnchor="middle"
                fill={ink}
              >
                {node.key}
              </text>
              <line
                x1={w / 2}
                x2={w / 2}
                y1={SLOTS_TOP}
                y2={h}
                stroke={COLORS.slot.divider}
                strokeWidth={1}
              />
              {SIDES.map((side) => {
                const id = `${node.key}.${side}`;
                const to = node[side];
                const marked = !aside && (changed.includes(id) || isFocused(beat, id));
                const left = side === 'left' ? 2 : w / 2;
                return (
                  <g key={side} data-slot={id} data-marked={marked}>
                    {marked && (
                      <rect
                        x={left}
                        y={SLOTS_TOP + 1}
                        width={w / 2 - 2}
                        height={h - SLOTS_TOP - 3}
                        rx={4}
                        fill={COLORS.slot.focusFill}
                        stroke={COLORS.focus}
                        strokeWidth={1.5}
                      />
                    )}
                    <text
                      x={slotX(w, side)}
                      y={NODE_LINES.names}
                      fontSize={FONT}
                      fontFamily={MONO}
                      textAnchor="middle"
                      fill={aside ? COLORS.aside.ink : COLORS.inkSoft}
                    >
                      {side}
                    </text>
                    {(to === null || aside) && (
                      <text
                        x={slotX(w, side)}
                        y={NODE_LINES.values}
                        fontSize={FONT}
                        fontFamily={MONO}
                        textAnchor="middle"
                        fill={ink}
                      >
                        {to === null ? 'null' : `→ ${to}`}
                      </text>
                    )}
                  </g>
                );
              })}
              <rect
                width={w}
                height={h}
                rx={RADIUS}
                fill="none"
                stroke={aside ? COLORS.aside.stroke : focused ? COLORS.focus : COLORS.node.stroke}
                strokeWidth={focused && !aside ? 3 : 1.5}
                strokeDasharray={aside ? '5 3' : undefined}
              />
            </g>
          </g>
        );
      })}

      {at.arrows.map((arrow) => {
        const isChanged = changed.includes(arrow.id);
        const lit = isChanged || isFocused(beat, arrow.id);
        return (
          <LinkArrow
            key={arrow.id}
            arrow={arrow}
            width={isChanged ? 4 : lit ? 2.75 : 1.75}
            color={lit ? COLORS.focus : COLORS.arrow}
            className={[move, enter].filter(Boolean).join(' ')}
            move={move}
          />
        );
      })}

      <g data-viz-label data-text="root">
        <rect
          x={at.root.x}
          y={at.root.y}
          width={at.root.w}
          height={at.root.h}
          rx={3}
          fill={COLORS.variable.fill}
          stroke={isFocused(beat, 'root') ? COLORS.focus : COLORS.variable.stroke}
          strokeWidth={isFocused(beat, 'root') ? 2 : 1}
        />
        <text
          x={at.root.x + at.root.w / 2}
          y={at.root.y + 12}
          fontSize={FONT}
          fontWeight={700}
          fontFamily={MONO}
          textAnchor="middle"
          fill={COLORS.variable.ink}
        >
          root
        </text>
      </g>

      {at.labels.map(({ name, key, x, y, w, h }) => (
        <g
          key={name}
          data-viz-label
          data-variable={name}
          data-on={key}
          className={move}
          style={{ transform: `translate(${x}px, ${y}px)` }}
        >
          <rect
            width={w}
            height={h - 1}
            rx={3}
            fill={COLORS.variable.fill}
            stroke={isFocused(beat, name) ? COLORS.focus : COLORS.variable.stroke}
            strokeWidth={isFocused(beat, name) ? 2 : 1}
          />
          <text
            x={w / 2}
            y={12}
            fontSize={FONT}
            fontFamily={MONO}
            textAnchor="middle"
            fill={COLORS.variable.ink}
          >
            {name}
          </text>
        </g>
      ))}

      {at.call && <Line name="call" line={at.call} fill={COLORS.ink} weight={700} />}
      {at.empty.map((line) => (
        <Line key={line.text} name="empty" line={line} fill={COLORS.variable.ink} />
      ))}
      {at.change && <Line name="change" line={at.change} fill={COLORS.onFocus} weight={700} />}
      {at.hint.map((line) => (
        <Line key={line.text} name="hint" line={line} fill={COLORS.inkSoft} />
      ))}
      {at.notes.map((line) => (
        <Line key={line.text} name="note" line={line} fill={COLORS.inkSoft} />
      ))}
    </svg>
  );
};

export default WhichLinksChange2D;
