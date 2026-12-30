/**
 * The canvas and light every Git story's 3D scene is drawn in.
 *
 * THREE.JS SIDE: this module imports R3F. Import it ONLY from `src/shared/viz3d/` or a
 * renderer that a story section loads with `React.lazy`.
 */
import React from 'react';
import { SceneCanvas, type SceneCanvasProps } from '../SceneCanvas';

export interface GraphCanvasProps extends SceneCanvasProps {
  /** Only stories are drawn here, and every beat has a caption. */
  description: string;
  /** The scene, including its `LabelFramer` and `StoryCamera`. */
  children: React.ReactNode;
}

export const GraphCanvas: React.FC<GraphCanvasProps> = ({ children, ...canvas }) => (
  <SceneCanvas {...canvas}>
    <color attach="background" args={['#f8fafc']} />
    <hemisphereLight args={['#ffffff', '#cbd5e1', 1.4]} />
    <directionalLight position={[6, 12, 8]} intensity={1.6} />
    {children}
  </SceneCanvas>
);
