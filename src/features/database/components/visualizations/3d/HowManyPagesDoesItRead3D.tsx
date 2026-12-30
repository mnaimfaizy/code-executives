import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Line, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import type { CameraState } from '../../../../../shared/components/viz/viewerCamera';
import { LabelFramer, StoryCamera } from '../../../../../shared/viz3d/camera';
import { boundsOf } from '../../../../../shared/viz3d/frameShot';
import { MONO, damp } from '../../../../../shared/viz3d/primitives';
import { Label, RegionLabel } from '../../../../../shared/viz3d/primitives.labels';
import { Arrow, ArrowHead } from '../../../../../shared/viz3d/commitgraph/arrows';
import { FocusPad } from '../../../../../shared/viz3d/commitgraph/blocks';
import { GraphCanvas } from '../../../../../shared/viz3d/commitgraph/GraphCanvas';
import {
  indexPagesOf,
  isIndexPage,
  type PageId,
  type StoryBeat,
} from '../../../utils/howManyPagesDoesItReadStory';
import {
  FLOOR,
  HEAD,
  ISO,
  SCENE_BOXES,
  SHOTS,
  SMALL_HEAD,
  barsOf,
  captionsOf,
  labelsOf,
  linksOf,
  pagePos,
  pageSize,
  type Bar,
  type SceneLabel,
  type SceneLink,
} from './howManyPagesDoesItReadLayout';

/**
 * 3D renderer for the How Many Pages Does It Read? story. Pure view: everything it draws comes
 * from `beat`, and every position and label from the layout file beside it.
 *
 * THREE.JS SIDE: the story section loads this only through `React.lazy`.
 */

export interface HowManyPagesDoesItRead3DProps {
  beat: StoryBeat;
  /** The learner's camera: view preset, Hold view, pan mode and one-shot commands. */
  camera: CameraState;
  /** Reduced motion: no tweening, instant camera cuts. */
  instant?: boolean;
}

/** A page that has been read is darker than one that has not, in the same hue as in 2D. */
const PALETTE = {
  floor: '#f1f5f9',
  table: { page: '#bae6fd', read: '#0284c7' },
  index: { page: '#a7f3d0', read: '#059669' },
  branch: '#94a3b8',
  way: '#d97706',
  caption: 'var(--color-slate-500)',
} as const;

/** How far a page rises when it is read. */
const RISE = 0.14;
const DIRECTIONS = { iso: ISO };
const BOUNDS = boundsOf(SCENE_BOXES, 1.5);

const colorsOf = (id: PageId) => (isIndexPage(id) ? PALETTE.index : PALETTE.table);

/** One page of the table or the index: it rises a little and darkens when it is read. */
const PageBlock: React.FC<{ id: PageId; read: boolean; next: boolean; instant: boolean }> = ({
  id,
  read,
  next,
  instant,
}) => {
  const block = useRef<THREE.Group>(null);
  const mat = useRef<THREE.MeshLambertMaterial>(null);
  const [w, h, d] = pageSize(id);
  const colors = colorsOf(id);
  const color = useMemo(() => new THREE.Color(read ? colors.read : colors.page), [colors, read]);
  useFrame((_, dt) => {
    if (!block.current || !mat.current) return;
    block.current.position.y = damp(block.current.position.y, read ? RISE : 0, instant, dt);
    mat.current.color.lerp(color, instant ? 1 : Math.min(1, dt * 6));
  });
  return (
    <group position={pagePos(id)}>
      {next && <FocusPad w={w + 0.24} d={d + 0.24} />}
      <group ref={block}>
        <RoundedBox args={[w, h, d]} radius={0.04} smoothness={2} position={[0, h / 2, 0]}>
          <meshLambertMaterial ref={mat} color={colors.page} flatShading />
        </RoundedBox>
      </group>
    </group>
  );
};

/** A branch that the search did not take: a thin line. The way it took: an arrow. */
const LinkView: React.FC<{ spec: SceneLink; instant: boolean }> = ({ spec, instant }) => {
  const { link, start, mid, end } = spec;
  if (!link.followed)
    return (
      <>
        <Line points={[start, end]} color={PALETTE.branch} lineWidth={1} />
        <ArrowHead from={start} end={end} color={PALETTE.branch} head={SMALL_HEAD} />
      </>
    );
  return (
    <Arrow
      arc={{ start, mid, end }}
      color={PALETTE.way}
      lineWidth={3.5}
      head={HEAD}
      dashed={!link.arrived}
      dashSize={0.2}
      gapSize={0.12}
      instant={instant}
    />
  );
};

const LabelView: React.FC<{ label: SceneLabel; instant: boolean }> = ({
  label: { id, position, anchor, lines, focused },
  instant,
}) => (
  <Label
    position={position}
    anchor={anchor === 'centre' ? 'translate(-50%, -50%)' : 'translate(0, -100%)'}
    instant={instant}
    attrs={{ 'data-page-label': id }}
    className={`border bg-white/95 px-0.5 py-0.5 text-center text-[11px] leading-[13px] text-slate-800 ${
      focused ? 'border-amber-500' : 'border-slate-300'
    }`}
    style={{ fontFamily: MONO }}
  >
    {lines.map(({ text, strong }) => (
      <div key={text} className={strong ? 'rounded-sm bg-amber-100 font-bold text-amber-900' : ''}>
        {text}
      </div>
    ))}
  </Label>
);

const BarView: React.FC<{ bar: Bar }> = ({ bar: { kind, box } }) => {
  const [min, max] = box;
  const size = max.map((v, i) => v - min[i]) as [number, number, number];
  const centre = max.map((v, i) => (v + min[i]) / 2) as [number, number, number];
  return (
    <mesh position={centre}>
      <boxGeometry args={size} />
      <meshLambertMaterial
        color={kind === 'scan' ? PALETTE.table.read : PALETTE.index.read}
        flatShading
      />
    </mesh>
  );
};

const Scene: React.FC<HowManyPagesDoesItRead3DProps> = ({ beat, camera, instant = false }) => {
  const pages = [...beat.table, ...indexPagesOf(beat)].map((page) => page.id);
  const [floorMin, floorMax] = FLOOR;
  return (
    <>
      <mesh
        position={[
          (floorMin[0] + floorMax[0]) / 2,
          (floorMin[1] + floorMax[1]) / 2 - 0.005,
          (floorMin[2] + floorMax[2]) / 2,
        ]}
      >
        <boxGeometry
          args={[floorMax[0] - floorMin[0], floorMax[1] - floorMin[1], floorMax[2] - floorMin[2]]}
        />
        <meshLambertMaterial color={PALETTE.floor} flatShading />
      </mesh>

      {pages.map((id) => (
        <PageBlock
          key={id}
          id={id}
          read={beat.read.includes(id)}
          next={beat.leadsTo === id}
          instant={instant}
        />
      ))}
      {linksOf(beat).map((spec) => (
        // A line that becomes an arrow is another object
        <LinkView
          key={`${spec.link.id} ${spec.link.followed} ${spec.link.arrived}`}
          spec={spec}
          instant={instant}
        />
      ))}
      {barsOf(beat).map((bar) => (
        <BarView key={bar.id} bar={bar} />
      ))}

      {labelsOf(beat).map((label) => (
        <LabelView key={label.id} label={label} instant={instant} />
      ))}
      {captionsOf(beat).map(({ id, position }) => (
        <RegionLabel key={id} position={position} anchor="none" color={PALETTE.caption}>
          {id}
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

const HowManyPagesDoesItRead3D: React.FC<HowManyPagesDoesItRead3DProps> = (props) => (
  <GraphCanvas
    label={`3D view of the pages: ${props.beat.title}`}
    description={props.beat.caption}
    zoom={40}
  >
    <Scene {...props} />
  </GraphCanvas>
);

export default HowManyPagesDoesItRead3D;
