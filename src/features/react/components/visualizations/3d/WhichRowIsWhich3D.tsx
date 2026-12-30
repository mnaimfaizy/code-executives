import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import type { CameraState, V3 } from '../../../../../shared/components/viz/viewerCamera';
import { LabelFramer, StoryCamera } from '../../../../../shared/viz3d/camera';
import { boundsOf } from '../../../../../shared/viz3d/frameShot';
import { MONO, damp } from '../../../../../shared/viz3d/primitives';
import { Label, RegionLabel } from '../../../../../shared/viz3d/primitives.labels';
import { Arrow } from '../../../../../shared/viz3d/commitgraph/arrows';
import { FocusPad } from '../../../../../shared/viz3d/commitgraph/blocks';
import { GraphCanvas } from '../../../../../shared/viz3d/commitgraph/GraphCanvas';
import type { StoryBeat } from '../../../utils/whichRowIsWhichStory';
import { useStoryMotion } from '../whichRowIsWhichMotion';
import {
  DIRECTIONS,
  HEAD,
  PAGE_PANEL,
  SCENE_BOXES,
  SHOTS,
  blocksOf,
  captionsOf,
  labelsOf,
  linksOf,
  type Block,
  type Layer,
  type SceneLabel,
  type SceneLink,
} from './whichRowIsWhichLayout';

/**
 * 3D renderer for the Which Row Is Which? story. Pure view: everything it draws comes from
 * `beat`, and every position and label from the layout file beside it.
 *
 * THREE.JS SIDE: the story section loads this only through `React.lazy`.
 */

export interface WhichRowIsWhich3DProps {
  beat: StoryBeat;
  /** The learner's camera: view preset, Hold view, pan mode and one-shot commands. */
  camera: CameraState;
  /** Reduced motion: no tweening, instant camera cuts. */
  instant?: boolean;
}

/** The same hues as in 2D. */
const LAYER_COLOR: Record<Layer, string> = {
  elements: '#7dd3fc',
  fibers: '#6ee7b7',
  page: '#cbd5e1',
};
const PALETTE = {
  panel: '#f1f5f9',
  match: '#475569',
  owns: '#059669',
  way: '#d97706',
  caption: 'var(--color-slate-500)',
} as const;

const BOUNDS = boundsOf(SCENE_BOXES, 1.5);
/** How far the amber frame of a focused block stands out. */
const HALO = 0.22;

const middle = (a: V3, b: V3): V3 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];

/** One element, fiber or row: it grows when it comes, and shrinks between the two parts. */
const BlockView: React.FC<{ block: Block; presence: number; instant: boolean }> = ({
  block: { layer, position, size, focused },
  presence,
  instant,
}) => {
  const group = useRef<THREE.Group>(null);
  const grown = useRef(instant ? 1 : 0);
  const [w, h, d] = size;
  useFrame((_, dt) => {
    if (!group.current) return;
    grown.current = damp(grown.current, 1, instant, dt);
    // A scale of 0 has no inverse
    group.current.scale.setScalar(Math.max(0.001, grown.current * presence));
  });
  return (
    <group position={position}>
      <group ref={group}>
        {focused && (
          // The kit's pad lies on the floor; here it stands behind its block
          <group rotation={[Math.PI / 2, 0, 0]} position={[0, 0, -d / 2 - 0.02]}>
            <FocusPad w={w + HALO} d={h + HALO} opacity={0.9} />
          </group>
        )}
        <RoundedBox args={[w, h, d]} radius={0.05} smoothness={2}>
          <meshLambertMaterial color={LAYER_COLOR[layer]} flatShading />
        </RoundedBox>
      </group>
    </group>
  );
};

const LinkView: React.FC<{ link: SceneLink; presence: number; instant: boolean }> = ({
  link: { kind, start, end, lit, moving },
  presence,
  instant,
}) => {
  const arc = useMemo(() => ({ start, mid: middle(start, end), end }), [start, end]);
  return (
    <Arrow
      arc={arc}
      color={lit ? PALETTE.way : PALETTE[kind]}
      lineWidth={lit ? 3.5 : 2}
      head={HEAD}
      dashed={kind === 'owns'}
      dashSize={0.2}
      gapSize={0.12}
      opacity={presence}
      // The row sets the pace of its own link
      instant={instant || moving}
    />
  );
};

const LabelView: React.FC<{ label: SceneLabel; presence: number; instant: boolean }> = ({
  label: { id, position, lines, focused, opacity },
  presence,
  instant,
}) => (
  <Label
    position={position}
    anchor="translate(-50%, -50%)"
    opacity={presence}
    // `presence` is already a fade
    fadeMs={0}
    instant={instant}
    attrs={{ 'data-row-label': id }}
    className={`border bg-white/95 px-0.5 py-0.5 text-center text-[11px] leading-[13px] text-slate-800 ${
      focused ? 'border-amber-500' : 'border-slate-300'
    }`}
    style={{ fontFamily: MONO }}
  >
    <div style={{ opacity }}>
      {lines.map(({ text, strong }) => (
        <div
          key={text}
          className={strong ? 'rounded-sm bg-amber-100 font-bold text-amber-900' : ''}
        >
          {text}
        </div>
      ))}
    </div>
  </Label>
);

type SceneProps = Required<WhichRowIsWhich3DProps> & {
  /** The beat to draw right now, and how far it is. */
  motion: ReturnType<typeof useStoryMotion>;
};

const Scene: React.FC<SceneProps> = ({ beat, camera, instant, motion }) => {
  const { shown, passed, presence } = motion;
  return (
    <>
      <mesh position={PAGE_PANEL.position}>
        <boxGeometry args={PAGE_PANEL.size} />
        <meshLambertMaterial color={PALETTE.panel} flatShading />
      </mesh>

      {blocksOf(shown, passed).map((block) => (
        <BlockView key={block.id} block={block} presence={presence} instant={instant} />
      ))}
      {linksOf(shown, passed).map((link) => (
        <LinkView key={link.id} link={link} presence={presence} instant={instant} />
      ))}
      {labelsOf(shown, passed).map((label) => (
        <LabelView key={label.id} label={label} presence={presence} instant={instant} />
      ))}
      {captionsOf(beat).map(({ layer, name, position, align }) => (
        <RegionLabel
          key={layer}
          position={position}
          anchor={`translate(${align === 'right' ? '-100%' : '0'}, -100%)`}
          color={PALETTE.caption}
          style={{ fontFamily: MONO, letterSpacing: 0, whiteSpace: 'nowrap' }}
        >
          {name}
        </RegionLabel>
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
};

const WhichRowIsWhich3D: React.FC<WhichRowIsWhich3DProps> = ({ beat, camera, instant = false }) => {
  const motion = useStoryMotion(beat, instant);
  return (
    <GraphCanvas label={`3D view of the list: ${beat.title}`} description={beat.caption} zoom={40}>
      <Scene beat={beat} camera={camera} instant={instant} motion={motion} />
    </GraphCanvas>
  );
};

export default WhichRowIsWhich3D;
