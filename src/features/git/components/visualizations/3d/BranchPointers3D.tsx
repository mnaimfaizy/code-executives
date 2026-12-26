import React, { useMemo } from 'react';
import { usePresence } from '../../../../../shared/hooks/usePresence';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import {
  getCommit,
  getRef,
  getReferences,
  headFileText,
  isDetached,
  isFocused,
  isRefFocused,
  reachabilityState,
  type BranchRef,
  type Commit,
  type HeadRef,
  type Reference,
  type ReflogRef,
  type ShotId,
  type StoryBeat,
} from '../../../utils/branchPointersStory';
import type { CameraState } from '../../../../../shared/components/viz/viewerCamera';
import { LabelFramer, StoryCamera } from '../../../../../shared/viz3d/camera';
import { boundsOf, type Box3, type Shot, type V3 } from '../../../../../shared/viz3d/frameShot';
import { MONO } from '../../../../../shared/viz3d/primitives';
import { RegionLabel } from '../../../../../shared/viz3d/primitives.labels';
import { Arrow } from '../../../../../shared/viz3d/commitgraph/arrows';
import {
  CardSlab,
  CommitBlock,
  FocusPad,
  type CommitBlockStyle,
} from '../../../../../shared/viz3d/commitgraph/blocks';
import { GraphCanvas } from '../../../../../shared/viz3d/commitgraph/GraphCanvas';
import { CommitName, GraphLabel } from '../../../../../shared/viz3d/commitgraph/labels';
import {
  commitBox,
  commitPos,
  parentArc,
  type Arc,
  type CommitGrid,
} from '../../../../../shared/viz3d/commitgraph/layout';
import { GRAPH_LINE, GRAPH_PALETTE } from '../../../../../shared/viz3d/commitgraph/theme';

/**
 * 3D renderer for the Branch Pointers story. Pure view: everything it draws comes from `beat`.
 * Style rules (docs/3D-Visualization-Standard.md): isometric-style orthographic camera,
 * flat-shaded limited palette, DOM labels that always face the viewer, preset shot per beat.
 *
 * Space: the commit graph lies on a floor; the refs (the literal files in `.git/`) stand as
 * upright cards on a raised shelf behind it. Every ref drops one arrow onto what it names, so
 * a branch reads as a label hovering over a commit, never as a container of commits.
 */

export interface BranchPointers3DProps {
  beat: StoryBeat;
  /** The learner's camera: view preset, Hold view, pan mode and one-shot commands. */
  camera: CameraState;
  /** Reduced motion: no tweening, instant camera cuts. */
  instant?: boolean;
}

/** The graph's own colours, and the ones only this story has. */
const PALETTE = {
  ...GRAPH_PALETTE,
  floor: '#f1f5f9',
  floorEdge: '#cbd5e1',
  shelf: '#fed7aa',
  head: '#f472b6',
  detached: '#e11d48',
  reflogCard: '#e2e8f0',
};

const ARROW = {
  ...GRAPH_LINE,
  branch: '#ef4444',
  head: '#db2777',
  detached: '#e11d48',
  reflog: '#94a3b8',
};
const ARROW_HEAD = { radius: 0.14, length: 0.34 };

// ---- Layout (world units) ----------------------------------------------------------

// Commit graph: 4 x 3 cells on the floor. Row 0 is the back row (nearest the refs shelf).
const COL_X = [-5.7, -1.9, 1.9, 5.7];
const ROW_Z = [-4.4, 0, 5.2];
const GRID: CommitGrid = { colX: COL_X, rowZ: ROW_Z };
const COMMIT: V3 = [2, 0.6, 1.3];
const COMMIT_LOOK: CommitBlockStyle = {
  size: COMMIT,
  radius: 0.12,
  unreachableOpacity: 0.22,
  riseRate: 5,
};

const FLOOR_MIN: V3 = [COL_X[0] - 1.6, 0, ROW_Z[0] - 1.3];
const FLOOR_MAX: V3 = [COL_X[3] + 1.6, 0, ROW_Z[2] + 1.9];

// Refs shelf: a raised strip behind the graph where HEAD, main and feature stand (refs row 0).
// HEAD's reflog (refs row 1) stands on a lower step in front of HEAD, over the graph's empty
// back-left cells, as in the 2D view where it sits under HEAD.
const SHELF_Z = -10;
const SHELF_Y = 1.4;
const SHELF_DEPTH = 2.2;
const CARD_D = 0.2;
const CARD_H = 2.2;
const CARD_RADIUS = 0.08;
const REF_X: Record<'HEAD' | 'main' | 'feature', number> = { HEAD: -5.9, main: 0.8, feature: 6.8 };
const CARD_W: Record<'HEAD' | 'main' | 'feature', number> = { HEAD: 5.2, main: 4.4, feature: 4.4 };

const WING_Y = 0.5;
const REFLOG_POS: V3 = [REF_X.HEAD - 1.9, WING_Y, -3.9];
const REFLOG_SIZE: V3 = [4.8, 3.4, CARD_D];
const REFLOG_ROWS = 5;
/** Viewer width (px) under which labels switch to their compact form. */
const COMPACT_BELOW = 640;

const SHELF_MIN: V3 = [REF_X.HEAD - CARD_W.HEAD / 2 - 0.6, 0, SHELF_Z - SHELF_DEPTH / 2];
const SHELF_MAX: V3 = [
  REF_X.feature + CARD_W.feature / 2 + 0.6,
  SHELF_Y,
  SHELF_Z + SHELF_DEPTH / 2,
];
const WING_MIN: V3 = [REFLOG_POS[0] - REFLOG_SIZE[0] / 2 - 0.4, 0, SHELF_MAX[2]];
const WING_MAX: V3 = [REFLOG_POS[0] + REFLOG_SIZE[0] / 2 + 0.4, WING_Y, REFLOG_POS[2] + 0.7];

type CardId = keyof typeof REF_X;
const cardCenter = (id: CardId): V3 => [REF_X[id], SHELF_Y + CARD_H / 2, SHELF_Z];

// ---- Camera shots ---------------------------------------------------------------------

const cellBox = (col: number, row: number) => commitBox(GRID, { col, row }, COMMIT);
const cardBox = (id: CardId): Box3 => [
  [REF_X[id] - CARD_W[id] / 2, SHELF_Y, SHELF_Z - CARD_D],
  [REF_X[id] + CARD_W[id] / 2, SHELF_Y + CARD_H + 0.6, SHELF_Z + CARD_D],
];
const REFLOG_BOX: Box3 = [
  [REFLOG_POS[0] - REFLOG_SIZE[0] / 2, WING_Y, REFLOG_POS[2]],
  [REFLOG_POS[0] + REFLOG_SIZE[0] / 2, WING_Y + REFLOG_SIZE[1], REFLOG_POS[2]],
];
const GRAPH: Box3[] = [cellBox(0, 1), cellBox(1, 1), cellBox(3, 1), cellBox(2, 0), cellBox(2, 2)];
const REFS: Box3[] = [cardBox('HEAD'), cardBox('main'), cardBox('feature'), REFLOG_BOX];

// The reflog's label is wider than its card, so shots that hold it keep extra room on the left.
/** The scene plus a margin: panning keeps the camera target inside it. */
const SCENE_BOUNDS: Box3 = boundsOf([...GRAPH, ...REFS, [FLOOR_MIN, FLOOR_MAX]], 3);

const SHOTS: Record<ShotId, Shot> = {
  overview: { boxes: [...GRAPH, ...REFS], pad: { left: 80, right: 70, top: 30, bottom: 56 } },
  graph: { boxes: GRAPH, pad: { left: 40, right: 90, top: 50, bottom: 70 } },
  refs: {
    boxes: [...REFS, cellBox(1, 1), cellBox(2, 1)],
    pad: { left: 80, right: 50, top: 30, bottom: 30 },
  },
  bridge: {
    boxes: [...REFS, ...GRAPH.slice(1)],
    pad: { left: 80, right: 70, top: 30, bottom: 56 },
  },
  orphan: {
    boxes: [cardBox('HEAD'), REFLOG_BOX, cellBox(1, 1), cellBox(2, 0)],
    pad: { left: 80, right: 60, top: 40, bottom: 60 },
  },
};

// ---- Helpers --------------------------------------------------------------------------

/** Reflog lines keep only the verb: `checkout: moving from a to b` reads `checkout → b`. */
function shortAction(action: string): string {
  const moved = action.match(/^checkout: moving from \S+ to (\S+)$/);
  if (moved) return `checkout → ${moved[1]}`;
  return action.split(/[: ]/)[0];
}

// ---- Commit graph ----------------------------------------------------------------------

const CommitView: React.FC<{
  commit: Commit;
  exiting: boolean;
  focused: boolean;
  instant: boolean;
}> = ({ commit, exiting, focused, instant }) => {
  const gone = commit.state === 'collected' || exiting;
  return (
    <CommitBlock
      position={commitPos(GRID, commit.cell)}
      look={COMMIT_LOOK}
      state={commit.state}
      exiting={exiting}
      focused={focused}
      instant={instant}
    >
      {/* Every commit label hangs in front of its block: arrows land on tops and sides. */}
      {() => (
        <GraphLabel
          position={[0, 0, COMMIT[2] / 2 + 0.1]}
          // The last column has nothing to its right, so its (wider) labels lean that way.
          anchor={
            commit.cell.col === COL_X.length - 1 ? 'translate(-30%, 4px)' : 'translate(-50%, 4px)'
          }
          opacity={exiting ? 0 : gone ? 0.6 : commit.state === 'live' ? 1 : 0.85}
          instant={instant}
          attrs={{ 'data-commit': commit.id }}
          className={`border px-2 py-0.5 text-center text-[11px] leading-4 ${
            focused
              ? 'border-amber-400'
              : commit.state === 'unreachable' || gone
                ? 'border-rose-300'
                : 'border-slate-200'
          }`}
        >
          <CommitName id={commit.id} state={commit.state} struck={gone} tagged={!exiting} />
          {!gone && (
            // Long messages (the merge commit's) wrap, so the label stays clear of the arrows.
            <div
              className="text-slate-600"
              style={commit.message.length > 16 ? { width: 104, whiteSpace: 'normal' } : undefined}
            >
              {commit.message}
            </div>
          )}
        </GraphLabel>
      )}
    </CommitBlock>
  );
};

// ---- Refs -----------------------------------------------------------------------------

const RefCard: React.FC<{
  ref_: HeadRef | BranchRef;
  exiting: boolean;
  focused: boolean;
  beat: StoryBeat;
  instant: boolean;
  compact: boolean;
}> = ({ ref_, exiting, focused, beat, instant, compact }) => {
  const isHead = ref_.kind === 'head';
  const detached = isHead && isDetached(beat);
  const id = ref_.id as CardId;
  const [cx, , cz] = cardCenter(id);
  const text = ref_.kind === 'head' ? headFileText(beat) : ref_.target;
  return (
    <group position={[cx, SHELF_Y, cz]}>
      <CardSlab
        size={[CARD_W[id], CARD_H, CARD_D]}
        radius={CARD_RADIUS}
        color={isHead ? (detached ? PALETTE.detached : PALETTE.head) : PALETTE.branch}
        exiting={exiting}
        instant={instant}
      >
        {focused && !exiting && (
          <FocusPad w={CARD_W[id] + 0.5} d={1} y={0.02} z={0.3} opacity={0.7} />
        )}
      </CardSlab>
      <GraphLabel
        position={[0, CARD_H / 2, CARD_D / 2 + 0.02]}
        anchor="translate(-50%, -50%)"
        opacity={exiting ? 0 : 1}
        instant={instant}
        attrs={{ 'data-ref': ref_.id }}
        className={`border-2 px-2 py-1 text-[11px] leading-4 ${
          focused ? 'border-amber-400' : detached ? 'border-rose-500' : 'border-transparent'
        }`}
      >
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-[13px] font-bold text-slate-900">
            {isHead ? (
              'HEAD'
            ) : (
              <>
                {!compact && (
                  <span
                    style={{ fontFamily: MONO }}
                    className="text-[11px] font-normal text-slate-400"
                  >
                    refs/heads/
                  </span>
                )}
                {ref_.id}
              </>
            )}
          </span>
          {isHead && (!compact || detached) && (
            <span
              className={`font-bold tracking-wide ${detached ? 'text-rose-600' : 'text-pink-600'}`}
            >
              {detached ? 'DETACHED' : 'symbolic ref'}
            </span>
          )}
        </div>
        <div
          style={{ fontFamily: MONO }}
          className={`mt-0.5 rounded bg-slate-100 px-1.5 text-[12px] font-bold ${
            isHead ? (detached ? 'text-rose-700' : 'text-pink-800') : 'text-red-700'
          }`}
        >
          {text}
        </div>
      </GraphLabel>
    </group>
  );
};

const ReflogCard: React.FC<{
  reflog: ReflogRef;
  beat: StoryBeat;
  instant: boolean;
  compact: boolean;
}> = ({ reflog, beat, instant, compact }) => {
  const focused = isFocused(beat, reflog.id);
  const shown = reflog.entries.slice(0, REFLOG_ROWS);
  const older = reflog.entries.length - shown.length;
  return (
    <group position={REFLOG_POS}>
      {/* The reflog is there from the first beat to the last: nothing to animate. */}
      <CardSlab size={REFLOG_SIZE} radius={CARD_RADIUS} color={PALETTE.reflogCard} instant />
      {focused && <FocusPad w={REFLOG_SIZE[0] + 0.5} d={1} y={0.02} z={0.35} opacity={0.7} />}
      <GraphLabel
        position={[0, REFLOG_SIZE[1] / 2, CARD_D / 2 + 0.02]}
        // Narrow viewers bring the HEAD card's label close above; sit a little lower to clear it.
        anchor={compact ? 'translate(-50%, -44%)' : 'translate(-50%, -50%)'}
        instant={instant}
        attrs={{ 'data-ref': reflog.id }}
        className={`border-2 px-2 py-1 text-[11px] leading-[15px] ${
          focused ? 'border-amber-400' : 'border-transparent'
        }`}
      >
        <div className="mb-0.5 flex items-baseline justify-between gap-3">
          <span className="text-[13px] font-bold text-slate-900">HEAD reflog</span>
          {!compact && (
            <span style={{ fontFamily: MONO }} className="text-slate-400">
              {reflog.path}
            </span>
          )}
        </div>
        {shown.map((e, i) => {
          const hot = focused && isFocused(beat, e.commit);
          return (
            <div
              key={`${e.commit}:${e.action}`}
              style={{ fontFamily: MONO }}
              className={`flex gap-2 rounded px-0.5 ${hot ? 'bg-amber-100' : ''} ${
                instant ? '' : 'transition-colors duration-300'
              }`}
            >
              <span className="text-slate-400">{`HEAD@{${i}}`}</span>
              <span className={`font-bold ${hot ? 'text-amber-700' : 'text-orange-700'}`}>
                {e.commit}
              </span>
              {!compact && <span className="text-slate-600">{shortAction(e.action)}</span>}
            </div>
          );
        })}
        {older > 0 && <div className="text-slate-400">… {older} older</div>}
      </GraphLabel>
    </group>
  );
};

// ---- Arrows ---------------------------------------------------------------------------

type ArrowKind = keyof typeof ARROW;

interface ArrowSpec {
  id: string;
  kind: ArrowKind;
  arc: Arc;
  focused: boolean;
  faded: boolean;
}

/** Point on a commit's top face, nudged toward the side the arrow comes from. */
function commitTop(c: Commit, from: V3): V3 {
  const [cx, , cz] = commitPos(GRID, c.cell);
  const dx = THREE.MathUtils.clamp((from[0] - cx) * 0.08, -COMMIT[0] * 0.3, COMMIT[0] * 0.3);
  return [cx + dx, COMMIT[1] + 0.03, cz - COMMIT[2] * 0.15];
}

/**
 * A drop onto a commit: leaves the source, then falls onto the commit's top face. When a
 * commit stands right behind the target (its label hangs over the target on screen), the
 * arrow comes down the gap to the left of that label and lands on the top's left edge.
 */
function dropOnto(start: V3, target: Commit, beat: StoryBeat, lift = 1.2): Arc {
  const blocked = beat.commits.some(
    (c) =>
      c.state !== 'collected' &&
      c.cell.col === target.cell.col &&
      c.cell.row === target.cell.row - 1
  );
  if (blocked) {
    const [cx, , cz] = commitPos(GRID, target.cell);
    const end: V3 = [cx - COMMIT[0] * 0.38, COMMIT[1] + 0.03, cz - COMMIT[2] * 0.1];
    const mid: V3 = [end[0] - 1.3, start[1] + lift + 1.5, cz - 1.2];
    return { start, mid, end };
  }
  const end = commitTop(target, start);
  const mid: V3 = [end[0], start[1] + lift, THREE.MathUtils.lerp(start[2], end[2], 0.75)];
  return { start, mid, end };
}

function buildArrows(beat: StoryBeat): ArrowSpec[] {
  const arrows: ArrowSpec[] = [];
  const push = (ref: Reference, kind: ArrowKind, arc: Arc, faded = false) =>
    arrows.push({ id: ref.id, kind, arc, focused: isRefFocused(beat, ref), faded });

  const refs = getReferences(beat);
  // The reflog only draws an arrow where it is the last thing keeping a commit alive.
  for (const r of getReferences(beat, { includeReflog: true }))
    if (r.kind === 'reflog' && reachabilityState(beat, r.to) === 'reflog-only') refs.push(r);

  for (const ref of refs) {
    if (ref.kind === 'parent') {
      const child = getCommit(beat, ref.fromOwner);
      const parent = getCommit(beat, ref.to);
      if (!child || !parent) continue;
      const arc = parentArc(commitPos(GRID, child.cell), commitPos(GRID, parent.cell), COMMIT);
      push(ref, 'parent', arc, child.state !== 'live');
    } else if (ref.kind === 'reflog') {
      const target = getCommit(beat, ref.to);
      if (!target) continue;
      const start: V3 = [REFLOG_POS[0] + REFLOG_SIZE[0] / 2 + 0.05, WING_Y + 0.3, REFLOG_POS[2]];
      push(ref, 'reflog', dropOnto(start, target, beat, 0.6), true);
    } else if (ref.fromOwner === 'HEAD') {
      const [hx] = cardCenter('HEAD');
      if (ref.toKind === 'ref') {
        // Symbolic: HEAD hops over to the top edge of the branch card it names.
        const [tx] = cardCenter(ref.to as CardId);
        const top = SHELF_Y + CARD_H + 0.02;
        const start: V3 = [hx + CARD_W.HEAD * 0.3, top, SHELF_Z];
        const end: V3 = [tx - CARD_W[ref.to as CardId] * 0.2, top + 0.05, SHELF_Z];
        const mid: V3 = [
          (start[0] + end[0]) / 2,
          top + 1.1 + Math.abs(end[0] - start[0]) * 0.08,
          SHELF_Z,
        ];
        push(ref, 'head', { start, mid, end });
      } else {
        // Detached: HEAD dives from its foot straight onto a commit, under every branch card.
        const target = getCommit(beat, ref.to);
        if (!target) continue;
        const start: V3 = [hx + CARD_W.HEAD / 2 - 0.1, SHELF_Y + 0.05, SHELF_Z + 0.4];
        push(ref, 'detached', dropOnto(start, target, beat, 0.5));
      }
    } else {
      const target = getCommit(beat, ref.to);
      if (!target) continue;
      const [bx] = cardCenter(ref.fromOwner as CardId);
      const start: V3 = [bx, SHELF_Y + 0.05, SHELF_Z + CARD_D / 2 + 0.1];
      push(ref, 'branch', dropOnto(start, target, beat));
    }
  }
  return arrows;
}

const ArrowView: React.FC<{ spec: ArrowSpec; instant: boolean }> = ({ spec, instant }) => {
  const { kind, focused, faded } = spec;
  return (
    <Arrow
      arc={spec.arc}
      color={focused ? ARROW.focus : ARROW[kind]}
      lineWidth={kind === 'detached' ? 4 : focused ? 3.5 : kind === 'parent' ? 2 : 2.5}
      head={ARROW_HEAD}
      dashed={focused || faded}
      dashSize={faded && !focused ? 0.18 : 0.35}
      opacity={faded && !focused ? 0.7 : 1}
      marching={focused}
      instant={instant}
    />
  );
};

// ---- Scene ----------------------------------------------------------------------------

const commitKey = (c: Commit) => c.id;
const cardKey = (r: HeadRef | BranchRef) => r.id;

/** Captions start at their point, in the text colour of the page. */
const CAPTION = {
  color: 'var(--color-slate-500)',
  anchor: 'none',
  style: { transition: 'opacity 200ms' },
};

const Scene: React.FC<BranchPointers3DProps> = ({ beat, camera, instant = false }) => {
  const commits = usePresence(beat.commits, commitKey, 700);
  const cardRefs = useMemo(
    () => beat.refs.filter((r): r is HeadRef | BranchRef => r.kind !== 'reflog'),
    [beat.refs]
  );
  const cards = usePresence(cardRefs, cardKey, 500);
  const reflog = getRef(beat, 'head-reflog');
  // Narrow viewers get terser ref labels (no path prefixes, no reflog verbs) to keep them apart.
  const compact = useThree((s) => s.size.width) < COMPACT_BELOW;
  // Compact labels overhang less: the reflog needs less room on the left.
  const shot = useMemo(() => {
    const s = SHOTS[beat.shot];
    return compact ? { ...s, pad: { ...s.pad, left: Math.min(s.pad.left, 44) } } : s;
  }, [beat.shot, compact]);
  const arrows = buildArrows(beat);

  const floorCenter: V3 = [
    (FLOOR_MIN[0] + FLOOR_MAX[0]) / 2,
    -0.06,
    (FLOOR_MIN[2] + FLOOR_MAX[2]) / 2,
  ];
  const floorSize: V3 = [FLOOR_MAX[0] - FLOOR_MIN[0], 0.12, FLOOR_MAX[2] - FLOOR_MIN[2]];

  return (
    <>
      {/* Commit graph floor */}
      <mesh position={floorCenter}>
        <boxGeometry args={floorSize} />
        <meshLambertMaterial color={PALETTE.floor} flatShading />
      </mesh>
      <gridHelper
        args={[floorSize[0], 16, PALETTE.floorEdge, PALETTE.floorEdge]}
        position={[floorCenter[0], 0.001, floorCenter[2]]}
        scale={[1, 1, floorSize[2] / floorSize[0]]}
      />
      <RegionLabel {...CAPTION} position={[FLOOR_MIN[0] + 0.3, 0.02, FLOOR_MAX[2]]}>
        COMMIT GRAPH
      </RegionLabel>

      {/* Refs shelf (.git/) and the reflog's lower wing */}
      <mesh
        position={[
          (SHELF_MIN[0] + SHELF_MAX[0]) / 2,
          SHELF_Y / 2,
          (SHELF_MIN[2] + SHELF_MAX[2]) / 2,
        ]}
      >
        <boxGeometry args={[SHELF_MAX[0] - SHELF_MIN[0], SHELF_Y, SHELF_MAX[2] - SHELF_MIN[2]]} />
        <meshLambertMaterial color={PALETTE.shelf} flatShading />
      </mesh>
      <mesh
        position={[(WING_MIN[0] + WING_MAX[0]) / 2, WING_Y / 2, (WING_MIN[2] + WING_MAX[2]) / 2]}
      >
        <boxGeometry args={[WING_MAX[0] - WING_MIN[0], WING_Y, WING_MAX[2] - WING_MIN[2]]} />
        <meshLambertMaterial color={PALETTE.shelf} flatShading />
      </mesh>
      <RegionLabel
        {...CAPTION}
        position={[REF_X.main + CARD_W.main / 2, SHELF_Y * 0.6, SHELF_MAX[2]]}
      >
        REFS <span className="font-normal tracking-normal text-orange-500">.git/</span>
      </RegionLabel>

      {commits.map(({ item, exiting }) => (
        <CommitView
          key={item.id}
          commit={item}
          exiting={exiting}
          focused={isFocused(beat, item.id)}
          instant={instant}
        />
      ))}

      {cards.map(({ item, exiting }) => (
        <RefCard
          key={item.id}
          ref_={item}
          exiting={exiting}
          focused={isFocused(beat, item.id)}
          beat={beat}
          instant={instant}
          compact={compact}
        />
      ))}

      {reflog && <ReflogCard reflog={reflog} beat={beat} instant={instant} compact={compact} />}

      {arrows.map((a) => (
        <ArrowView key={a.id} spec={a} instant={instant} />
      ))}

      <LabelFramer />
      <StoryCamera shot={shot} bounds={SCENE_BOUNDS} camera={camera} instant={instant} />
    </>
  );
};

const BranchPointers3D: React.FC<BranchPointers3DProps> = (props) => (
  <GraphCanvas label={`3D view of branch pointers: ${props.beat.title}`} zoom={30}>
    <Scene {...props} />
  </GraphCanvas>
);

export default BranchPointers3D;
