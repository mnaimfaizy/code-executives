/**
 * The solids of a commit graph: commit blocks, ref cards and the pad under a focused one.
 *
 * THREE.JS SIDE: this module imports three, R3F and drei. Import it ONLY from
 * `src/shared/viz3d/` or a renderer that a story section loads with `React.lazy`.
 */
import React, { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Edges, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import type { V3 } from '../../components/viz/viewerCamera';
import { damp } from '../primitives';
import { COMMIT_COLOR, GRAPH_PALETTE, type CommitState } from './theme';

/** Amber footprint under a focused object. */
export const FocusPad: React.FC<{
  w: number;
  d: number;
  y?: number;
  z?: number;
  opacity?: number;
}> = ({ w, d, y = 0.012, z = 0, opacity = 0.6 }) => (
  <mesh position={[0, y, z]} rotation={[-Math.PI / 2, 0, 0]}>
    <planeGeometry args={[w, d]} />
    <meshBasicMaterial color={GRAPH_PALETTE.focus} transparent opacity={opacity} />
  </mesh>
);

/** One story's commit blocks. Every commit in a scene shares it. */
export interface CommitBlockStyle {
  size: V3;
  radius: number;
  /** How solid an unreachable commit stays inside its outline. */
  unreachableOpacity: number;
  /** Speed at which a block rises from the floor and sinks into it. */
  riseRate: number;
}

export interface CommitBlockProps {
  /** Centre of the block's base. */
  position: V3;
  look: CommitBlockStyle;
  state: CommitState;
  /** The commit left the beat and is fading out. */
  exiting: boolean;
  focused: boolean;
  /** Seconds to wait before rising, e.g. until a pushed commit has crossed over. */
  enterDelay?: number;
  instant: boolean;
  /** The commit's label, placed from the centre of its base. `landed` turns true as it rises. */
  children: (landed: boolean) => React.ReactNode;
}

/**
 * A commit: a block on the floor. It rises when it enters, changes colour with its state, and
 * sinks when it leaves or gc collects it. A collected commit leaves a faint footprint.
 */
export const CommitBlock: React.FC<CommitBlockProps> = ({
  position,
  look: { size, radius, unreachableOpacity, riseRate },
  state,
  exiting,
  focused,
  enterDelay = 0,
  instant,
  children,
}) => {
  const group = useRef<THREE.Group>(null);
  const mat = useRef<THREE.MeshLambertMaterial>(null);
  const age = useRef(0);
  const [landed, setLanded] = useState(instant || enterDelay === 0);
  const gone = exiting || state === 'collected';
  const unreachable = state === 'unreachable';
  const color = useMemo(() => new THREE.Color(COMMIT_COLOR[state]), [state]);
  const opacity = gone ? 0 : unreachable ? unreachableOpacity : 1;

  useFrame((_, dt) => {
    if (!group.current || !mat.current) return;
    age.current += dt;
    const waiting = !instant && age.current < enterDelay;
    if (!waiting && !landed) setLanded(true);
    const s = group.current.scale;
    s.x = damp(s.x, gone ? 0.8 : waiting ? 0.2 : 1, instant, dt);
    s.z = s.x;
    s.y = damp(s.y, gone || waiting ? 0.05 : 1, instant, dt, riseRate);
    mat.current.opacity = damp(mat.current.opacity, opacity, instant, dt, 5);
    mat.current.color.lerp(color, instant ? 1 : Math.min(1, dt * 6));
  });

  return (
    <group position={position}>
      {focused && !gone && <FocusPad w={size[0] + 0.45} d={size[2] + 0.45} />}
      {state === 'collected' && !exiting && (
        <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[size[0], size[2]]} />
          <meshBasicMaterial color={GRAPH_PALETTE.unreachable} transparent opacity={0.15} />
        </mesh>
      )}
      <group ref={group} scale={instant ? [1, 1, 1] : [0.2, 0.01, 0.2]}>
        <RoundedBox args={size} radius={radius} smoothness={3} position={[0, size[1] / 2, 0]}>
          <meshLambertMaterial
            ref={mat}
            color={color}
            transparent
            opacity={instant ? opacity : 1}
            flatShading
          />
        </RoundedBox>
        {unreachable && (
          <mesh position={[0, size[1] / 2, 0]}>
            <boxGeometry args={size} />
            <meshBasicMaterial visible={false} />
            <Edges color={GRAPH_PALETTE.unreachable} lineWidth={2} />
          </mesh>
        )}
      </group>
      {children(landed)}
    </group>
  );
};

export interface CardSlabProps {
  size: V3;
  radius: number;
  color: string;
  exiting?: boolean;
  /**
   * Set on a card that can fade (a deleted branch, an idle job): true is faded. Leave it out for
   * a card that never does, which is then drawn as an opaque solid.
   */
  faded?: boolean;
  instant: boolean;
  /** What rises and folds with the card, placed from the centre of its base. */
  children?: React.ReactNode;
}

/**
 * An upright card standing on y = 0: a ref, a reflog, a pull request. It rises when it enters
 * and folds when it leaves. The story puts a `GraphLabel` over its front face.
 */
export const CardSlab: React.FC<CardSlabProps> = ({
  size,
  radius,
  color,
  exiting = false,
  faded,
  instant,
  children,
}) => {
  const group = useRef<THREE.Group>(null);
  const mat = useRef<THREE.MeshLambertMaterial>(null);
  const target = useMemo(() => new THREE.Color(color), [color]);
  useFrame((_, dt) => {
    if (!group.current || !mat.current) return;
    group.current.scale.y = damp(group.current.scale.y, exiting ? 0.01 : 1, instant, dt);
    mat.current.color.lerp(target, instant ? 1 : Math.min(1, dt * 6));
    mat.current.opacity = damp(mat.current.opacity, faded ? 0.35 : 1, instant, dt, 5);
  });
  return (
    <group ref={group} scale={[1, instant ? 1 : 0.01, 1]}>
      <RoundedBox args={size} radius={radius} smoothness={2} position={[0, size[1] / 2, 0]}>
        <meshLambertMaterial
          ref={mat}
          color={color}
          transparent={faded !== undefined}
          flatShading
        />
      </RoundedBox>
      {children}
    </group>
  );
};
