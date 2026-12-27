import { act } from 'react';
import { vi } from 'vitest';
import { _roots } from '@react-three/fiber';

/*
 * jsdom has no WebGL and no layout, so a 3D view under test gets the three things R3F's Canvas
 * waits for: a WebGL context (one that does nothing), a measured size and a ResizeObserver that
 * reports it. What a test can then check is the scene and its DOM labels, not pixels.
 */

/** A WebGL2 context that accepts every call: constants are numbers, calls return a default. */
function fakeContext(canvas: HTMLCanvasElement): unknown {
  const constants = new Map<string, number>();
  const names = new Map<number, string>();
  const constant = (name: string) => {
    if (!constants.has(name)) {
      constants.set(name, 1000 + constants.size);
      names.set(constants.get(name)!, name);
    }
    return constants.get(name)!;
  };
  const calls: Record<string, (...args: number[]) => unknown> = {
    getParameter: (p) => {
      const name = names.get(p);
      if (name === 'VERSION') return 'WebGL 2.0';
      if (name === 'SHADING_LANGUAGE_VERSION') return 'WebGL GLSL ES 3.00';
      if (name === 'SCISSOR_BOX' || name === 'VIEWPORT') return [0, 0, 800, 500];
      return 16;
    },
    getContextAttributes: () => ({ alpha: true, antialias: true }),
    getShaderPrecisionFormat: () => ({ precision: 23, rangeMin: 127, rangeMax: 127 }),
    getExtension: () => null,
    getSupportedExtensions: () => [],
  };
  return new Proxy(
    { canvas, drawingBufferWidth: 800, drawingBufferHeight: 500 },
    {
      get(target, prop: string) {
        if (prop in target) return target[prop as keyof typeof target];
        if (/^[A-Z][A-Z0-9_]*$/.test(prop)) return constant(prop);
        return calls[prop] ?? (() => (prop.startsWith('create') ? {} : undefined));
      },
    }
  );
}

/**
 * Lets a `<Canvas>` mount. Call it in `beforeEach`, and in `afterEach` call
 * `vi.unstubAllGlobals()` and `vi.restoreAllMocks()`.
 *
 * No frame runs by itself, as it would draw with the fake context: see `runFrames`.
 */
export function stubWebGL({ width, height } = { width: 800, height: 500 }) {
  // three says here that the fake context lacks an extension, and that its Clock is deprecated.
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (
    this: HTMLCanvasElement
  ) {
    return fakeContext(this) as RenderingContext;
  });
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
    x: 0,
    y: 0,
    top: 0,
    left: 0,
    right: width,
    bottom: height,
    width,
    height,
    toJSON: () => ({}),
  });
  vi.stubGlobal(
    'ResizeObserver',
    class {
      private readonly report: () => void;
      constructor(report: () => void) {
        this.report = report;
      }
      observe() {
        this.report();
      }
      unobserve() {}
      disconnect() {}
    }
  );
  vi.stubGlobal('requestAnimationFrame', () => 0);
  vi.stubGlobal('cancelAnimationFrame', () => {});
}

/** The scene of the only `<Canvas>` on the page. */
export function mountedScene() {
  const root = [..._roots.values()].at(-1);
  if (!root) throw new Error('No <Canvas> is mounted');
  return root.store.getState().scene;
}

/** Runs every `useFrame` callback of the mounted `<Canvas>` `count` times, without drawing. */
export async function runFrames(count: number, dt = 1 / 60) {
  const root = [..._roots.values()].at(-1);
  if (!root) throw new Error('No <Canvas> is mounted');
  await act(async () => {
    for (let i = 0; i < count; i++) {
      const state = root.store.getState();
      for (const { ref } of [...state.internal.subscribers]) ref.current(state, dt);
    }
  });
}
