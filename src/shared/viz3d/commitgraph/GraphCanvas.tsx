/**
 * The canvas and light every Git story's 3D scene is drawn in.
 *
 * THREE.JS SIDE: this module imports R3F. Import it ONLY from `src/shared/viz3d/` or a
 * renderer that a story section loads with `React.lazy`.
 */
import React from 'react';
import { Canvas } from '@react-three/fiber';

export interface GraphCanvasProps {
  /** Accessible name of the drawing, e.g. `3D view of branch pointers: …`. */
  label: string;
  /** Zoom of the very first frame; `StoryCamera` then frames the beat's shot. */
  zoom: number;
  near?: number;
  far?: number;
  /** The scene, including its `LabelFramer` and `StoryCamera`. */
  children: React.ReactNode;
}

export const GraphCanvas: React.FC<GraphCanvasProps> = ({
  label,
  zoom,
  near = -100,
  far = 200,
  children,
}) => (
  <Canvas
    orthographic
    dpr={[1, 2]}
    camera={{ position: [10, 10, 14], zoom, near, far }}
    gl={{ antialias: true, powerPreference: 'high-performance' }}
    aria-label={label}
    role="img"
  >
    <color attach="background" args={['#f8fafc']} />
    <hemisphereLight args={['#ffffff', '#cbd5e1', 1.4]} />
    <directionalLight position={[6, 12, 8]} intensity={1.6} />
    {children}
  </Canvas>
);
