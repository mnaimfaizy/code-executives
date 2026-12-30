import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import * as THREE from 'three';
import { mountedScene, runFrames, stubWebGL } from '../../../test/webgl';
import { Arrow } from './arrows';
import { CardSlab, CommitBlock, type CommitBlockProps, type CommitBlockStyle } from './blocks';
import { GraphCanvas } from './GraphCanvas';
import { CommitName, GraphLabel } from './labels';
import type { Arc } from './layout';
import { COMMIT_COLOR, type CommitState } from './theme';

const LOOK: CommitBlockStyle = {
  size: [2, 0.6, 1.3],
  radius: 0.12,
  unreachableOpacity: 0.22,
  riseRate: 5,
};

const scene = (children: React.ReactNode) => (
  <GraphCanvas label="3D view of a graph" description="A graph." zoom={30}>
    {children}
  </GraphCanvas>
);

const Commit: React.FC<Partial<CommitBlockProps> & { state?: CommitState }> = (props) => (
  <CommitBlock
    position={[0, 0, 0]}
    look={LOOK}
    state="live"
    exiting={false}
    focused={false}
    instant
    {...props}
  >
    {(landed) => (
      <GraphLabel position={[0, 0, 0]} anchor="none" instant attrs={{ 'data-landed': `${landed}` }}>
        <CommitName id="a1f0" state={props.state ?? 'live'} />
      </GraphLabel>
    )}
  </CommitBlock>
);

type Solid = THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
const solids = () => {
  const found: Solid[] = [];
  mountedScene().traverse((o) => {
    const mesh = o as Solid;
    if (mesh.isMesh && mesh.material.type === 'MeshLambertMaterial') found.push(mesh);
  });
  return found;
};
const count = (geometry: string) => {
  let n = 0;
  mountedScene().traverse((o) => {
    if ((o as THREE.Mesh).geometry?.type === geometry) n++;
  });
  return n;
};
const heightScale = (mesh: THREE.Object3D) => {
  mesh.updateWorldMatrix(true, false);
  return mesh.getWorldScale(new THREE.Vector3()).y;
};
const cone = () => {
  let found: THREE.Object3D | undefined;
  mountedScene().traverse((o) => {
    if ((o as THREE.Mesh).geometry?.type === 'ConeGeometry') found = o;
  });
  return found!;
};

describe('commit graph kit', () => {
  beforeEach(() => stubWebGL());
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it.each([
    ['live', 1, 'a1f0'],
    ['reflog-only', 1, 'a1f0reflog only'],
    ['unreachable', 0.22, 'a1f0unreachable'],
    ['collected', 0, 'a1f0deleted by gc'],
  ] as const)('draws a %s commit in its colour, with its word', async (state, opacity, text) => {
    const { container } = render(scene(<Commit state={state} />));
    await waitFor(() =>
      expect(container.querySelector('[data-viz-label]')).toHaveTextContent(text, {
        normalizeWhitespace: true,
      })
    );
    await runFrames(1);
    const [block] = solids();
    expect(`#${block.material.color.getHexString()}`).toBe(COMMIT_COLOR[state]);
    expect(block.material.opacity).toBeCloseTo(opacity);
    // Only a collected commit leaves a footprint behind.
    expect(count('PlaneGeometry')).toBe(state === 'collected' ? 1 : 0);
  });

  it('holds a commit back until the copy that crosses over has arrived', async () => {
    const { container } = render(scene(<Commit instant={false} enterDelay={0.5} />));
    const landed = () => container.querySelector('[data-viz-label]')?.getAttribute('data-landed');
    await waitFor(() => expect(landed()).toBe('false'));
    await runFrames(20);
    expect(landed()).toBe('false');
    expect(heightScale(solids()[0])).toBeLessThan(0.1);
    await runFrames(120);
    expect(landed()).toBe('true');
    expect(heightScale(solids()[0])).toBeCloseTo(1, 1);
  });

  it('swings an arrow to its new target, and cuts to it with reduced motion', async () => {
    const to = (x: number): Arc => ({ start: [0, 0, 0], mid: [x / 2, 2, 0], end: [x, 0, 0] });
    const arrow = (x: number, instant: boolean) =>
      scene(
        <Arrow
          arc={to(x)}
          color="#64748b"
          lineWidth={2}
          head={{ radius: 0.1, length: 0.3 }}
          instant={instant}
        />
      );
    const { container, rerender } = render(arrow(-6, true));
    await waitFor(() => expect(container.querySelector('canvas')).toBeInTheDocument());
    await waitFor(() => expect(cone()).toBeDefined());
    await runFrames(1);
    expect(cone().position.x).toBeCloseTo(-6, 0);

    rerender(arrow(6, false));
    await runFrames(3);
    expect(Math.abs(cone().position.x)).toBeLessThan(5.5);
    await runFrames(200);
    expect(cone().position.x).toBeCloseTo(6, 0);

    rerender(arrow(-6, true));
    await runFrames(1);
    expect(cone().position.x).toBeCloseTo(-6, 0);
  });

  it('fades only the cards that can fade', async () => {
    const card = { size: [4, 1, 0.4] as [number, number, number], radius: 0.06, color: '#f87171' };
    render(
      scene(
        <>
          <CardSlab {...card} instant />
          <CardSlab {...card} instant faded />
        </>
      )
    );
    await waitFor(() => expect(solids()).toHaveLength(2));
    await runFrames(1);
    expect(solids().map((m) => [m.material.transparent, m.material.opacity])).toEqual([
      [false, 1],
      [true, 0.35],
    ]);
  });
});
