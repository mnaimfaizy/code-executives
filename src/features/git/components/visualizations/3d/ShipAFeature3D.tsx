import React, { useMemo, useRef } from 'react';
import { usePresence } from '../../../../../shared/hooks/usePresence';
import { useFrame, useThree } from '@react-three/fiber';
import { Edges, Line, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import {
  GRAPH_REGIONS,
  SCENARIO,
  getPullRequestCheck,
  getPullRequestTargets,
  getTrackingLinks,
  hasHeadBadge,
  isFocused,
  isStale,
  type CastId,
  type Cell,
  type Commit,
  type Crossing,
  type GraphRegionId,
  type PullRequest,
  type RefCard,
  type ScenarioBeat,
  type TrackingLink,
} from '../../../utils/shipAFeatureScenario';
import type { CameraState } from '../../../../../shared/components/viz/viewerCamera';
import { LabelFramer, StoryCamera } from '../../../../../shared/viz3d/camera';
import { boundsOf, type V3 } from '../../../../../shared/viz3d/frameShot';
import { MONO } from '../../../../../shared/viz3d/primitives';
import { Arrow, ArrowHead } from '../../../../../shared/viz3d/commitgraph/arrows';
import {
  CardSlab,
  CommitBlock,
  FocusPad,
  type CommitBlockStyle,
} from '../../../../../shared/viz3d/commitgraph/blocks';
import { GraphCanvas } from '../../../../../shared/viz3d/commitgraph/GraphCanvas';
import { CommitName, GraphLabel } from '../../../../../shared/viz3d/commitgraph/labels';
import { parentArc } from '../../../../../shared/viz3d/commitgraph/layout';
import {
  GRAPH_LINE,
  GRAPH_PALETTE,
  STATE_TAG,
} from '../../../../../shared/viz3d/commitgraph/theme';
import {
  CARD_D,
  HALF,
  PLAT_H,
  PW,
  REGIONS,
  at,
  blockPos,
  cardBase,
  cardWidth,
  layoutFor,
  platformBox,
  railCell,
  shotFor,
  stackedCrossing,
  stackedLink,
  type ShipLayout,
} from './shipAFeatureLayout';

/**
 * 3D renderer for the "Shipping a feature" scenario. Pure view: everything it draws comes from
 * `beat`. Style rules (docs/3D-Visualization-Standard.md): isometric-style orthographic camera,
 * flat-shaded limited palette, DOM labels that always face the viewer, preset shot per beat.
 *
 * Space: each cast member owns a platform, laid out like the 2D view. Your clone (back left)
 * and origin (back right) face each other across a gutter; Sam's clone and the CI runner sit in
 * front; in a portrait viewer they stand in one column. A clone platform holds a commit grid (4 x 3) and, in front of it, a rail of upright ref
 * cards. Tracking links cross the gutter from a clone's remote-tracking card to origin's branch
 * card; a pushed or fetched commit glides along its row from one platform to the other.
 */

export interface ShipAFeature3DProps {
  beat: ScenarioBeat;
  /** The learner's camera: view preset, Hold view, pan mode and one-shot commands. */
  camera: CameraState;
  /** Reduced motion: no tweening, instant camera cuts. */
  instant?: boolean;
}

/** The graph's own colours, and the ones only this scenario has. */
const PALETTE = {
  ...GRAPH_PALETTE,
  remote: '#7dd3fc',
  prOpen: '#86efac',
  prMerged: '#c4b5fd',
  ci: '#6ee7b7',
  ghost: '#38bdf8',
};

const PLATFORM_STYLE: Record<CastId, { top: string; side: string; accent: string }> = {
  you: { top: '#fff7ed', side: '#fed7aa', accent: '#ea580c' },
  sam: { top: '#fdf2f8', side: '#fbcfe8', accent: '#db2777' },
  origin: { top: '#f8fafc', side: '#cbd5e1', accent: '#475569' },
  ci: { top: '#ecfdf5', side: '#a7f3d0', accent: '#059669' },
};

const LINE = {
  ...GRAPH_LINE,
  link: '#0ea5e9',
  stale: '#e11d48',
  crossing: '#0284c7',
};
const LINK_HEAD = { radius: 0.13, length: 0.32 };
const PARENT_HEAD = { radius: 0.13 * 0.8, length: 0.32 * 0.8 };

const BLOCK_LOOK: Omit<CommitBlockStyle, 'size'> = {
  radius: 0.1,
  unreachableOpacity: 0.3,
  riseRate: 6,
};
/** Parent arrows are flatter than the kit's: these blocks are smaller and closer together. */
const PARENT_ARC = { height: 0.5, lean: 0.1, gap: 0.05, lift: 0.4, forkLift: 0.15 };
/** Viewer width (px) under which labels switch to their compact form. */
const COMPACT_BELOW = 700;

/** The isometric preset turned a little toward the front: the scene is two platforms wide. */
const DIRECTIONS = { iso: [0.8, 10, 11] as V3 };

// ---- Helpers --------------------------------------------------------------------------

const Pill: React.FC<{ className: string; children: React.ReactNode }> = ({
  className,
  children,
}) => (
  <span className={`rounded-full px-1.5 text-[11px] font-bold leading-4 ${className}`}>
    {children}
  </span>
);

// ---- Platforms -------------------------------------------------------------------------

const Platform: React.FC<{
  id: CastId;
  layout: ShipLayout;
  acting: boolean;
  compact: boolean;
  instant: boolean;
}> = ({ id, layout, acting, compact, instant }) => {
  const { x, z } = layout.platform[id];
  const d = layout.depth[id];
  const style = PLATFORM_STYLE[id];
  const member = SCENARIO.cast.find((m) => m.id === id)!;
  return (
    <group>
      <mesh position={[x, -PLAT_H / 2, z + d / 2]}>
        <boxGeometry args={[PW, PLAT_H, d]} />
        <meshLambertMaterial color={style.side} flatShading />
      </mesh>
      <mesh position={[x, 0.002, z + d / 2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[PW - 0.2, d - 0.2]} />
        <meshLambertMaterial color={style.top} />
      </mesh>
      {acting && (
        // The acting member's platform gets an accent rim.
        <mesh position={[x, -PLAT_H / 2, z + d / 2]}>
          <boxGeometry args={[PW + 0.02, PLAT_H + 0.02, d + 0.02]} />
          <meshBasicMaterial visible={false} />
          <Edges color={style.accent} lineWidth={2.5} />
        </mesh>
      )}
      <GraphLabel
        position={at(layout, id, -HALF + 0.3, 0.01, layout.headerZ)}
        anchor="translate(0, -50%)"
        instant={instant}
        attrs={{ 'data-region-tag': id }}
        className={`border px-2 py-0.5 text-[11px] leading-4 ${
          acting ? 'border-slate-300' : 'border-transparent'
        }`}
      >
        <div className="flex items-center gap-1.5">
          <span className="text-[13px] font-bold" style={{ color: style.accent }}>
            {member.name}
          </span>
          <span className="text-slate-500">{member.role}</span>
          {acting && (
            <span
              className="rounded-full px-1.5 text-[11px] font-bold leading-4 text-white"
              style={{ background: style.accent }}
            >
              acting
            </span>
          )}
        </div>
        {!compact && <div className="text-slate-500">{member.copy}</div>}
      </GraphLabel>
    </group>
  );
};

// ---- Commits ---------------------------------------------------------------------------

const CommitView: React.FC<{
  commit: Commit;
  exiting: boolean;
  focused: boolean;
  /** Seconds to wait before growing in: a crossing commit lands when its ghost arrives. */
  enterDelay: number;
  /** A wide label leans toward an empty neighbour cell. */
  lean: 'left' | 'right' | 'centre';
  layout: ShipLayout;
  instant: boolean;
}> = ({ commit, exiting, focused, enterDelay, lean, layout, instant }) => {
  const wide = STATE_TAG[commit.state] !== null;
  const anchor =
    wide && lean === 'left'
      ? 'translate(calc(-100% + 24px), -50%)'
      : wide && lean === 'right'
        ? 'translate(-24px, -50%)'
        : 'translate(-50%, -50%)';
  return (
    <CommitBlock
      position={blockPos(layout, commit.region, commit.cell)}
      look={{ ...BLOCK_LOOK, size: layout.block }}
      state={commit.state}
      exiting={exiting}
      focused={focused}
      enterDelay={enterDelay}
      instant={instant}
    >
      {/* The label sits on the block's top face; arrows land on its sides. */}
      {(landed) => (
        <GraphLabel
          position={[0, layout.block[1], 0]}
          anchor={anchor}
          opacity={exiting || !landed ? 0 : 1}
          instant={instant}
          attrs={{ 'data-commit': commit.id, 'data-state': commit.state }}
          className={`border px-1.5 text-[11px] leading-4 ${
            focused
              ? 'border-2 border-amber-400'
              : commit.state === 'unreachable'
                ? 'border-rose-300'
                : 'border-slate-200'
          }`}
        >
          <CommitName id={commit.sha} state={commit.state} />
        </GraphLabel>
      )}
    </CommitBlock>
  );
};

// ---- Ref cards ---------------------------------------------------------------------------

/** An upright card on a rail, on an amber pad when focused; its DOM label covers the front face. */
const RailCard: React.FC<{
  width: number;
  height: number;
  color: string;
  exiting: boolean;
  faded: boolean;
  focused: boolean;
  instant: boolean;
}> = ({ width, height, color, exiting, faded, focused, instant }) => (
  <>
    {focused && !exiting && <FocusPad w={width + 0.4} d={CARD_D + 0.7} />}
    <CardSlab
      size={[width, height, CARD_D]}
      radius={0.06}
      color={color}
      exiting={exiting}
      faded={faded}
      instant={instant}
    />
  </>
);

const RefCardView: React.FC<{
  beat: ScenarioBeat;
  card: RefCard;
  exiting: boolean;
  layout: ShipLayout;
  compact: boolean;
  instant: boolean;
}> = ({ beat, card, exiting, layout, compact, instant }) => {
  const focused = isFocused(beat, card.id);
  const remote = card.kind === 'remote-tracking';
  const deleted = card.state === 'deleted';
  const head = hasHeadBadge(beat, card.id);
  const stale = remote && isStale(beat, card.id);
  const w = cardWidth(layout, card.region, card.slot);
  return (
    <group position={cardBase(layout, card.region, card.slot)}>
      <RailCard
        width={w}
        height={layout.cardH}
        color={remote ? PALETTE.remote : PALETTE.branch}
        exiting={exiting}
        faded={deleted}
        focused={focused}
        instant={instant}
      />
      <GraphLabel
        position={[0, layout.cardH / 2, CARD_D / 2 + 0.02]}
        anchor="translate(-50%, -50%)"
        opacity={exiting ? 0 : deleted ? 0.75 : 1}
        instant={instant}
        attrs={{ 'data-ref': card.id, 'data-state': card.state }}
        className={`border px-1.5 text-[11px] leading-4 ${
          focused
            ? 'border-2 border-amber-400'
            : deleted
              ? 'border-dashed border-rose-300'
              : remote
                ? 'border-sky-300'
                : 'border-orange-300'
        }`}
      >
        <div
          className={`${compact ? 'font-medium' : 'font-bold'} ${
            deleted ? 'text-slate-500 line-through' : 'text-slate-900'
          }`}
        >
          {card.name}
        </div>
        <div className="flex items-center gap-1.5">
          <span
            style={{ fontFamily: MONO }}
            className={`font-bold ${remote ? 'text-sky-700' : 'text-orange-700'}`}
          >
            {`→ ${card.target}`}
          </span>
          {head && <Pill className="bg-pink-100 text-pink-700">HEAD</Pill>}
          {stale && <Pill className="bg-rose-100 text-rose-700">stale</Pill>}
          {deleted && <Pill className="bg-rose-100 text-rose-700">deleted</Pill>}
        </div>
      </GraphLabel>
    </group>
  );
};

const PRCardView: React.FC<{
  beat: ScenarioBeat;
  shown: PullRequest;
  exiting: boolean;
  layout: ShipLayout;
  instant: boolean;
}> = ({ beat, shown, exiting, layout, instant }) => {
  const { x, z, w, h } = layout.pr;
  const focused = isFocused(beat, shown.id);
  const targets = getPullRequestTargets(beat);
  const check = getPullRequestCheck(beat);
  const merged = shown.state === 'merged';
  const sha = (target?: string | null) => (
    <span style={{ fontFamily: MONO }} className="font-bold text-orange-700">
      {target ?? '—'}
    </span>
  );
  return (
    <group position={at(layout, 'origin', x, 0, z)}>
      <RailCard
        width={w}
        height={h}
        color={merged ? PALETTE.prMerged : PALETTE.prOpen}
        exiting={exiting}
        faded={false}
        focused={focused}
        instant={instant}
      />
      <GraphLabel
        position={[0, h / 2, CARD_D / 2 + 0.02]}
        anchor="translate(-50%, -50%)"
        opacity={exiting ? 0 : 1}
        instant={instant}
        attrs={{ 'data-pr': shown.id, 'data-state': shown.state }}
        className={`border px-2 py-0.5 text-[11px] leading-4 ${
          focused ? 'border-2 border-amber-400' : merged ? 'border-violet-300' : 'border-green-400'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-[13px] font-bold text-slate-900">{`PR #${shown.number}`}</span>
          <Pill
            className={merged ? 'bg-violet-100 text-violet-700' : 'bg-green-100 text-green-700'}
          >
            {shown.state}
          </Pill>
        </div>
        {layout.stacked ? (
          // Half the column wide: each branch shares its line with the commit it names.
          <div className="text-slate-700">
            <div>
              {shown.head} {sha(targets?.head)}
            </div>
            <div>
              {`→ ${shown.base}`} {sha(targets?.base)}
            </div>
          </div>
        ) : (
          <>
            <div style={{ fontFamily: MONO }} className="text-slate-700">
              {`${shown.head} → ${shown.base}`}
            </div>
            <div className="text-slate-500">
              head {sha(targets?.head)} base {sha(targets?.base)}
            </div>
          </>
        )}
        <div
          className={`font-bold ${
            check === 'passed'
              ? 'text-emerald-600'
              : check === 'pending'
                ? 'text-amber-600'
                : 'text-slate-400'
          }`}
        >
          {check === 'none' ? 'no check yet' : `check ${check}`}
        </div>
      </GraphLabel>
    </group>
  );
};

// ---- CI runner ---------------------------------------------------------------------------

const JOB_DETAIL = {
  idle: 'waits for a pull request',
  running: 'running the tests on the merge result',
  passed: 'tests passed on the merge result',
} as const;
/** Half a column wide, the job and the checkout stand side by side. */
const JOB_DETAIL_SHORT: Record<keyof typeof JOB_DETAIL, string> = {
  idle: 'waits for a PR',
  running: 'tests the merge',
  passed: 'the merge passed',
};

const CICards: React.FC<{ beat: ScenarioBeat; layout: ShipLayout; instant: boolean }> = ({
  beat,
  layout,
  instant,
}) => {
  const { job, checkout } = beat.ci;
  const jobFocused = isFocused(beat, job.id);
  const coFocused = isFocused(beat, checkout.id);
  const jobCard = layout.ciCards[job.slot];
  const coCard = layout.ciCards[checkout.slot];
  const jobPill =
    job.state === 'passed'
      ? 'bg-emerald-100 text-emerald-700'
      : job.state === 'running'
        ? 'bg-amber-100 text-amber-700'
        : 'bg-slate-100 text-slate-500';
  return (
    <>
      <group position={at(layout, 'ci', jobCard.x, 0, jobCard.z)}>
        <RailCard
          width={jobCard.w}
          height={layout.cardH}
          color={PALETTE.ci}
          exiting={false}
          faded={job.state === 'idle'}
          focused={jobFocused}
          instant={instant}
        />
        <GraphLabel
          position={[0, layout.cardH / 2, CARD_D / 2 + 0.02]}
          anchor="translate(-50%, -50%)"
          instant={instant}
          attrs={{ 'data-ci': job.id, 'data-state': job.state }}
          className={`border ${layout.stacked ? 'px-1' : 'px-2'} text-[11px] leading-4 ${
            jobFocused ? 'border-2 border-amber-400' : 'border-emerald-300'
          }`}
        >
          <div className="flex items-center gap-1.5">
            <span className="font-bold text-slate-900">job</span>
            <span style={{ fontFamily: MONO }} className="text-slate-600">
              test
            </span>
            <Pill className={jobPill}>{job.state}</Pill>
          </div>
          <div className="text-slate-500">
            {(layout.stacked ? JOB_DETAIL_SHORT : JOB_DETAIL)[job.state]}
          </div>
        </GraphLabel>
      </group>
      <group position={at(layout, 'ci', coCard.x, 0, coCard.z)}>
        <RailCard
          width={coCard.w}
          height={layout.cardH}
          color={PALETTE.ci}
          exiting={false}
          faded={!checkout.ref}
          focused={coFocused}
          instant={instant}
        />
        <GraphLabel
          position={[0, layout.cardH / 2, CARD_D / 2 + 0.02]}
          anchor="translate(-50%, -50%)"
          instant={instant}
          attrs={{ 'data-ci': checkout.id }}
          className={`border ${layout.stacked ? 'px-1' : 'px-2'} text-[11px] leading-4 ${
            coFocused ? 'border-2 border-amber-400' : 'border-emerald-300'
          }`}
        >
          <div className="font-bold text-slate-900">checkout</div>
          <div
            style={{ fontFamily: MONO }}
            className={checkout.ref ? 'font-bold text-emerald-700' : 'text-slate-400'}
          >
            {checkout.ref ?? (layout.stacked ? 'nothing yet' : 'nothing checked out')}
          </div>
        </GraphLabel>
      </group>
    </>
  );
};

// ---- Lines ---------------------------------------------------------------------------------

const ParentArrows: React.FC<{ beat: ScenarioBeat; layout: ShipLayout }> = ({ beat, layout }) => (
  <>
    {GRAPH_REGIONS.flatMap((r) => {
      const commits = beat.regions[r].commits;
      return commits.flatMap((child) =>
        child.parents.flatMap((sha) => {
          const parent = commits.find((c) => c.sha === sha);
          if (!parent) return [];
          const faded = child.state !== 'live';
          return [
            // Parents never change, so these arrows are drawn in place, with nothing to swing.
            <Arrow
              key={`${child.id}>${sha}`}
              arc={parentArc(
                blockPos(layout, r, child.cell),
                blockPos(layout, r, parent.cell),
                layout.block,
                PARENT_ARC
              )}
              color={LINE.parent}
              lineWidth={2}
              head={PARENT_HEAD}
              dashed={faded}
              dashSize={0.18}
              gapSize={0.12}
              opacity={faded ? 0.6 : 1}
              instant
            />,
          ];
        })
      );
    })}
  </>
);

const REMOTE_SLOT: Record<string, number> = { main: 0, 'rate-limit': 1, 'feature/search': 2 };
const vec = (p: V3) => new THREE.Vector3(...p);
const v3 = (p: THREE.Vector3): V3 => [p.x, p.y, p.z];
/** A smooth curve through every point. */
const through = (points: V3[]) => new THREE.CatmullRomCurve3(points.map(vec));

/**
 * Tracking link: from the clone's remote-tracking card to the side of origin's branch card that
 * faces it. Your links cross the gutter at their own row and land high; Sam's climb the gutter
 * from the front and land low, so the two never meet.
 */
function linkCurve(
  beat: ScenarioBeat,
  link: TrackingLink,
  layout: ShipLayout
): THREE.Curve<THREE.Vector3> | null {
  const local = beat.regions[link.local.split('.')[0] as GraphRegionId].refs.find(
    (r) => r.id === link.local
  );
  if (!local) return null;
  const slot = REMOTE_SLOT[link.remote.slice('origin.'.length)];
  if (layout.stacked) return through(stackedLink(layout, local, slot));
  const { cardH } = layout;
  const [sx, , sz] = cardBase(layout, local.region, local.slot);
  const [ex, , ez] = cardBase(layout, 'origin', slot);
  const start = vec([
    sx + cardWidth(layout, local.region, local.slot) / 2 + 0.02,
    cardH * 0.55,
    sz,
  ]);
  const endX = ex - cardWidth(layout, 'origin', slot) / 2 - 0.04;
  if (local.region === 'you') {
    const end = vec([endX, cardH * 0.7, ez]);
    const mid = start
      .clone()
      .lerp(end, 0.5)
      .setY(cardH + 0.4);
    return new THREE.QuadraticBezierCurve3(start, mid, end);
  }
  const end = vec([endX, cardH * 0.3, ez + CARD_D * 0.2]);
  const front = railCell(layout, 'origin', slot).col === 1;
  return new THREE.CubicBezierCurve3(
    start,
    start.clone().add(vec([1.4, 0, front ? -1.5 : -1])),
    // A card in origin's right column is reached through the gap between the rail columns.
    end.clone().add(vec(front ? [-0.9, 0, 2.6] : [-1.2, 0, 1.6])),
    end
  );
}

/** Points of `curve` between `t0` and `t1`. */
const piece = (curve: THREE.Curve<THREE.Vector3>, t0: number, t1: number, n = 24): V3[] =>
  Array.from({ length: n + 1 }, (_, i) => v3(curve.getPoint(t0 + ((t1 - t0) * i) / n)));

const TrackingLinks: React.FC<{ beat: ScenarioBeat; layout: ShipLayout }> = ({ beat, layout }) => (
  <>
    {getTrackingLinks(beat).map((l) => {
      const curve = linkCurve(beat, l, layout);
      if (!curve) return null;
      const focused = isFocused(beat, l.local) || isFocused(beat, l.remote);
      const color = l.stale ? LINE.stale : focused ? LINE.focus : LINE.link;
      const lineWidth = focused ? 3.5 : 2.5;
      // Stale: the link is broken in the middle, in the warning colour. Stacked links are longer.
      const gap = layout.stacked ? 0.04 : 0.08;
      const pieces = l.stale
        ? [piece(curve, 0, 0.5 - gap), piece(curve, 0.5 + gap, 1)]
        : [piece(curve, 0, 1)];
      const end = v3(curve.getPoint(1));
      return (
        <group key={l.id} userData={{ link: l.id, stale: l.stale }}>
          {pieces.map((pts, i) => (
            <Line key={i} points={pts} color={color} lineWidth={lineWidth} />
          ))}
          {l.remoteTarget ? (
            <ArrowHead from={v3(curve.getPoint(0.96))} end={end} color={color} head={LINK_HEAD} />
          ) : (
            // origin's branch is gone: the link ends in a cross.
            <group position={end}>
              {[1, -1].map((s) => (
                <mesh key={s} rotation={[0, 0, (s * Math.PI) / 4]}>
                  <boxGeometry args={[0.5, 0.08, 0.08]} />
                  <meshBasicMaterial color={LINE.stale} />
                </mesh>
              ))}
            </group>
          )}
        </group>
      );
    })}
  </>
);

// ---- Crossings ------------------------------------------------------------------------------

const CROSS_PERIOD = 2.8; // seconds per glide, repeated while the beat is on screen
const CROSS_DELAY = 1.1; // the arriving commit grows in after the first glide

/**
 * A commit copied between regions: a track runs along the lane in front of its row, from the
 * source block's side, across the gutter, into the target block's side. A ghost of the commit
 * glides along it.
 */
function crossingCurve(c: Crossing, cell: Cell, layout: ShipLayout): THREE.Curve<THREE.Vector3> {
  if (layout.stacked) return through(stackedCrossing(layout, c.from, c.to, cell));
  const { block } = layout;
  const [sx, , sz] = blockPos(layout, c.from, cell);
  const [ex, , ez] = blockPos(layout, c.to, cell);
  const dir = Math.sign(ex - sx);
  const y = block[1] * 0.5;
  const start = new THREE.Vector3(sx + (dir * block[0]) / 2, y, sz);
  const end = new THREE.Vector3(ex - (dir * block[0]) / 2 - dir * 0.05, y, ez);
  const lane = 0.95;
  return new THREE.CubicBezierCurve3(
    start,
    new THREE.Vector3(start.x + dir * 1.6, 0.08, sz + lane),
    new THREE.Vector3(end.x - dir * 1.6, 0.08, ez + lane),
    end
  );
}

const CrossingView: React.FC<{
  crossing: Crossing;
  cell: Cell;
  layout: ShipLayout;
  instant: boolean;
}> = ({ crossing, cell, layout, instant }) => {
  const { block } = layout;
  const curve = useMemo(() => crossingCurve(crossing, cell, layout), [crossing, cell, layout]);
  const ghost = useRef<THREE.Group>(null);
  const mat = useRef<THREE.MeshLambertMaterial>(null);
  const t = useRef(0);

  useFrame((_, dt) => {
    if (!ghost.current || !mat.current || instant) return;
    t.current = (t.current + dt / CROSS_PERIOD) % 1;
    const k = t.current;
    const u = THREE.MathUtils.smoothstep(k, 0.08, 0.7);
    ghost.current.position.copy(curve.getPoint(u));
    ghost.current.position.y = 0;
    mat.current.opacity = k < 0.08 ? k / 0.08 : k > 0.75 ? Math.max(0, 1 - (k - 0.75) / 0.2) : 1;
  });

  const points = useMemo(() => piece(curve, 0, 1), [curve]);
  const end = points[points.length - 1];
  return (
    <group>
      <Line
        points={points}
        color={LINE.crossing}
        lineWidth={2.5}
        dashed
        dashSize={0.3}
        gapSize={0.18}
      />
      <ArrowHead from={v3(curve.getPoint(0.95))} end={end} color={LINE.crossing} head={LINK_HEAD} />
      {!instant && (
        <group ref={ghost} position={points[0]}>
          <RoundedBox
            args={[block[0] * 0.9, block[1] * 0.9, block[2] * 0.9]}
            radius={0.1}
            smoothness={3}
            position={[0, block[1] / 2, 0]}
          >
            <meshLambertMaterial ref={mat} color={PALETTE.ghost} transparent opacity={0} />
          </RoundedBox>
        </group>
      )}
    </group>
  );
};

// ---- Scene ----------------------------------------------------------------------------------

const commitKey = (c: Commit) => c.id;
const cardKey = (c: RefCard) => c.id;
const prKey = (p: PullRequest) => p.id;

/** A tagged (wide) label leans toward whichever neighbour cell is empty. */
function leanOf(commits: Commit[], c: Commit, cols: number): 'left' | 'right' | 'centre' {
  const taken = (col: number) =>
    commits.some((o) => o.cell.row === c.cell.row && o.cell.col === col);
  if (!taken(c.cell.col - 1) && c.cell.col > 0) return 'left';
  if (!taken(c.cell.col + 1) && c.cell.col < cols - 1) return 'right';
  return 'centre';
}

const Scene: React.FC<ShipAFeature3DProps> = ({ beat, camera, instant = false }) => {
  const allCommits = useMemo(() => GRAPH_REGIONS.flatMap((r) => beat.regions[r].commits), [beat]);
  const allCards = useMemo(() => GRAPH_REGIONS.flatMap((r) => beat.regions[r].refs), [beat]);
  const commits = usePresence(allCommits, commitKey, 700);
  const cards = usePresence(allCards, cardKey, 500);
  const showLinks = beat.shot === 'overview' || beat.shot === 'bridge';
  const arriving = new Set(beat.crossings.map((c) => `${c.to}.${c.sha}`));
  const prList = useMemo(() => (beat.regions.origin.pr ? [beat.regions.origin.pr] : []), [beat]);
  const prs = usePresence(prList, prKey, 500);
  // Narrow viewers get terser labels (no region blurb, lighter ref names) to keep them apart.
  const { width, height } = useThree((s) => s.size);
  const layout = layoutFor(width, height);
  const compact = layout.stacked || width < COMPACT_BELOW;
  const bounds = useMemo(
    () =>
      boundsOf(
        REGIONS.map((r) => platformBox(layout, r)),
        3
      ),
    [layout]
  );

  return (
    <>
      {REGIONS.map((id) => (
        <Platform
          key={id}
          id={id}
          layout={layout}
          acting={beat.actor === id}
          compact={compact}
          instant={instant}
        />
      ))}

      {commits.map(({ item, exiting }) => (
        <CommitView
          key={item.id}
          commit={item}
          exiting={exiting}
          focused={isFocused(beat, item.id)}
          enterDelay={arriving.has(item.id) ? CROSS_DELAY : 0}
          lean={leanOf(beat.regions[item.region].commits, item, layout.colX.length)}
          layout={layout}
          instant={instant}
        />
      ))}

      {cards.map(({ item, exiting }) => (
        <RefCardView
          key={item.id}
          beat={beat}
          card={item}
          exiting={exiting}
          layout={layout}
          compact={compact}
          instant={instant}
        />
      ))}
      {prs.map(({ item, exiting }) => (
        <PRCardView
          key={item.id}
          beat={beat}
          shown={item}
          exiting={exiting}
          layout={layout}
          instant={instant}
        />
      ))}
      <CICards beat={beat} layout={layout} instant={instant} />

      <ParentArrows beat={beat} layout={layout} />
      {showLinks && <TrackingLinks beat={beat} layout={layout} />}
      {beat.crossings.map((c) => {
        const cell = beat.regions[c.to].commits.find((x) => x.sha === c.sha)?.cell;
        return cell ? (
          <CrossingView
            key={`${beat.id}:${c.id}`}
            crossing={c}
            cell={cell}
            layout={layout}
            instant={instant}
          />
        ) : null;
      })}

      <LabelFramer />
      <StoryCamera
        shot={shotFor(layout, beat.shot)}
        bounds={bounds}
        camera={camera}
        instant={instant}
        directions={DIRECTIONS}
      />
    </>
  );
};

const ShipAFeature3D: React.FC<ShipAFeature3DProps> = (props) => (
  <GraphCanvas
    label={`3D view of shipping a feature: ${props.beat.title}`}
    description={props.beat.caption}
    zoom={20}
    near={-200}
    far={400}
  >
    <Scene {...props} />
  </GraphCanvas>
);

export default ShipAFeature3D;
