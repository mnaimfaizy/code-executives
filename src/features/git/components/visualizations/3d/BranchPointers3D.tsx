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
  type StoryBeat,
} from '../../../utils/branchPointersStory';
import type { CameraState } from '../../../../../shared/components/viz/viewerCamera';
import { LabelFramer, StoryCamera } from '../../../../../shared/viz3d/camera';
import { boundsOf, type Box3, type V3 } from '../../../../../shared/viz3d/frameShot';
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
  commitPos,
  parentArc,
  type Arc,
  type CommitGrid,
} from '../../../../../shared/viz3d/commitgraph/layout';
import { GRAPH_LINE, GRAPH_PALETTE } from '../../../../../shared/viz3d/commitgraph/theme';
import {
  CARD_D,
  COMMIT,
  SHELF_Y,
  WING_Y,
  layoutFor,
  type BranchPointersLayout,
  type CardId,
} from './branchPointersLayout';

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

const COMMIT_LOOK: CommitBlockStyle = {
  size: COMMIT,
  radius: 0.12,
  unreachableOpacity: 0.22,
  riseRate: 5,
};
const CARD_RADIUS = 0.08;
const REFLOG_ROWS = 5;

// ---- Helpers --------------------------------------------------------------------------

/** Reflog lines keep only the verb: `checkout: moving from a to b` reads `checkout → b`. */
function shortAction(action: string): string {
  const moved = action.match(/^checkout: moving from \S+ to (\S+)$/);
  if (moved) return `checkout → ${moved[1]}`;
  return action.split(/[: ]/)[0];
}

// ---- Commit graph ----------------------------------------------------------------------

/** How far left of its commit a label starts, in % of its width: -50 centres it. */
function commitLean({ compact, grid }: BranchPointersLayout, { cell }: Commit): number {
  const last = cell.col === grid.colX.length - 1;
  // The last column has nothing to its right, so its (wider) labels lean that way. So do the
  // back row's in the compact layout, away from the reflog.
  if (compact) return last || cell.row === 0 ? -42 : -50;
  return last ? -30 : -50;
}

const CommitView: React.FC<{
  commit: Commit;
  exiting: boolean;
  focused: boolean;
  layout: BranchPointersLayout;
  instant: boolean;
}> = ({ commit, exiting, focused, layout, instant }) => {
  const gone = commit.state === 'collected' || exiting;
  return (
    <CommitBlock
      position={commitPos(layout.grid, commit.cell)}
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
          anchor={`translate(${commitLean(layout, commit)}%, 4px)`}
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
              style={
                commit.message.length > 16
                  ? { width: layout.compact ? 74 : 104, whiteSpace: 'normal' }
                  : undefined
              }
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
  layout: BranchPointersLayout;
}> = ({ ref_, exiting, focused, beat, instant, layout: { compact, cards, cardH } }) => {
  const isHead = ref_.kind === 'head';
  const detached = isHead && isDetached(beat);
  const { x, z, w } = cards[ref_.id as CardId];
  const text = ref_.kind === 'head' ? headFileText(beat) : ref_.target;
  return (
    <group position={[x, SHELF_Y, z]}>
      <CardSlab
        size={[w, cardH, CARD_D]}
        radius={CARD_RADIUS}
        color={isHead ? (detached ? PALETTE.detached : PALETTE.head) : PALETTE.branch}
        exiting={exiting}
        instant={instant}
      >
        {focused && !exiting && <FocusPad w={w + 0.5} d={1} y={0.02} z={0.3} opacity={0.7} />}
      </CardSlab>
      <GraphLabel
        position={[0, cardH / 2, CARD_D / 2 + 0.02]}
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
  layout: BranchPointersLayout;
}> = ({ reflog, beat, instant, layout }) => {
  const { compact } = layout;
  const { base, size } = layout.reflog;
  const focused = isFocused(beat, reflog.id);
  const shown = reflog.entries.slice(0, REFLOG_ROWS);
  const older = reflog.entries.length - shown.length;
  return (
    <group position={base}>
      {/* The reflog is there from the first beat to the last: nothing to animate. */}
      <CardSlab size={size} radius={CARD_RADIUS} color={PALETTE.reflogCard} instant />
      {focused && <FocusPad w={size[0] + 0.5} d={1} y={0.02} z={0.35} opacity={0.7} />}
      <GraphLabel
        position={[0, size[1] / 2, CARD_D / 2 + 0.02]}
        anchor="translate(-50%, -50%)"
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
function commitTop(grid: CommitGrid, c: Commit, from: V3): V3 {
  const [cx, , cz] = commitPos(grid, c.cell);
  const dx = THREE.MathUtils.clamp((from[0] - cx) * 0.08, -COMMIT[0] * 0.3, COMMIT[0] * 0.3);
  return [cx + dx, COMMIT[1] + 0.03, cz - COMMIT[2] * 0.15];
}

/**
 * A drop onto a commit: leaves the source, then falls onto the commit's top face. When a
 * commit stands right behind the target (its label hangs over the target on screen), the
 * arrow comes down the gap to the left of that label and lands on the top's left edge.
 */
function dropOnto(grid: CommitGrid, start: V3, target: Commit, beat: StoryBeat, lift = 1.2): Arc {
  const blocked = beat.commits.some(
    (c) =>
      c.state !== 'collected' &&
      c.cell.col === target.cell.col &&
      c.cell.row === target.cell.row - 1
  );
  if (blocked) {
    const [cx, , cz] = commitPos(grid, target.cell);
    const end: V3 = [cx - COMMIT[0] * 0.38, COMMIT[1] + 0.03, cz - COMMIT[2] * 0.1];
    const mid: V3 = [end[0] - 1.3, start[1] + lift + 1.5, cz - 1.2];
    return { start, mid, end };
  }
  const end = commitTop(grid, target, start);
  const mid: V3 = [end[0], start[1] + lift, THREE.MathUtils.lerp(start[2], end[2], 0.75)];
  return { start, mid, end };
}

function buildArrows(beat: StoryBeat, layout: BranchPointersLayout): ArrowSpec[] {
  const { compact, grid, cards, cardH, reflog } = layout;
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
      const arc = parentArc(commitPos(grid, child.cell), commitPos(grid, parent.cell), COMMIT);
      push(ref, 'parent', arc, child.state !== 'live');
    } else if (ref.kind === 'reflog') {
      const target = getCommit(beat, ref.to);
      if (!target) continue;
      const start: V3 = [reflog.base[0] + reflog.size[0] / 2 + 0.05, WING_Y + 0.3, reflog.base[2]];
      push(ref, 'reflog', dropOnto(grid, start, target, beat, 0.6), true);
    } else if (ref.fromOwner === 'HEAD') {
      const { x: hx, z: hz, w: hw } = cards.HEAD;
      if (ref.toKind === 'ref') {
        const { x: tx, z: tz, w: tw } = cards[ref.to as CardId];
        const top = SHELF_Y + cardH + 0.02;
        if (compact) {
          // Symbolic: HEAD stands behind the branches and reaches round to the card it names.
          const start: V3 = [hx + hw / 2, top - cardH * 0.4, hz];
          const end: V3 = [Math.max(tx, start[0]), top + 0.05, tz];
          const mid: V3 = [Math.max(tx, start[0] + 2.4), top, hz];
          push(ref, 'head', { start, mid, end });
          continue;
        }
        // Symbolic: HEAD hops over to the top edge of the branch card it names.
        const start: V3 = [hx + hw * 0.3, top, hz];
        const end: V3 = [tx - tw * 0.2, top + 0.05, tz];
        const mid: V3 = [
          (start[0] + end[0]) / 2,
          top + 1.1 + Math.abs(end[0] - start[0]) * 0.08,
          hz,
        ];
        push(ref, 'head', { start, mid, end });
      } else {
        // Detached: HEAD dives from its foot straight onto a commit, under every branch card.
        const target = getCommit(beat, ref.to);
        if (!target) continue;
        if (compact) {
          // HEAD stands behind the branches: drop through the gap between the reflog and main.
          const lane = (reflog.base[0] + reflog.size[0] / 2 + cards.main.x - cards.main.w / 2) / 2;
          const start: V3 = [lane, SHELF_Y + 0.05, hz + 0.4];
          const end = commitTop(grid, target, start);
          push(ref, 'detached', { start, mid: [lane, SHELF_Y + 0.5, cards.main.z + 1.5], end });
          continue;
        }
        const start: V3 = [hx + hw / 2 - 0.1, SHELF_Y + 0.05, hz + 0.4];
        push(ref, 'detached', dropOnto(grid, start, target, beat, 0.5));
      }
    } else {
      const target = getCommit(beat, ref.to);
      if (!target) continue;
      const { x: bx, z: bz } = cards[ref.fromOwner as CardId];
      const start: V3 = [bx, SHELF_Y + 0.05, bz + CARD_D / 2 + 0.1];
      push(ref, 'branch', dropOnto(grid, start, target, beat));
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

const centreOf = ([a, b]: Box3): V3 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
const sizeOf = ([a, b]: Box3): V3 => [b[0] - a[0], b[1] - a[1], b[2] - a[2]];

/** The scene plus a margin: panning keeps the camera target inside it. */
const sceneBounds = ({ shots, floor }: BranchPointersLayout) =>
  boundsOf([...shots.overview.boxes, floor], 3);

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
  // Narrow viewers get a layout of their own and terser ref labels (no path prefixes, no reflog
  // verbs), so that no label covers another.
  const layout = layoutFor(useThree((s) => s.size.width));
  const { floor, shelf } = layout;
  const bounds = useMemo(() => sceneBounds(layout), [layout]);
  const arrows = buildArrows(beat, layout);

  const [floorCenter, floorSize] = [centreOf(floor), sizeOf(floor)];

  return (
    <>
      {/* Commit graph floor */}
      <mesh position={[floorCenter[0], -0.06, floorCenter[2]]}>
        <boxGeometry args={[floorSize[0], 0.12, floorSize[2]]} />
        <meshLambertMaterial color={PALETTE.floor} flatShading />
      </mesh>
      <gridHelper
        args={[floorSize[0], 16, PALETTE.floorEdge, PALETTE.floorEdge]}
        position={[floorCenter[0], 0.001, floorCenter[2]]}
        scale={[1, 1, floorSize[2] / floorSize[0]]}
      />
      <RegionLabel {...CAPTION} position={[floor[0][0] + 0.3, 0.02, floor[1][2]]}>
        COMMIT GRAPH
      </RegionLabel>

      {/* Refs shelf (.git/) and the reflog's lower wing */}
      {[shelf, layout.wing].map((box, i) => (
        <mesh key={i} position={centreOf(box)}>
          <boxGeometry args={sizeOf(box)} />
          <meshLambertMaterial color={PALETTE.shelf} flatShading />
        </mesh>
      ))}
      <RegionLabel {...CAPTION} position={layout.refsCaption}>
        REFS <span className="font-normal tracking-normal text-orange-500">.git/</span>
      </RegionLabel>

      {commits.map(({ item, exiting }) => (
        <CommitView
          key={item.id}
          commit={item}
          exiting={exiting}
          focused={isFocused(beat, item.id)}
          layout={layout}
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
          layout={layout}
        />
      ))}

      {reflog && <ReflogCard reflog={reflog} beat={beat} instant={instant} layout={layout} />}

      {arrows.map((a) => (
        <ArrowView key={a.id} spec={a} instant={instant} />
      ))}

      <LabelFramer />
      <StoryCamera
        shot={layout.shots[beat.shot]}
        bounds={bounds}
        camera={camera}
        instant={instant}
      />
    </>
  );
};

const BranchPointers3D: React.FC<BranchPointers3DProps> = (props) => (
  <GraphCanvas
    label={`3D view of branch pointers: ${props.beat.title}`}
    description={props.beat.caption}
    zoom={30}
  >
    <Scene {...props} />
  </GraphCanvas>
);

export default BranchPointers3D;
