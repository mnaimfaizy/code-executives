import React from 'react';

/**
 * The 3D drawing as a stop for the Tab key, in the place where the 2D drawing is one: between
 * the 2D and 3D switch and the viewer's toolbar. A pane smaller than the 3D viewer scrolls, and
 * from here the arrow keys scroll it; the camera's keys work here too.
 */
const SceneStop: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div
    tabIndex={0}
    role="group"
    aria-label={label}
    // The canvas would cover a ring drawn on the box itself.
    className="relative h-full w-full focus-visible:outline-none after:pointer-events-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-indigo-400"
  >
    {children}
  </div>
);

export default SceneStop;
