/**
 * Arrows of a commit graph: parent links and what each ref names.
 *
 * THREE.JS SIDE: this module imports three, R3F and drei. Import it ONLY from
 * `src/shared/viz3d/` or a renderer that a story section loads with `React.lazy`.
 */
import React, { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { QuadraticBezierLine, type QuadraticBezierLineRef } from '@react-three/drei';
import * as THREE from 'three';
import type { V3 } from '../../components/viz/viewerCamera';
import { UP, damp } from '../primitives';
import type { Arc } from './layout';

/** An arrow's cone. */
export interface HeadSize {
  radius: number;
  length: number;
}

const heading = new THREE.Vector3();

/** Puts a cone's tip at `end`, pointing the way from `from` to `end`. */
function poseHead(cone: THREE.Object3D, from: THREE.Vector3, end: THREE.Vector3, length: number) {
  heading.copy(end).sub(from).normalize();
  if (heading.lengthSq() === 0) return;
  cone.quaternion.setFromUnitVectors(UP, heading);
  cone.position.copy(end).addScaledVector(heading, -length / 2);
}

/** A cone at `end`, pointing along `end - from`: the head of a line that never moves. */
export const ArrowHead: React.FC<{ from: V3; end: V3; color: string; head: HeadSize }> = ({
  from,
  end,
  color,
  head: { radius, length },
}) => {
  const { position, quaternion } = useMemo(() => {
    const pose = new THREE.Object3D();
    poseHead(pose, new THREE.Vector3(...from), new THREE.Vector3(...end), length);
    return pose;
  }, [from, end, length]);
  return (
    <mesh position={position} quaternion={quaternion}>
      <coneGeometry args={[radius, length, 12]} />
      <meshBasicMaterial color={color} />
    </mesh>
  );
};

export interface ArrowProps {
  arc: Arc;
  color: string;
  lineWidth: number;
  head: HeadSize;
  dashed?: boolean;
  dashSize?: number;
  gapSize?: number;
  opacity?: number;
  /** The dashes march toward the target: the arrow the beat is about. Needs `dashed`. */
  marching?: boolean;
  /** No tweening: the arrow is always drawn where `arc` says. */
  instant: boolean;
}

/**
 * One arrow. Key it by reference id: when its target changes (a branch moves, HEAD switches),
 * the same arrow swings to the new target instead of popping. A new arrow grows out of its
 * source.
 */
export const Arrow: React.FC<ArrowProps> = ({
  arc,
  color,
  lineWidth,
  head,
  dashed = false,
  dashSize = 0.35,
  gapSize = 0.15,
  opacity = 1,
  marching = false,
  instant,
}) => {
  const line = useRef<QuadraticBezierLineRef>(null);
  const cone = useRef<THREE.Mesh>(null);
  const [initial] = useState<Arc>(() => ({
    start: arc.start,
    mid: instant ? arc.mid : arc.start,
    end: instant ? arc.end : arc.start,
  }));
  const cur = useRef({
    start: new THREE.Vector3(...initial.start),
    mid: new THREE.Vector3(...initial.mid),
    end: new THREE.Vector3(...initial.end),
  });

  useFrame((_, dt) => {
    const l = line.current;
    const c = cur.current;
    if (!l) return;
    let moved = false;
    (['start', 'mid', 'end'] as const).forEach((k) => {
      const v = c[k];
      const [tx, ty, tz] = arc[k];
      if (v.x === tx && v.y === ty && v.z === tz) return;
      moved = true;
      if (instant || v.distanceToSquared(new THREE.Vector3(tx, ty, tz)) < 1e-6) v.set(tx, ty, tz);
      else
        v.set(
          damp(v.x, tx, false, dt, 6),
          damp(v.y, ty, false, dt, 6),
          damp(v.z, tz, false, dt, 6)
        );
    });
    if (moved) l.setPoints(c.start, c.end, c.mid);
    // Dash spacing follows the curve's current length (20 points, cheap).
    if (dashed) l.computeLineDistances();
    if (cone.current) {
      poseHead(cone.current, c.mid, c.end, head.length);
      cone.current.visible = c.end.distanceToSquared(c.start) > 0.2;
    }
    if (marching && !instant) {
      const m = l.material as THREE.Material & { dashOffset: number };
      m.dashOffset -= dt * 1.2;
    }
  });

  return (
    <group>
      <QuadraticBezierLine
        ref={line}
        start={initial.start}
        end={initial.end}
        mid={initial.mid}
        color={color}
        lineWidth={lineWidth}
        dashed={dashed}
        dashSize={dashSize}
        gapSize={gapSize}
        transparent
        opacity={opacity}
      />
      <mesh ref={cone} visible={instant}>
        <coneGeometry args={[head.radius, head.length, 12]} />
        <meshBasicMaterial color={color} />
      </mesh>
    </group>
  );
};
