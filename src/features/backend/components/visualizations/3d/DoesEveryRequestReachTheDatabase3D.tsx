import React, { useMemo } from 'react';
import { Line } from '@react-three/drei';
import type { CameraState, V3 } from '../../../../../shared/components/viz/viewerCamera';
import { LabelFramer, StoryCamera } from '../../../../../shared/viz3d/camera';
import { boundsOf } from '../../../../../shared/viz3d/frameShot';
import { MONO } from '../../../../../shared/viz3d/primitives';
import { Label } from '../../../../../shared/viz3d/primitives.labels';
import { Arrow } from '../../../../../shared/viz3d/commitgraph/arrows';
import { CardSlab, FocusPad } from '../../../../../shared/viz3d/commitgraph/blocks';
import { GraphCanvas } from '../../../../../shared/viz3d/commitgraph/GraphCanvas';
import {
  TIERS,
  isFocused,
  type StoryBeat,
} from '../../../utils/doesEveryRequestReachTheDatabaseStory';
import { useStoryMotion, type StoryMotion } from '../doesEveryRequestReachTheDatabaseMotion';
import {
  BLOCKS,
  DIRECTIONS,
  SCENE_BOXES,
  SHOTS,
  HEAD,
  counterParts,
  linkLabelsOf,
  sceneLinksOf,
  tierLabelsOf,
  type LabelLine,
  type SceneLabel,
  type SceneLink,
} from './doesEveryRequestReachTheDatabaseLayout';

/**
 * 3D renderer for the Does Every Request Reach the Database? story. Pure view: everything it
 * draws comes from `beat`, and every position and label from the layout file beside it.
 *
 * THREE.JS SIDE: the story section loads this only through `React.lazy`.
 */

export interface DoesEveryRequestReachTheDatabase3DProps {
  beat: StoryBeat;
  /** The learner's camera: view preset, Hold view, pan mode and one-shot commands. */
  camera: CameraState;
  /** Reduced motion: no tweening, instant camera cuts. */
  instant?: boolean;
}

/** The same roles as in 2D. */
const PALETTE = {
  block: '#e2e8f0',
  idle: '#cbd5e1',
  waiting: '#94a3b8',
  request: '#4338ca',
  answer: '#047857',
} as const;

const TONE: Record<LabelLine['tone'], string> = {
  name: 'font-bold text-slate-800',
  state: 'text-slate-600',
  old: 'font-semibold text-rose-700',
  request: 'font-semibold text-indigo-700',
  answer: 'font-semibold text-emerald-700',
};

const BOUNDS = boundsOf(SCENE_BOXES, 1.5);

const middle = (a: V3, b: V3): V3 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];

const ArrowView: React.FC<{ arrow: SceneLink['arrows'][number]; instant: boolean }> = ({
  arrow: { kind, start, end },
  instant,
}) => {
  const arc = useMemo(() => ({ start, mid: middle(start, end), end }), [start, end]);
  return <Arrow arc={arc} color={PALETTE[kind]} lineWidth={3.5} head={HEAD} instant={instant} />;
};

const LabelView: React.FC<{ label: SceneLabel; onLink: boolean; instant: boolean }> = ({
  label: { id, position, lines, pending, left, focused, old },
  onLink,
  instant,
}) => (
  <Label
    position={position}
    anchor={`translate(${-100 * left}%, -50%)`}
    instant={instant}
    attrs={{ 'data-label': id }}
    className={`border bg-white/95 px-0.5 text-[11px] leading-[13px] ${onLink ? '' : 'py-0.5'} ${
      old ? 'border-rose-700' : focused ? 'border-amber-500' : 'border-slate-300'
    }`}
    style={{ fontFamily: MONO }}
  >
    {lines.map(({ text, tone, strong }) => (
      <div key={text} className={`${TONE[tone]} ${strong ? 'bg-amber-100' : ''}`}>
        {text}
      </div>
    ))}
    {/* Room for the hops that have not appeared yet */}
    {Array.from({ length: pending }, (_, i) => (
      <div key={i} aria-hidden className="h-[13px]" />
    ))}
  </Label>
);

type SceneProps = Required<DoesEveryRequestReachTheDatabase3DProps> & { motion: StoryMotion };

const Scene: React.FC<SceneProps> = ({ beat, camera, instant, motion: { state, shown } }) => (
  <>
    {TIERS.map((tier) => {
      const { x, z, size } = BLOCKS[tier];
      return (
        <group key={tier} position={[x, 0, z]}>
          {isFocused(beat, tier) && <FocusPad w={size[0] + 0.3} d={size[2] + 0.3} />}
          <CardSlab size={size} radius={0.05} color={PALETTE.block} instant={instant} />
        </group>
      );
    })}

    {sceneLinksOf(beat, state, shown).map(({ id, start, end, state: use, arrows }) => (
      <React.Fragment key={id}>
        {use !== 'used' && (
          <Line
            points={[start, end]}
            color={use === 'waiting' ? PALETTE.waiting : PALETTE.idle}
            lineWidth={use === 'waiting' ? 3.5 : 1}
          />
        )}
        {arrows.map((arrow) => (
          // Each beat's hop is a new message, also on a link that the last beat used
          <ArrowView key={`${beat.id} ${arrow.kind}`} arrow={arrow} instant={instant} />
        ))}
      </React.Fragment>
    ))}

    {tierLabelsOf(beat, state).map((label) => (
      <LabelView key={label.id} label={label} onLink={false} instant={instant} />
    ))}
    {linkLabelsOf(beat, shown).map((label) => (
      <LabelView key={`${beat.id} ${label.id}`} label={label} onLink instant={instant} />
    ))}

    <LabelFramer />
    <StoryCamera
      shot={SHOTS[beat.shot]}
      bounds={BOUNDS}
      camera={camera}
      instant={instant}
      directions={DIRECTIONS}
    />
  </>
);

const DoesEveryRequestReachTheDatabase3D: React.FC<DoesEveryRequestReachTheDatabase3DProps> = ({
  beat,
  camera,
  instant = false,
}) => {
  const motion = useStoryMotion(beat, instant);
  const [reads, time] = counterParts(motion.state);
  const marked = isFocused(beat, 'database.reads');
  return (
    <div className="relative h-full w-full">
      <GraphCanvas
        label={`3D view of the tiers: ${beat.title}`}
        description={beat.caption}
        zoom={40}
      >
        <Scene beat={beat} camera={camera} instant={instant} motion={motion} />
      </GraphCanvas>
      <div
        data-testid="counter"
        className="pointer-events-none absolute left-2 top-2 rounded-md border border-slate-200 bg-white/95 px-2 py-1 font-mono text-[11px] leading-4 text-slate-800 shadow-sm"
      >
        <span
          data-marked={marked}
          className={marked ? 'rounded-sm bg-amber-100 font-bold ring-2 ring-amber-500' : ''}
        >
          {reads}
        </span>
        {time}
      </div>
    </div>
  );
};

export default DoesEveryRequestReachTheDatabase3D;
