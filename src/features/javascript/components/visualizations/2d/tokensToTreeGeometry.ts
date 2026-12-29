/**
 * Where the From Tokens to a Tree drawing puts things, and its colours. Pure data: no React.
 *
 * Two panels, one per source line: side by side on a wide page, stacked on a phone. Both
 * orientations use the same heights; only the widths differ. Every position comes from an
 * entity's cell, so nothing moves between beats.
 */
import { vizPalette } from '../../../../../shared/viz/palette';
import type { StoryLine, Token, TreeNode } from '../../../utils/tokensToTreeStory';

export type Orientation = 'landscape' | 'portrait';

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** No text in the drawing is smaller, so `labelPx` for 12 units covers all of it. */
export const FONT = 12;

/** Heights from a panel's top: heading, token row with a word under it, three rows of nodes. */
const HEADING_BASELINE = 21;
const TOKENS_TOP = 36;
const TOKEN_H = 28;
/** Baseline of the state word, from a token's top. */
export const TOKEN_WORD_Y = TOKEN_H + 14;
const TREE_TOP = 92;
const NODE_H = 46;
/** Holds the links, and the word above a loose node. */
const NODE_GAP = 28;
const TREE_ROWS = 3;
const PANEL_H = TREE_TOP + TREE_ROWS * NODE_H + (TREE_ROWS - 1) * NODE_GAP + 12;
const EDGE = 4;
const PANEL_GAP = 12;
const MAX_TOKENS = 7;
const TREE_COLS = 4;

interface Widths {
  view: { width: number; height: number };
  panel: Record<StoryLine, Box>;
  tokenPitch: number;
  tokenW: number;
  /** Distance between two columns: cards in one row always stand two columns apart. */
  colPitch: number;
  nodeW: number;
}

const LAYOUTS: Record<Orientation, Widths> = {
  // 720 wide, so 12 units stay at 10px or more on every page from 1024px up.
  landscape: {
    view: { width: 720, height: 2 * EDGE + PANEL_H },
    panel: {
      1: { x: EDGE, y: EDGE, w: 350, h: PANEL_H },
      2: { x: EDGE + 350 + PANEL_GAP, y: EDGE, w: 350, h: PANEL_H },
    },
    tokenPitch: 47,
    tokenW: 42,
    colPitch: 72,
    nodeW: 118,
  },
  portrait: {
    view: { width: 444, height: 2 * (EDGE + PANEL_H) + PANEL_GAP },
    panel: {
      1: { x: EDGE, y: EDGE, w: 436, h: PANEL_H },
      2: { x: EDGE, y: EDGE + PANEL_H + PANEL_GAP, w: 436, h: PANEL_H },
    },
    tokenPitch: 60,
    tokenW: 52,
    colPitch: 98,
    nodeW: 130,
  },
};

export interface Drawing {
  view: { width: number; height: number };
  panel: (line: StoryLine) => Box;
  heading: (line: StoryLine) => { x: number; y: number };
  /** `count` is the number of tokens in the row, which is centred in its panel. */
  token: (token: Pick<Token, 'line' | 'cell'>, count: number) => Box;
  node: (node: Pick<TreeNode, 'line' | 'cell'>) => Box;
}

export function tokensToTreeDrawing(orientation: Orientation): Drawing {
  const { view, panel, tokenPitch, tokenW, colPitch, nodeW } = LAYOUTS[orientation];
  /** x of the centre of `col` when `cols` columns are centred in the line's panel. */
  const centre = (line: StoryLine, col: number, cols: number, pitch: number) =>
    panel[line].x + panel[line].w / 2 + (col - (cols - 1) / 2) * pitch;

  return {
    view,
    panel: (line) => panel[line],
    heading: (line) => ({ x: panel[line].x + 12, y: panel[line].y + HEADING_BASELINE }),
    token: ({ line, cell }, count) => ({
      x: centre(line, cell.col, Math.min(count, MAX_TOKENS), tokenPitch) - tokenW / 2,
      y: panel[line].y + TOKENS_TOP,
      w: tokenW,
      h: TOKEN_H,
    }),
    node: ({ line, cell }) => ({
      x: centre(line, cell.col, TREE_COLS, colPitch) - nodeW / 2,
      y: panel[line].y + TREE_TOP + cell.row * (NODE_H + NODE_GAP),
      w: nodeW,
      h: NODE_H,
    }),
  };
}

/** A link runs from the middle of the parent's bottom edge to the middle of the child's top. */
export const linkPath = (parent: Box, child: Box): string =>
  `M ${parent.x + parent.w / 2} ${parent.y + parent.h} L ${child.x + child.w / 2} ${child.y}`;

const P = vizPalette.light;

export interface Paint {
  fill: string;
  stroke: string;
}

/** `ink` is what the learner reads; every ink holds 4.5:1 on every fill it is written on. */
export const COLORS = {
  panel: { fill: P.region.fill, stroke: P.region.stroke } satisfies Paint,
  ink: P.text.primary,
  inkSoft: P.text.secondary,
  link: P.reference.stroke,
  focus: P.focus,
  token: {
    unread: { fill: '#ffffff', stroke: '#64748b' },
    next: { fill: '#e0e7ff', stroke: '#4f46e5' },
    waiting: { fill: '#ffffff', stroke: '#7e22ce' },
    read: { fill: '#e2e8f0', stroke: '#64748b' },
  } satisfies Record<Token['state'], Paint>,
  node: {
    Identifier: { fill: '#d1fae5', stroke: '#059669' },
    Literal: { fill: '#e0f2fe', stroke: '#0284c7' },
    BinaryExpression: { fill: '#f3e8ff', stroke: '#7e22ce' },
  } satisfies Record<TreeNode['type'], Paint>,
  /** The words `next`, `waiting` and `loose`. */
  word: { next: '#4338ca', waiting: '#6b21a8', loose: '#6b21a8' },
  /** The whole panel of the line the shot is not on: paler, but its text is still readable. */
  faded: { fill: '#ffffff', stroke: '#e2e8f0', link: '#cbd5e1', ink: P.region.label },
} as const;
