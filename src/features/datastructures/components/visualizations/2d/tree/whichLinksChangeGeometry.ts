/**
 * Where the Which Links Change? drawing puts things, and its colours. Pure data: no React.
 *
 * A key's column never changes, and its row is the beat's. The desktop and the phone drawing
 * have the same rows and columns, with other distances.
 */
import { vizPalette } from '../../../../../../shared/viz/palette';
import {
  allLinks,
  columnOf,
  isDetached,
  rowsWait,
  type Key,
  type LinkId,
  type Side,
  type StoryBeat,
  type TreeNode,
  type VariableName,
} from '../../../../utils/whichLinksChangeStory';

export type Orientation = 'landscape' | 'portrait';

export interface Point {
  x: number;
  y: number;
}
export interface Box extends Point {
  w: number;
  h: number;
}

/** No text in the drawing is smaller, so `labelPx` for 12 units covers all of it. */
export const FONT = 12;
/** A character of the code font, in Menlo and DejaVu Sans Mono. */
export const MONO_CHAR = 0.6021 * FONT;

/** A node is three lines: its key, the names of its slots, and what they hold. */
export const NODE_LINES = { key: 13, names: 29, values: 44 } as const;
/** Where an arrow starts, from the node's top. */
const DOT_Y = 40;
const NODE_H = 48;
/** An arrow ends this far from a corner, so that a variable's label has the rest of the edge. */
const CORNER = 5;
/** What an arrow needs at the left corner: more if it comes from the right, across the label. */
const CORNER_ROOM = { fromLeft: 10, fromRight: 14 } as const;
const LABEL_H = 16;
const ROOT_LABEL: { y: number; h: number } = { y: 2, h: LABEL_H };

interface Distances {
  view: { width: number; height: number };
  margin: number;
  nodeW: number;
  column: number;
  row: number;
  /** Top of the first row. */
  top: number;
  /** The hint that nodes still have to move, in lines that fit beside the first row. */
  hint: string[];
}

export const LAYOUTS: Record<Orientation, Distances> = {
  landscape: {
    view: { width: 640, height: 356 },
    margin: 8,
    nodeW: 96,
    column: 75.4,
    row: 86,
    top: 42,
    hint: ['Nodes move after the last link has changed.'],
  },
  portrait: {
    view: { width: 410, height: 374 },
    margin: 4,
    nodeW: 80,
    column: 46,
    row: 92,
    top: 46,
    hint: ['Nodes move after the', 'last link has changed.'],
  },
};

export interface Arrow {
  id: LinkId;
  from: Point;
  to: Point;
}

export interface VariableLabel extends Box {
  name: VariableName;
  key: Key;
}

/** A line of text. `anchor` is the end of the text that `x` gives. */
export interface TextLine extends Point {
  text: string;
  anchor: 'start' | 'end';
  mono: boolean;
}

export interface Drawing {
  view: { width: number; height: number };
  nodes: (Box & { node: TreeNode })[];
  arrows: Arrow[];
  labels: VariableLabel[];
  root: Box;
  call?: TextLine;
  /** The variable that is `null`: it points to no node, so it stands as text. */
  empty: TextLine[];
  change?: TextLine;
  hint: TextLine[];
  /** Beside the successor while nothing links to it, and beside the deleted node. */
  notes: TextLine[];
}

const labelWidth = (text: string) => text.length * MONO_CHAR + 4;

/** The middle of a slot, from the node's left. */
export const slotX = (width: number, side: Side): number =>
  side === 'left' ? width / 4 : (3 * width) / 4;

/** Everything the drawing holds on one beat. `change` is the beat's change line, if it has one. */
export function drawBeat(beat: StoryBeat, orientation: Orientation, change?: string): Drawing {
  const { view, margin, nodeW, column, row, top, hint } = LAYOUTS[orientation];
  const right = view.width - margin;
  const mono = (text: string, x: number, y: number, anchor: TextLine['anchor'] = 'start') => ({
    text,
    x,
    y,
    anchor,
    mono: true,
  });
  const plain = (text: string, x: number, y: number, anchor: TextLine['anchor'] = 'start') => ({
    ...mono(text, x, y, anchor),
    mono: false,
  });

  const boxes = new Map(
    beat.nodes.map((node) => {
      const aside = node.row === 'aside';
      const box: Box = {
        x: margin + (aside ? 0 : columnOf(node.key) * column),
        y: top + (node.row === 'aside' ? 3 : node.row) * row,
        w: nodeW,
        h: NODE_H,
      };
      return [node.key, { ...box, node }] as const;
    })
  );

  /** The end of an arrow: the corner of the target that is nearer to where the arrow starts. */
  const cornerX = (target: Box, fromX: number) =>
    fromX < target.x + target.w / 2 ? target.x + CORNER : target.x + target.w - CORNER;

  // Between the columns of 40 and 50, so the arrow to either is straight down.
  const rootX = margin + columnOf(40) * column + (column + nodeW) / 2;
  const rootW = labelWidth('root');
  const root: Box = { x: rootX - rootW / 2, w: rootW, ...ROOT_LABEL };

  const arrows = allLinks(beat).flatMap(({ id, to }): Arrow[] => {
    if (to === null) return [];
    const target = boxes.get(to)!;
    if (id === 'root') {
      const x = cornerX(target, rootX);
      const y = root.y + root.h;
      if (target.node.row === 0) return [{ id, from: { x, y }, to: { x, y: target.y } }];
      // Only while the arrow swings to 50, before the nodes move: past the right side of 40.
      const past = margin + columnOf(40) * column + nodeW + 4;
      return [{ id, from: { x: past, y }, to: { x: past + 8, y: target.y } }];
    }
    const [key, side] = id.split('.') as [string, Side];
    const source = boxes.get(Number(key) as Key)!;
    if (source.node.row === 'aside') return [];
    if (target.y > source.y) {
      const x = source.x + slotX(nodeW, side);
      return [{ id, from: { x, y: source.y + DOT_Y }, to: { x: cornerX(target, x), y: target.y } }];
    }
    // To a higher row: out of the side of the box, to the target's lower edge.
    const x = side === 'left' ? source.x : source.x + source.w;
    return [
      {
        id,
        from: { x, y: source.y + DOT_Y },
        to: { x: cornerX(target, x), y: target.y + target.h },
      },
    ];
  });

  const variables = Object.entries(beat.variables) as [VariableName, Key | null][];
  const labels = variables.flatMap(([name, key]): VariableLabel[] => {
    if (key === null) return [];
    const box = boxes.get(key)!;
    const arrow = arrows.find(({ to }) => to.y === box.y && to.x === box.x + CORNER);
    const room = arrow && CORNER_ROOM[arrow.from.x > arrow.to.x ? 'fromRight' : 'fromLeft'];
    const x = box.x + (room ?? 0);
    return [{ name, key, x, y: box.y - LABEL_H, w: labelWidth(name), h: LABEL_H }];
  });

  const notes = [...boxes.values()].flatMap((box): TextLine[] => {
    if (box.node.row === 'aside') return [plain('not in the tree', box.x + box.w + 6, box.y + 28)];
    if (isDetached(beat, box.node.key))
      return [plain('not linked for now', box.x - 12, box.y + box.h - 1, 'end')];
    return [];
  });

  return {
    view,
    nodes: [...boxes.values()],
    arrows,
    labels,
    root,
    call: beat.call === undefined ? undefined : mono(beat.call, margin, 14),
    empty: variables
      .filter(([, key]) => key === null)
      .map(([name], i) => mono(`${name} = null`, margin, 30 + 16 * i)),
    change: change === undefined ? undefined : mono(change, right, 14, 'end'),
    hint: rowsWait(beat) ? hint.map((line, i) => plain(line, right, 30 + 15 * i, 'end')) : [],
    notes,
  };
}

const P = vizPalette.light;

/** Every text holds 4.5:1 on what it is written on, the deleted node's included. */
export const COLORS = {
  surface: P.surface,
  ink: P.text.primary,
  inkSoft: P.text.secondary,
  arrow: P.reference.stroke,
  focus: P.focus,
  onFocus: P.text.onFocus,
  node: { fill: '#ffffff', key: P.object.fill, stroke: P.object.stroke },
  aside: { fill: '#ffffff', stroke: '#94a3b8', ink: P.text.muted },
  slot: { divider: '#cbd5e1', focusFill: '#fef3c7' },
  variable: { fill: P.frame.fill, stroke: P.frame.stroke, ink: P.text.frameName },
} as const;
