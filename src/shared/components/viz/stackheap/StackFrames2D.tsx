import React from 'react';
import { slotKey, type HeapKind, type Slot, type StackFrame } from '../../../snapshot';
import type { VizPalette } from '../../../viz/palette';
import type { TitledBox } from './heapGeometry';
import { FRAME_NAME_CHARS, MONO, clip, slotLine, slotY, type Box } from './stackGeometry';

/** One line of text per slot of a frame or a heap object. */
export const SlotLines: React.FC<{
  owner: { id: string; slots: readonly Slot[] };
  kind: HeapKind | 'frame';
  box: Box;
  palette: VizPalette;
  focused: (key: string) => boolean;
  /** No text is smaller than this. */
  minText?: number;
}> = ({ owner, kind, box: b, palette: P, focused, minText = 0 }) =>
  owner.slots.map((s, si) => {
    const on = focused(slotKey(owner.id, s.name));
    return (
      <text
        key={s.name}
        x={b.x + 12}
        y={slotY(b, si) + 4}
        fontSize={Math.max(12, minText)}
        fontFamily={MONO}
        fill={on ? P.text.onFocus : P.text.slot}
        fontWeight={on ? 700 : 400}
      >
        {slotLine(kind, s)}
      </text>
    );
  });

/** A region's panel and its title. */
export const RegionPanel: React.FC<{
  at: TitledBox;
  title: string;
  palette: VizPalette;
  letterSpacing?: number;
  /** No text is smaller than this. */
  minText?: number;
}> = ({ at, title, palette: P, letterSpacing = 1.5, minText = 0 }) => (
  <>
    <rect
      x={at.x}
      y={at.y}
      width={at.w}
      height={at.h}
      rx={14}
      fill={P.region.fill}
      stroke={P.region.stroke}
    />
    <text
      x={at.labelX}
      y={at.labelY}
      fill={P.region.label}
      fontSize={Math.max(12, minText)}
      fontWeight={700}
      letterSpacing={letterSpacing}
    >
      {title}
    </text>
  </>
);

export interface StackFramesProps {
  /** Bottom of the stack first. */
  frames: readonly StackFrame[];
  /** From `stackBoxes`. */
  boxes: ReadonlyMap<string, Box>;
  palette: VizPalette;
  focused: (key: string) => boolean;
  /** The collector's mark phase: every frame is drawn as a root. */
  marking?: boolean;
  /** Drawn last inside a frame's group, e.g. a tag saying what the frame is running. */
  extra?: (frame: StackFrame, box: Box) => React.ReactNode;
  /** No text is smaller than this. */
  minText?: number;
}

/** One labelled group per frame. */
export const StackFrames: React.FC<StackFramesProps> = ({
  frames,
  boxes,
  palette: P,
  focused,
  marking = false,
  extra,
  minText = 0,
}) => (
  <>
    {frames.map((f, i) => {
      const b = boxes.get(f.id)!;
      const top = i === frames.length - 1;
      const on = focused(f.id);
      return (
        <g key={f.id} className="sh-enter" data-viz-label data-viz-entity="frame">
          <rect
            className="sh-shape"
            x={b.x}
            y={b.y}
            width={b.w}
            height={b.h}
            rx={8}
            fill={P.frame.fill}
            stroke={marking || on ? P.root : P.frame.stroke}
            strokeWidth={marking || on ? 3 : top ? 2 : 1}
            strokeDasharray={marking ? '6 4' : undefined}
          />
          <text
            x={b.x + 10}
            y={b.y + 20}
            fontSize={Math.max(13, minText)}
            fontWeight={700}
            fill={P.text.frameName}
            fontFamily={MONO}
          >
            {clip(f.name, FRAME_NAME_CHARS)}
          </text>
          {marking && (
            <text
              x={b.x + b.w - 10}
              y={b.y + 20}
              fontSize={Math.max(10, minText)}
              fontWeight={700}
              textAnchor="end"
              fill={P.text.root}
            >
              ROOT
            </text>
          )}
          <SlotLines
            owner={f}
            kind="frame"
            box={b}
            palette={P}
            focused={focused}
            minText={minText}
          />
          {extra?.(f, b)}
        </g>
      );
    })}
  </>
);
