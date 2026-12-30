/**
 * The canvas every 3D view is drawn in, and what the view says to someone who cannot see it.
 *
 * THREE.JS SIDE: this module imports R3F. Import it ONLY from `src/shared/viz3d/` or a
 * renderer that a story section loads with `React.lazy`.
 */
import React, { useId } from 'react';
import { Canvas } from '@react-three/fiber';

export interface SceneText {
  /** Accessible name of the drawing, e.g. `3D view of branch pointers: …`. */
  label: string;
  /**
   * The drawing in words: the beat's caption, as the section shows it. A trace step has no
   * caption (ADR 0004), so its whole description is its `label`.
   */
  description?: string;
}

export interface SceneCanvasProps extends SceneText {
  /** Zoom of the very first frame; `StoryCamera` then frames the shot. */
  zoom: number;
  near?: number;
  far?: number;
  children: React.ReactNode;
}

/** Captions mark code with backticks, which the page draws as code and nobody should hear. */
const plain = (text: string) => text.replaceAll('`', '');

export const SceneCanvas: React.FC<SceneCanvasProps> = ({
  label,
  description,
  zoom,
  near = -100,
  far = 200,
  children,
}) => {
  const id = useId();
  return (
    <>
      <Canvas
        orthographic
        dpr={[1, 2]}
        camera={{ position: [10, 10, 14], zoom, near, far }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
        role="img"
        aria-label={plain(label)}
        aria-describedby={description ? id : undefined}
      >
        {children}
      </Canvas>
      {/* Hidden for everyone, so that the caption beside the drawing is not read twice. A hidden
          element still describes the drawing that points at it. */}
      {description && (
        <p id={id} hidden>
          {plain(description)}
        </p>
      )}
    </>
  );
};
