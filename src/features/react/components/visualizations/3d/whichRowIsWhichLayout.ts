/**
 * Where the Which Row Is Which? 3D scene puts things, and what its labels say. Pure data: no
 * React, no three.js, so the tests can check that no label covers another.
 *
 * Depth is the layer: the new elements stand in front, React's fibers behind them, and the page
 * at the back. World units: x to the right, y up, z to the viewer.
 */
import type { Box3, V3, ViewPreset } from '../../../../../shared/components/viz/viewerCamera';
import {
  fiberNote,
  isFocused,
  isTouched,
  matches,
  type ShotId,
  type StoryBeat,
} from '../../../utils/whichRowIsWhichStory';
import { rowsAt } from '../whichRowIsWhichMotion';

export type Layer = 'elements' | 'fibers' | 'page';

const LAYERS: Record<Layer, { x: number; z: number; size: V3; name: string }> = {
  elements: { x: -2.3, z: 2, size: [1.5, 0.9, 0.24], name: 'new elements' },
  fibers: { x: 0, z: 0, size: [1.7, 1.3, 0.24], name: 'fibers' },
  page: { x: 2.3, z: -2, size: [1.4, 0.7, 0.24], name: 'page: <ul>' },
};

const PLACES = 5;
const ROW = 1.6;
const TOP_ROW = 6.4;
/** Centre height of a row, also of one between two places. */
const rowY = (row: number) => TOP_ROW - ROW * row;
/** A row on its way comes this far to the front, so it passes the others and not through them. */
const DETOUR = 0.7;

export interface Block {
  id: string;
  layer: Layer;
  /** Centre of the block. */
  position: V3;
  size: V3;
  focused: boolean;
}

/** One block for each element, fiber and row on the page. */
export function blocksOf(beat: StoryBeat, passed = beat.operations.length): Block[] {
  const block = (id: string, layer: Layer, row: number, forward = 0): Block => {
    const { x, z, size } = LAYERS[layer];
    const position: V3 = [x, rowY(row), z + forward];
    return { id, layer, position, size, focused: isTouched(beat, id) };
  };
  return [
    ...beat.elements.map(({ id, row }) => block(id, 'elements', row)),
    ...beat.fibers.map(({ id, row }) => block(id, 'fibers', row)),
    ...rowsAt(beat, passed).map(({ row, place, way }) =>
      block(row.id, 'page', place, DETOUR * Math.sin(Math.PI * way))
    ),
  ];
}

/** The `<ul>`: a thin panel behind its five places, so that the empty ones can be seen. */
export const PAGE_PANEL: { position: V3; size: V3 } = {
  position: [LAYERS.page.x, rowY(2), LAYERS.page.z - 0.2],
  size: [1.7, ROW * (PLACES - 1) + 1.1, 0.06],
};

// ---- Labels ---------------------------------------------------------------------------

export interface LabelLine {
  text: string;
  /** What the beat is about: bold, on amber. */
  strong: boolean;
}

export interface SceneLabel {
  id: string;
  /** Centre of the block's front. */
  position: V3;
  lines: LabelLine[];
  focused: boolean;
  /** Less than 1 while React writes a new name. */
  opacity: number;
}

/** A shot that leaves out a layer also leaves out its labels. */
const LAYERS_IN: Record<ShotId, Layer[]> = {
  overview: ['elements', 'fibers', 'page'],
  match: ['elements', 'fibers'],
  page: ['fibers', 'page'],
};

export function labelsOf(beat: StoryBeat, passed = beat.operations.length): SceneLabel[] {
  const line = (text: string, key?: string): LabelLine => ({
    text,
    strong: key !== undefined && isFocused(beat, key),
  });
  const rows = rowsAt(beat, passed);
  return blocksOf(beat, passed)
    .filter(({ layer }) => LAYERS_IN[beat.shot].includes(layer))
    .map(({ id, layer, position: [x, y, z], size, focused }): SceneLabel => {
      const label = { id, position: [x, y, z + size[2] / 2] as V3, focused, opacity: 1 };
      if (layer === 'elements') {
        const { key, name } = beat.elements.find((element) => element.id === id)!;
        return { ...label, lines: [line(`key ${key}`, `${id}.key`), line(`name ${name}`)] };
      }
      if (layer === 'fibers') {
        const fiber = beat.fibers.find((f) => f.id === id)!;
        const note = fiberNote(beat, fiber);
        return {
          ...label,
          // A little to the right, so that it covers no arrowhead on a phone
          position: [x + 0.22, y, z + size[2] / 2],
          lines: [
            line(`key ${fiber.key}`, `${id}.key`),
            line(`likes ${fiber.likes}`, `${id}.likes`),
            ...(note ? [line(note, `${id}.mark`)] : []),
          ],
        };
      }
      const { row, nameOpacity } = rows.find((r) => r.row.id === id)!;
      return {
        ...label,
        lines: [line(`${row.name} [${row.likes}]`, `${id}.name`)],
        opacity: nameOpacity,
      };
    });
}

export interface LayerCaption {
  layer: Layer;
  name: string;
  /** Lower corner of the text, on the side that it is aligned to. */
  position: V3;
  align: 'left' | 'right';
}

/** The names of the layers, above their first row. */
export const captionsOf = ({ shot }: StoryBeat): LayerCaption[] =>
  LAYERS_IN[shot].map((layer) => {
    const { x, z, size, name } = LAYERS[layer];
    // The page is the last column: its name grows to the left, away from the toolbar
    const align = layer === 'page' ? 'right' : 'left';
    const side = align === 'right' ? 1 : -1;
    return {
      layer,
      name,
      align,
      position: [x + (side * size[0]) / 2, TOP_ROW + 0.95, z + size[2] / 2],
    };
  });

// ---- Links ----------------------------------------------------------------------------

/** The head of an arrow. */
export const HEAD = { radius: 0.09, length: 0.24 };

export interface SceneLink {
  id: string;
  kind: 'match' | 'owns';
  /** The ids of its two blocks. */
  ends: [string, string];
  start: V3;
  end: V3;
  lit: boolean;
  /** One of its blocks is on its way. */
  moving: boolean;
}

/** From an element to its fiber, and from a fiber to its `<li>`: edge to edge. */
export function linksOf(beat: StoryBeat, passed = beat.operations.length): SceneLink[] {
  const blocks = new Map(blocksOf(beat, passed).map((block) => [block.id, block]));
  const link = (kind: SceneLink['kind'], from: string, to: string, moving = false): SceneLink => {
    const [a, b] = [blocks.get(from)!, blocks.get(to)!];
    return {
      id: `${from}>${to}`,
      kind,
      ends: [from, to],
      start: [a.position[0] + a.size[0] / 2, a.position[1], a.position[2] - a.size[2] / 2],
      end: [b.position[0] - b.size[0] / 2, b.position[1], b.position[2] + b.size[2] / 2],
      lit: a.focused && b.focused,
      moving,
    };
  };
  const onTheirWay = rowsAt(beat, passed)
    .filter(({ way }) => way > 0 && way < 1)
    .map(({ row }) => row.id);
  return [
    ...matches(beat).map(({ element, fiber }) => link('match', element.id, fiber.id)),
    ...beat.fibers.map(({ id, li }) => link('owns', id, li, onTheirWay.includes(li))),
  ];
}

// ---- Shots ----------------------------------------------------------------------------

/**
 * The isometric preset looks from the right and a little from above, so the three layers stand
 * side by side. The kit's top preset looks straight down and would put the rows of a layer on
 * top of each other.
 */
export const DIRECTIONS: Partial<Record<ViewPreset, V3>> = { iso: [6, 3.5, 11], top: [4, 9, 9] };

const boxesOf = (layer: Layer, rows: number): Box3[] =>
  Array.from({ length: rows }, (_, row) => {
    const { x, z, size } = LAYERS[layer];
    const [w, h, d] = size.map((v) => v / 2);
    return [
      [x - w, rowY(row) - h, z - d],
      [x + w, rowY(row) + h, z + d],
    ];
  });

const BOXES: Record<Layer, Box3[]> = {
  elements: boxesOf('elements', 3),
  fibers: boxesOf('fibers', 3),
  page: boxesOf('page', PLACES),
};

const PAD = { left: 14, right: 10, top: 52, bottom: 32 };

/** What each shot frames, and the room (px) around it. `StoryCamera` adds the toolbar's. */
export const SHOTS: Record<ShotId, { boxes: Box3[]; pad: typeof PAD }> = {
  overview: { boxes: [...BOXES.elements, ...BOXES.fibers, ...BOXES.page], pad: PAD },
  match: { boxes: [...BOXES.elements, ...BOXES.fibers], pad: PAD },
  // The list of changes needs room to the left of the last rows
  page: { boxes: [...BOXES.fibers, ...BOXES.page], pad: { ...PAD, left: 40 } },
};

/** Everything that can be drawn: panning stays inside it. */
export const SCENE_BOXES: Box3[] = Object.values(BOXES).flat();
