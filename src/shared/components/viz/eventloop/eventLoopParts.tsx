import React from 'react';
import type { EntityColors, VizPalette } from '../../../viz/palette';
import { MONO, clip, type Box } from '../stackheap/stackGeometry';
import { CARD_H } from './eventLoopGeometry';

/*
 * The pieces that every 2D drawing of an event loop shares, the browser's and Node's: a callback's
 * card, the tag on its edge and the outline of a region the beat is about.
 */

/** 12px monospace runs about 7.2px a character: a card holds `setInterval callback` whole. */
const LABEL_CHARS = 20;
/** 12px sans runs about 6.3px a character. */
const NOTE_CHARS = 21;
/** The width of a tag's character at the default size. */
const TAG_CHAR_W = 7;
const TAG_SIZE = 11;

/** A small tag that sits on the top edge of a card or a frame, at its right end. */
export const EdgeTag: React.FC<{
  right: number;
  top: number;
  text: string;
  fill: string;
  stroke: string;
  textFill: string;
  /** Font size. Default 11. */
  size?: number;
}> = ({ right, top, text, fill, stroke, textFill, size = TAG_SIZE }) => {
  const w = (text.length * TAG_CHAR_W * size) / TAG_SIZE + 14;
  const h = size + 3;
  return (
    <>
      <rect
        x={right - 8 - w}
        y={top - h / 2}
        width={w}
        height={h}
        rx={h / 2}
        fill={fill}
        stroke={stroke}
        strokeWidth={1.5}
      />
      <text
        x={right - 8 - w / 2}
        y={top + 4}
        fontSize={size}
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
export const RegionEmphasis: React.FC<{ at: Box; palette: VizPalette }> = ({ at, palette: P }) => (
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

/** A callback that waits: its name, where it came from, and a tag. Drawn from its own corner. */
export const CallbackCard: React.FC<{
  width: number;
  label: string;
  note: string;
  colors: EntityColors;
  focused: boolean;
  /** The note names something the beat is about. */
  noteFocused?: boolean;
  /** It cannot run yet. */
  dashed?: boolean;
  /** The label is a name from the code. Default true. */
  code?: boolean;
  tag?: string | null;
  /** Font size of the tag. Default 11. */
  tagSize?: number;
  palette: VizPalette;
}> = ({
  width,
  label,
  note,
  colors,
  focused,
  noteFocused = false,
  dashed = false,
  code = true,
  tag,
  tagSize,
  palette: P,
}) => (
  <>
    <rect
      className="el-shape"
      width={width}
      height={CARD_H}
      rx={6}
      fill={colors.fill}
      stroke={focused ? P.focus : colors.stroke}
      strokeWidth={focused ? 3 : tag ? 2.5 : 1.5}
      strokeDasharray={dashed ? '5 3' : undefined}
    />
    <text
      x={9}
      y={20}
      fontSize={12}
      fontWeight={700}
      fontFamily={code ? MONO : undefined}
      fill={P.text.primary}
    >
      {clip(label, LABEL_CHARS)}
    </text>
    <text
      x={9}
      y={37}
      fontSize={12}
      fontWeight={noteFocused ? 700 : undefined}
      fill={noteFocused ? P.text.onFocus : P.text.secondary}
    >
      {clip(note, NOTE_CHARS)}
    </text>
    {tag && (
      <EdgeTag
        right={width}
        top={0}
        text={tag}
        fill={colors.fill}
        stroke={focused ? P.focus : colors.stroke}
        textFill={P.text.primary}
        size={tagSize}
      />
    )}
  </>
);
