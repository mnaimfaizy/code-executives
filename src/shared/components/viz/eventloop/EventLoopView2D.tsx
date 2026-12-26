import React from 'react';
import { useReducedMotion } from '../../../hooks/useReducedMotion';
import { vizPalette, type VizPalette } from '../../../viz/palette';
import { RegionPanel, StackFrames } from '../stackheap/StackFrames2D';
import { MONO, STACK_CSS, clip, type Box } from '../stackheap/stackGeometry';
import { CARD_H, eventLoopDrawing, type RegionBox } from './eventLoopGeometry';
import { REGION_INFO, entrySource, extentOf, placeEntries, type EventLoopRegion } from './layout';
import type { EventLoopViewProps } from './types';

/** 12px monospace runs about 7.2px a character: a card holds `setInterval callback` whole. */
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
  const emphasised = (region: EventLoopRegion) => emphasis?.includes(region) ?? false;

  // One group per entry, in an order that never changes: an entry that moves to another region
  // or another row stays the same element, so its move can be animated.
  const entries = queues
    ? placeEntries(snapshot).sort((a, b) => (a.entry.id < b.entry.id ? -1 : 1))
    : [];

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
        const { caption, order, note } = REGION_INFO[region];
        const stack = region === 'stack';
        const count = (stack ? snapshot.frames : snapshot[region])?.length ?? 0;
        const hidden = stack ? 0 : (more?.[region] ?? 0);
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

      {/* Entries */}
      {entries.map((placed) => {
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
                fontFamily={MONO}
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
