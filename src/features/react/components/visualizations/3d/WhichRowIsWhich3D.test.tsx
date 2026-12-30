import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import * as THREE from 'three';
import WhichRowIsWhich3D from './WhichRowIsWhich3D';
import { STORY_BEATS } from '../../../utils/whichRowIsWhichStory';
import type { CameraState } from '../../../../../shared/components/viz/viewerCamera';
import { mountedScene, runFrames, stubWebGL } from '../../../../../test/webgl';
import { labelsOf } from './whichRowIsWhichLayout';

/*
 * The real Canvas, the real drei `Html` and the real three renderer, over a WebGL context that
 * does nothing (`src/test/webgl.ts`).
 */

const CAMERA: CameraState = { preset: 'iso', hold: false, pan: false, command: null };

describe('WhichRowIsWhich3D', () => {
  beforeEach(() => stubWebGL());
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const beatIndex = (id: string) => STORY_BEATS.findIndex((beat) => beat.id === id);
  const view = (i: number, instant: boolean) => (
    <WhichRowIsWhich3D beat={STORY_BEATS[i]} camera={CAMERA} instant={instant} />
  );
  const cardsIn = (container: HTMLElement) =>
    Object.fromEntries(
      [...container.querySelectorAll<HTMLElement>('[data-row-label]')].map((card) => [
        card.dataset.rowLabel,
        card.textContent,
      ])
    );

  it('mounts every beat with the labels of the layout', async () => {
    const { container, rerender } = render(view(0, true));
    for (let i = 0; i < STORY_BEATS.length; i++) {
      rerender(view(i, true));
      const wanted = Object.fromEntries(
        labelsOf(STORY_BEATS[i]).map(({ id, lines }) => [id, lines.map((l) => l.text).join('')])
      );
      await waitFor(() => expect(cardsIn(container), STORY_BEATS[i].id).toEqual(wanted));
    }
  });

  it('begins a commit with the page as it was, and lets the blocks grow', async () => {
    // No animation frame runs here by itself, so the first moment of a beat stays
    const i = beatIndex('two-moves');
    const { container, rerender } = render(view(i - 1, false));
    await waitFor(() => expect(Object.keys(cardsIn(container))).toHaveLength(6));
    const blocks = () => {
      const found: { x: number; y: number; scale: number }[] = [];
      mountedScene().traverse((object) => {
        if (!(object instanceof THREE.Mesh) || object.geometry.type !== 'ExtrudeGeometry') return;
        const at = object.getWorldPosition(new THREE.Vector3());
        found.push({ x: at.x, y: at.y, scale: object.getWorldScale(new THREE.Vector3()).x });
      });
      return found;
    };
    await runFrames(1);
    mountedScene().updateMatrixWorld(true);
    expect(blocks()).toHaveLength(9);
    for (const { scale } of blocks()) expect(scale).toBeLessThan(0.5);
    await runFrames(240);
    mountedScene().updateMatrixWorld(true);
    for (const { scale } of blocks()) expect(scale).toBeCloseTo(1);

    rerender(view(i, false));
    await waitFor(() => expect(cardsIn(container)).toHaveProperty(['id.li.1'], 'A [0]'));
    mountedScene().updateMatrixWorld(true);
    const page = blocks().filter(({ x }) => Math.abs(x - 2.3) < 0.3);
    expect(page.map(({ y }) => Math.round(y * 10) / 10).sort((a, b) => b - a)).toEqual([
      6.4, 4.8, 3.2,
    ]);
  });
});
