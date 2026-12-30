import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Edges, Line } from '@react-three/drei';
import type * as THREE from 'three';
import type { CameraState, V3 } from '../../../../../shared/components/viz/viewerCamera';
import { LabelFramer, StoryCamera } from '../../../../../shared/viz3d/camera';
import { boundsOf } from '../../../../../shared/viz3d/frameShot';
import { MONO, damp } from '../../../../../shared/viz3d/primitives';
import { Label } from '../../../../../shared/viz3d/primitives.labels';
import { Arrow } from '../../../../../shared/viz3d/commitgraph/arrows';
import { CardSlab, FocusPad } from '../../../../../shared/viz3d/commitgraph/blocks';
import { GraphCanvas } from '../../../../../shared/viz3d/commitgraph/GraphCanvas';
import {
  blocks,
  isFocused,
  numberCells,
  numbersLine,
  stateOf,
  type ScenarioBeat,
} from '../../../utils/theNewsletterAtNoonScenario';
import {
  CORE_H,
  DIRECTIONS,
  LAYER_GAP,
  TIERS,
  WAITING_BLOCK,
  WAITING_PAD,
  coresOf,
  hangStyle,
  links3D,
  shotOf,
  tierLabels,
  tierOf,
  waitingBlock,
  type Tier,
  type TierId,
} from './theNewsletterAtNoonLayout';

/**
 * 3D renderer for "The newsletter at noon". Pure view: everything it draws comes from `beat`.
 *
 * Depth is the number of steps a request has gone, width is machines side by side, and height is
 * the cores of a machine. So one path of the scenario grows up, and the other grows sideways.
 */
export interface TheNewsletterAtNoon3DProps {
  beat: ScenarioBeat;
  /** The learner's camera: view preset, Hold view, pan mode and one-shot commands. */
  camera: CameraState;
  /** Reduced motion: no tweening, instant camera cuts. */
  instant?: boolean;
}

const COLOR = {
  request: '#4338ca',
  unused: '#cbd5e1',
  tier: '#e2e8f0',
  work: '#475569',
  free: '#ffffff',
  edge: '#64748b',
  empty: '#94a3b8',
  away: '#be123c',
};
const HEAD = { radius: 0.13, length: 0.32 };
const MAX_BLOCKS = 20;

/** The outline of a solid. The solid itself is drawn by `CardSlab`. */
const Outline: React.FC<{ size: V3; y?: number; color: string; width: number }> = ({
  size,
  y = 0,
  color,
  width,
}) => (
  <mesh position={[0, y + size[1] / 2, 0]}>
    <boxGeometry args={size} />
    <meshBasicMaterial visible={false} />
    <Edges color={color} lineWidth={width} />
  </mesh>
);

/** One core: dark on the part of its width that is the part of the second in which it worked. */
const CoreLayer: React.FC<{ tier: Tier; index: number; work: number; instant: boolean }> = ({
  tier: {
    size: [w, , d],
  },
  index,
  work,
  instant,
}) => {
  const h = CORE_H - LAYER_GAP;
  const busy = (w * work) / 100;
  const parts = [
    { id: 'busy', width: busy, x: -w / 2 + busy / 2, color: COLOR.work },
    { id: 'free', width: w - busy, x: busy / 2, color: COLOR.free },
  ];
  return (
    <group position={[0, index * CORE_H, 0]}>
      {parts
        .filter((p) => p.width > 0.001)
        .map((p) => (
          <group key={p.id} position={[p.x, 0, 0]}>
            <CardSlab size={[p.width, h, d]} radius={0.01} color={p.color} instant={instant} />
          </group>
        ))}
      <Outline size={[w, h, d]} color={COLOR.edge} width={1} />
    </group>
  );
};

/** A machine that does not exist yet: a dashed outline on the floor. */
const EmptyPlace: React.FC<{ size: V3 }> = ({ size: [w, , d] }) => (
  <Line
    points={[
      [-w / 2, 0.01, -d / 2],
      [w / 2, 0.01, -d / 2],
      [w / 2, 0.01, d / 2],
      [-w / 2, 0.01, d / 2],
      [-w / 2, 0.01, -d / 2],
    ]}
    color={COLOR.empty}
    lineWidth={1.5}
    dashed
    dashSize={0.16}
    gapSize={0.1}
  />
);

const Machine: React.FC<{ id: TierId; beat: ScenarioBeat; instant: boolean }> = ({
  id,
  beat,
  instant,
}) => {
  const tier = tierOf(beat, id);
  const state = stateOf(beat, id);
  const cores = coresOf(beat, id);
  const away = state === 'away';
  return (
    <group position={tier.base}>
      {isFocused(beat, id) && <FocusPad w={tier.size[0] + 0.3} d={tier.size[2] + 0.3} />}
      {state === 'absent' ? (
        <EmptyPlace size={tier.size} />
      ) : (
        <>
          {cores ? (
            cores.map((work, i) => (
              <CoreLayer key={i} tier={tier} index={i} work={work} instant={instant} />
            ))
          ) : (
            <>
              <CardSlab
                size={tier.size}
                radius={0.04}
                color={away ? COLOR.free : COLOR.tier}
                instant={instant}
              />
              <Outline size={tier.size} color={COLOR.edge} width={1} />
            </>
          )}
          {away && (
            <Outline
              size={[tier.size[0] + 0.06, tier.size[1] + 0.02, tier.size[2] + 0.06]}
              color={COLOR.away}
              width={3}
            />
          )}
        </>
      )}
    </group>
  );
};

/** One waiting block. New ones appear one after another, from the left. */
const WaitingBlock: React.FC<{ index: number; on: boolean; instant: boolean }> = ({
  index,
  on,
  instant,
}) => {
  const mesh = useRef<THREE.Mesh>(null);
  const wait = useRef(0);
  useFrame((_, dt) => {
    if (!mesh.current) return;
    wait.current = on ? wait.current + dt : 0;
    const shown = on && (instant || wait.current > index * 0.04);
    const s = damp(mesh.current.scale.y, shown ? 1 : 0.001, instant, dt, 12);
    mesh.current.scale.y = s;
    mesh.current.visible = s > 0.02;
  });
  const [x, y, z] = waitingBlock(index);
  return (
    <group position={[x, y, z]}>
      <mesh ref={mesh} scale={[1, instant && on ? 1 : 0.001, 1]} visible={instant && on}>
        <boxGeometry args={WAITING_BLOCK} />
        <meshLambertMaterial color={COLOR.request} flatShading />
      </mesh>
    </group>
  );
};

const LABEL = 'px-1 text-center text-[11px] font-semibold leading-[13px]';

const Scene: React.FC<Required<TheNewsletterAtNoon3DProps>> = ({ beat, camera, instant }) => {
  const links = links3D(beat);
  const filled = blocks(beat);
  const isEmptyRow = (tier: TierId, line: number) =>
    tier === 'database' && line === 3 && beat.waiting === 0 && isFocused(beat, 'waiting');
  // The database's height is part of the shot, so a new machine is framed again.
  const shot = useMemo(() => shotOf(beat), [beat]);
  const bounds = useMemo(() => boundsOf(shot.boxes, 2), [shot]);
  return (
    <>
      {TIERS.map((id) => (
        <Machine key={id} id={id} beat={beat} instant={instant} />
      ))}

      {/* With nobody in the row, the line in the database's label is marked instead. */}
      {isFocused(beat, 'waiting') && filled > 0 && (
        <group position={[WAITING_PAD.x, 0, WAITING_PAD.z]}>
          <FocusPad w={WAITING_PAD.w} d={WAITING_PAD.d} />
        </group>
      )}
      {Array.from({ length: MAX_BLOCKS }, (_, i) => (
        <WaitingBlock key={i} index={i} on={i < filled} instant={instant} />
      ))}

      {links.map(({ id, arc, used }) =>
        used ? (
          <Arrow
            key={id}
            arc={arc}
            color={COLOR.request}
            lineWidth={3}
            head={HEAD}
            dashed
            dashSize={0.22}
            gapSize={0.08}
            marching
            instant={instant}
          />
        ) : (
          <Line key={id} points={[arc.start, arc.end]} color={COLOR.unused} lineWidth={1} />
        )
      )}

      {tierLabels(beat).map(({ tier, lines, position, hang }) => {
        const state = stateOf(beat, tier);
        return (
          <Label
            key={tier}
            position={position}
            anchor={hangStyle(hang)}
            instant={instant}
            className={`border bg-white/95 ${LABEL} ${
              state === 'away' ? 'border-rose-700' : 'border-slate-300'
            }`}
            style={{ fontFamily: MONO }}
            attrs={{ 'data-tier': tier }}
          >
            {lines.map((line, i) => (
              <div
                key={line}
                data-marked={isEmptyRow(tier, i) || undefined}
                className={
                  isEmptyRow(tier, i)
                    ? '-mx-1 rounded-b-md bg-amber-200 px-1 font-bold text-slate-800'
                    : state === 'absent'
                      ? 'text-slate-500'
                      : i === 0
                        ? 'font-bold text-slate-800'
                        : state === 'away' && i === 1
                          ? 'text-rose-700'
                          : 'text-slate-600'
                }
              >
                {line}
              </div>
            ))}
          </Label>
        );
      })}

      {links.map(
        ({ id, label }) =>
          label && (
            <Label
              key={id}
              position={label.position}
              anchor="translate(-50%, -50%)"
              instant={instant}
              className={`bg-white/95 text-indigo-700 ${LABEL}`}
              style={{ fontFamily: MONO }}
              attrs={{ 'data-link': id }}
            >
              {label.text}
            </Label>
          )
      )}

      <LabelFramer />
      <StoryCamera
        shot={shot}
        bounds={bounds}
        camera={camera}
        instant={instant}
        directions={DIRECTIONS}
      />
    </>
  );
};

const TONE = { good: 'text-emerald-700', bad: 'text-rose-700' };

/** This second's numbers, in two lines at the top left of the viewer. */
const Numbers: React.FC<{ beat: ScenarioBeat }> = ({ beat }) => {
  const [arrived, answered, errors, time] = numberCells(beat);
  const word = ({ label, value, tone }: typeof arrived) => (
    <span className={tone && TONE[tone]}>
      {label} {value}
    </span>
  );
  return (
    <div
      data-numbers
      className={`pointer-events-none absolute left-2 top-2 z-10 rounded-md border bg-white/95 px-1.5 text-[11px] font-semibold leading-[14px] text-slate-800 ${
        isFocused(beat, 'numbers') ? 'border-amber-500 ring-2 ring-amber-500' : 'border-slate-300'
      }`}
      style={{ fontFamily: MONO }}
    >
      <div>
        {word(arrived)} · {word(answered)}
      </div>
      <div>
        {word(errors)} · {time.value} {time.label}
      </div>
    </div>
  );
};

const TheNewsletterAtNoon3D: React.FC<TheNewsletterAtNoon3DProps> = ({
  beat,
  camera,
  instant = false,
}) => (
  <div className="relative h-full w-full">
    <GraphCanvas
      label={`3D view of the newsletter at noon: ${beat.title}. This second: ${numbersLine(beat)}.`}
      description={beat.caption}
      zoom={36}
    >
      <Scene beat={beat} camera={camera} instant={instant} />
    </GraphCanvas>
    <Numbers beat={beat} />
  </div>
);

export default TheNewsletterAtNoon3D;
