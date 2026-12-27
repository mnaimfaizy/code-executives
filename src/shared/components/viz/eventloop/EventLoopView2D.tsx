import React from 'react';
import { useReducedMotion } from '../../../hooks/useReducedMotion';
import { vizPalette, type VizPalette } from '../../../viz/palette';
import type { WaitingItem } from '../../../snapshot';
import { RegionPanel, StackFrames } from '../stackheap/StackFrames2D';
import { MONO, STACK_CSS, clip, type Box } from '../stackheap/stackGeometry';
import {
  CARD_H,
  WAITING_CARD_H,
  eventLoopDrawing,
  type EventLoopDrawing,
  type RegionBox,
} from './eventLoopGeometry';
import {
  REGION_INFO,
  entrySource,
  extentOf,
  isBrowserTask,
  placeEntries,
  regionInfo,
  waitingState,
  type DrawnRegion,
} from './layout';
import type { EventLoopViewProps } from './types';

/** 12px monospace runs about 7.2px a character: a card holds `setInterval callback` whole. */
const MONO_CHAR_W = 7.3;
const LABEL_CHARS = 20;
/** 12px sans runs about 6.3px a character. */
const SOURCE_CHARS = 21;
const TAG_CHAR_W = 7;

/** The number that says when the loop takes work from a region, and the line that explains it. */
const RegionNote: React.FC<{
  at: RegionBox;
  order: number | null;
  note: string;
  palette: VizPalette;
}> = ({ at: { x, noteY }, order, note, palette: P }) => (
  <>
    {order !== null && (
      <>
        <circle
          cx={x + 22}
          cy={noteY - 4}
          r={8}
          fill="none"
          stroke={P.region.label}
          strokeWidth={1.5}
        />
        <text
          x={x + 22}
          y={noteY}
          fontSize={11}
          fontWeight={700}
          textAnchor="middle"
          fill={P.region.label}
        >
          {order}
        </text>
      </>
    )}
    <text x={x + (order === null ? 14 : 36)} y={noteY} fontSize={12} fill={P.region.note}>
      {note}
    </text>
  </>
);

/** A small tag that sits on the top edge of a card or a frame, at its right end. */
const EdgeTag: React.FC<{
  right: number;
  top: number;
  text: string;
  fill: string;
  stroke: string;
  textFill: string;
}> = ({ right, top, text, fill, stroke, textFill }) => {
  const w = text.length * TAG_CHAR_W + 14;
  return (
    <>
      <rect
        x={right - 8 - w}
        y={top - 7}
        width={w}
        height={14}
        rx={7}
        fill={fill}
        stroke={stroke}
        strokeWidth={1.5}
      />
      <text
        x={right - 8 - w / 2}
        y={top + 4}
        fontSize={11}
        fontWeight={700}
        textAnchor="middle"
        fill={textFill}
      >
        {text}
      </text>
    </>
  );
};

/** The heavier outline of a region the beat is about, drawn over the region's own panel. */
const RegionEmphasis: React.FC<{ at: Box; palette: VizPalette }> = ({ at, palette: P }) => (
  <rect
    data-viz-emphasis
    x={at.x}
    y={at.y}
    width={at.w}
    height={at.h}
    rx={14}
    fill="none"
    stroke={P.region.label}
    strokeWidth={2.5}
  />
);

/** An item of the waiting area, without its callback: that moves to a queue, so it is drawn apart. */
const WaitingCard: React.FC<{
  item: WaitingItem;
  at: EventLoopDrawing;
  focused: boolean;
  animate: boolean;
  palette: VizPalette;
}> = ({ item, at, focused, animate, palette: P }) => {
  const { x, y } = at.waitingAt(item);
  const done = item.state === 'done';
  const word = waitingState(item);
  const fill = done ? P.region.fill : P.timer.fill;
  const stroke = done ? P.region.label : P.timer.stroke;
  const text = done ? P.text.muted : P.text.primary;
  return (
    <g
      className={animate ? 'el-enter' : undefined}
      data-viz-label
      data-viz-entity="waiting"
      data-viz-waiting={item.id}
      data-viz-state={item.state}
      data-viz-in="waiting"
    >
      <title>{`${item.label} (${word})`}</title>
      <rect
        className="el-shape"
        x={x}
        y={y}
        width={at.cardW}
        height={WAITING_CARD_H}
        rx={6}
        fill={fill}
        stroke={focused ? P.focus : stroke}
        strokeWidth={focused ? 3 : 1.5}
        // Like a timer, none of these can run: a dashed outline, so colour is not the only cue.
        strokeDasharray="5 3"
      />
      <text x={x + 9} y={y + 19} fontSize={12} fontWeight={done ? 400 : 700} fill={text}>
        {item.label}
      </text>
      {!done && !item.callback && (
        <text x={x + 9} y={y + 37} fontSize={12} fill={P.text.secondary}>
          no callback here
        </text>
      )}
      {!done && (
        <text x={x + 9} y={y + 55} fontSize={12} fill={P.text.secondary}>
          {item.keptBy}
        </text>
      )}
      <EdgeTag
        right={x + at.cardW}
        top={y}
        text={word.toUpperCase()}
        fill={fill}
        stroke={focused ? P.focus : stroke}
        textFill={text}
      />
    </g>
  );
};

/** The short arrow from a request to the promise it will settle. */
const SettlesLink: React.FC<{
  from: WaitingItem;
  to: WaitingItem;
  at: EventLoopDrawing;
  focused: boolean;
  palette: VizPalette;
}> = ({ from, to, at, focused, palette: P }) => {
  const { x1, y1, x2, y2 } = at.linkBetween(from, to);
  const colour = focused ? P.focus : P.reference.stroke;
  return (
    <g data-viz-link={`${from.id}.settles`}>
      <title>{`${from.label} settles the ${to.label}`}</title>
      <path d={`M${x1} ${y1} L${x2} ${y2 - 7}`} stroke={colour} strokeWidth={focused ? 3 : 2} />
      <path d={`M${x2 - 5} ${y2 - 8} L${x2 + 5} ${y2 - 8} L${x2} ${y2 - 1} Z`} fill={colour} />
    </g>
  );
};

const EVENT_LOOP_CSS = `
        .el-enter { animation: el-fade 450ms ease-out both; }
        .el-move { transition: transform 500ms ease-in-out; }
        .el-shape { transition: fill 400ms, stroke 400ms; }
        @keyframes el-fade { from { opacity: 0; } to { opacity: 1; } }
        @media (prefers-reduced-motion: reduce) {
          .el-enter { animation: none; }
          .el-move, .el-shape { transition: none; }
        }
      `;

export interface EventLoopView2DProps extends EventLoopViewProps {
  /**
   * `portrait` stands the four regions two by two, for phones. The caller decides: the view does
   * not read the screen. Default `landscape`.
   */
  orientation?: 'landscape' | 'portrait';
}

/**
 * The shared 2D view of the call stack and the event loop's regions. It does not know whether
 * the snapshot is a story beat or a Playground trace step (ADR 0004); every colour comes from
 * the palette, and every position from `./eventLoopGeometry`.
 */
const EventLoopView2D: React.FC<EventLoopView2DProps> = ({
  snapshot,
  focus,
  theme = 'light',
  extent,
  more,
  running,
  emphasis,
  orientation = 'landscape',
  label,
}) => {
  const reducedMotion = useReducedMotion();
  const P = vizPalette[theme];
  const at = eventLoopDrawing(snapshot, extentOf([snapshot], extent), orientation);
  const queues = at.regions.size > 1;
  const focused = (key: string) => focus.includes(key);
  const emphasised = (region: DrawnRegion) => emphasis?.includes(region) ?? false;

  const waiting = snapshot.waiting ?? [];
  // One group per callback, in an order that never changes: one that moves to another region or
  // another row stays the same element, so its move can be animated. That includes the callback of
  // a waiting item, which is a bare name in its item's card until it gets a card in a queue.
  const callbacks = [
    ...(queues ? placeEntries(snapshot).map((placed) => ({ id: placed.entry.id, placed })) : []),
    ...waiting.flatMap((item) =>
      item.callback ? [{ id: item.callback.id, name: item.callback.label, item }] : []
    ),
  ].sort((a, b) => (a.id < b.id ? -1 : 1));

  const top = snapshot.frames[snapshot.frames.length - 1];
  const runningFrame = running
    ? (snapshot.frames.find((f) => f.id === running.frameId) ?? (running.frameId ? null : top))
    : null;
  const runningRole = running ? REGION_INFO[running.from].role! : null;

  const tagOf = (frame: { id: string }, b: Box) =>
    running && runningRole && runningFrame?.id === frame.id ? (
      <g data-viz-running={running.entry.id}>
        <title>{`Running the ${runningRole} ${running.entry.label}`}</title>
        <EdgeTag
          right={b.x + b.w}
          top={b.y}
          text={runningRole.toUpperCase()}
          fill={P[runningRole].fill}
          stroke={P[runningRole].stroke}
          textFill={P.text.primary}
        />
      </g>
    ) : null;

  return (
    <svg
      viewBox={`0 0 ${at.width} ${at.height}`}
      className="h-full w-full"
      role="img"
      aria-label={label}
    >
      <style>{STACK_CSS + EVENT_LOOP_CSS}</style>

      {/* Regions */}
      {[...at.regions].map(([region, box]) => {
        const { caption, order, note } = regionInfo(region);
        const stack = region === 'stack';
        const count = (stack ? snapshot.frames : snapshot[region])?.length ?? 0;
        const hidden = stack || region === 'waiting' ? 0 : (more?.[region] ?? 0);
        return (
          <g key={region} data-viz-region={region}>
            <RegionPanel
              at={box}
              title={caption}
              palette={P}
              letterSpacing={stack ? undefined : 1}
            />
            {emphasised(region) && <RegionEmphasis at={box} palette={P} />}
            {queues && <RegionNote at={box} order={order} note={note} palette={P} />}
            {count === 0 && hidden === 0 && (
              <text
                x={box.labelX}
                y={box.emptyY}
                fontSize={12}
                fontFamily={MONO}
                fill={P.region.note}
              >
                empty
              </text>
            )}
            {hidden > 0 && (
              <text
                x={box.labelX}
                y={at.moreY(region, count)}
                fontSize={12}
                fontFamily={MONO}
                fill={P.region.note}
                data-viz-more={region}
              >
                {`+${hidden} more`}
              </text>
            )}
          </g>
        );
      })}

      {/* Frames */}
      <StackFrames
        frames={snapshot.frames}
        boxes={at.frames}
        palette={P}
        focused={focused}
        extra={tagOf}
      />

      {/* What callbacks wait for, outside every queue */}
      {waiting.map((item) => (
        <WaitingCard
          key={item.id}
          item={item}
          at={at}
          focused={focused(item.id)}
          animate={!reducedMotion}
          palette={P}
        />
      ))}
      {waiting.map((item) => {
        const to = waiting.find((other) => other.id === item.settles);
        return (
          to && (
            <SettlesLink
              key={item.id}
              from={item}
              to={to}
              at={at}
              focused={focused(`${item.id}.settles`)}
              palette={P}
            />
          )
        );
      })}

      {/* Callbacks: names in the waiting area, cards in a queue */}
      {callbacks.map((callback) => {
        if ('item' in callback) {
          const { x, y } = at.callbackAt(callback.item);
          const on = focused(callback.id);
          return (
            <g
              key={callback.id}
              className={reducedMotion ? undefined : 'el-move'}
              style={{ transform: `translate(${x}px, ${y}px)` }}
              data-viz-callback={callback.id}
              data-viz-in="waiting"
            >
              <g className={reducedMotion ? undefined : 'el-enter'}>
                <rect
                  className="el-shape"
                  x={5}
                  y={7}
                  width={callback.name.length * MONO_CHAR_W + 9}
                  height={18}
                  rx={4}
                  fill={P.surface}
                  stroke={on ? P.focus : P.timer.stroke}
                  strokeWidth={on ? 2.5 : 1}
                />
                <text
                  x={9}
                  y={20}
                  fontSize={12}
                  fontWeight={700}
                  fontFamily={MONO}
                  fill={P.text.primary}
                >
                  {callback.name}
                </text>
              </g>
            </g>
          );
        }
        const { placed } = callback;
        const { entry, region, head } = placed;
        const info = REGION_INFO[region];
        const colors = P[info.role!];
        const { x, y } = at.cardAt(placed);
        const on = focused(entry.id);
        const tag = head ? info.headTag : null;
        return (
          <g
            key={entry.id}
            className={reducedMotion ? undefined : 'el-move'}
            style={{ transform: `translate(${x}px, ${y}px)` }}
            data-viz-label
            data-viz-entity={info.role}
            data-viz-entry={entry.id}
            data-viz-in={region}
            data-viz-row={placed.cell.row}
            data-viz-head={tag ? true : undefined}
          >
            <g className={reducedMotion ? undefined : 'el-enter'}>
              <title>{`${entry.label} (${entrySource(entry)})`}</title>
              <rect
                className="el-shape"
                width={at.cardW}
                height={CARD_H}
                rx={6}
                fill={colors.fill}
                stroke={on ? P.focus : colors.stroke}
                strokeWidth={on ? 3 : tag ? 2.5 : 1.5}
                // A timer is not runnable yet: its outline is dashed, so colour is not the only cue.
                strokeDasharray={region === 'timers' ? '5 3' : undefined}
              />
              <text
                x={9}
                y={20}
                fontSize={12}
                fontWeight={700}
                // The code font is for names from the code; a browser's own task has none.
                fontFamily={isBrowserTask(entry) ? undefined : MONO}
                fill={P.text.primary}
              >
                {clip(entry.label, LABEL_CHARS)}
              </text>
              <text x={9} y={37} fontSize={12} fill={P.text.secondary}>
                {clip(entrySource(entry), SOURCE_CHARS)}
              </text>
              {tag && (
                <EdgeTag
                  right={at.cardW}
                  top={0}
                  text={tag}
                  fill={colors.fill}
                  stroke={on ? P.focus : colors.stroke}
                  textFill={P.text.primary}
                />
              )}
            </g>
          </g>
        );
      })}
    </svg>
  );
};

export default EventLoopView2D;
