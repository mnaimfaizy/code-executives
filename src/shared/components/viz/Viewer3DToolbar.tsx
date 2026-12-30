import React, { useState } from 'react';
import {
  Box,
  Grid2x2,
  Hand,
  LocateFixed,
  Maximize2,
  Minimize2,
  Pin,
  Scan,
  Square,
  ZoomIn,
  ZoomOut,
  type LucideIcon,
} from 'lucide-react';
import type { VizTheme } from '../../viz/palette';
import type { CameraCommandInput, ViewPreset } from './viewerCamera';

export interface Viewer3DToolbarProps {
  /** The toolbar renders only in 3D; 2D puts Full screen in the story's control row. */
  is3D: boolean;
  preset: ViewPreset;
  hold: boolean;
  pan: boolean;
  command: (c: CameraCommandInput) => void;
  setPreset: (preset: ViewPreset) => void;
  toggleHold: () => void;
  togglePan: () => void;
  reset: () => void;
  fullscreen: { supported: boolean; isFullscreen: boolean; toggle: () => void };
  /** Stories are light; the Playground is dark. Default `light`. */
  theme?: VizTheme;
}

const PRESETS: { id: ViewPreset; label: string; icon: LucideIcon }[] = [
  { id: 'iso', label: 'Isometric view', icon: Box },
  { id: 'front', label: 'Front view', icon: Square },
  { id: 'top', label: 'Top view', icon: Grid2x2 },
];

const base =
  'flex h-8 w-8 items-center justify-center rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-500';

/** The toolbar's chrome per theme, written out so Tailwind sees every class. */
const CHROME: Record<VizTheme, { bar: string; idle: string; on: string; divider: string }> = {
  light: {
    bar: 'border-slate-300 bg-white/90',
    idle: 'text-slate-700 hover:bg-slate-100',
    on: 'bg-slate-800 text-white hover:bg-slate-700',
    divider: 'bg-slate-200',
  },
  dark: {
    bar: 'border-[#2a2a4e] bg-[#12122a]/90',
    idle: 'text-[#e0e0ff] hover:bg-[#1e1e42]',
    on: 'bg-indigo-500 text-white hover:bg-indigo-400',
    divider: 'bg-[#2a2a4e]',
  },
};

/** Every control, from the top. */
type ToolId = 'zoomIn' | 'zoomOut' | 'fit' | 'pan' | ViewPreset | 'hold' | 'reset' | 'fullscreen';

const ToolButton: React.FC<{
  /** From `stop`: which control it is, and whether Tab reaches it. */
  'data-tool': ToolId;
  tabIndex: number;
  label: string;
  shortcut?: string;
  keys?: string;
  icon: LucideIcon;
  onClick: () => void;
  pressed?: boolean;
  theme: VizTheme;
}> = ({ label, shortcut, keys, icon: Icon, onClick, pressed, theme, ...stop }) => (
  <button
    type="button"
    {...stop}
    aria-label={label}
    title={shortcut ? `${label} (${shortcut})` : label}
    aria-keyshortcuts={keys}
    aria-pressed={pressed}
    onClick={onClick}
    className={`${base} ${pressed ? CHROME[theme].on : CHROME[theme].idle}`}
  >
    <Icon className="h-4 w-4" aria-hidden />
  </button>
);

const Divider: React.FC<{ theme: VizTheme }> = ({ theme }) => (
  <div className={`mx-1 my-0.5 h-px ${CHROME[theme].divider}`} aria-hidden />
);

/**
 * The viewer's camera controls: a vertical strip in the viewer's top-right corner. Place it
 * inside a `relative` viewer; it is three-free, so sections import it directly.
 *
 * It is one stop for the Tab key, as a toolbar should be, so the way through a story is the same
 * in 3D as in 2D, with this one stop where the drawing is. Up and Down, Home and End move inside
 * it. Left and Right stay the story's, and Shift + arrows the camera's.
 */
const Viewer3DToolbar: React.FC<Viewer3DToolbarProps> = ({
  is3D,
  preset,
  hold,
  pan,
  command,
  setPreset,
  toggleHold,
  togglePan,
  reset,
  fullscreen,
  theme = 'light',
}) => {
  // The control that had the focus last, so that Tab comes back to it.
  const [tabStop, setTabStop] = useState<ToolId>('zoomIn');
  // In 2D the full-screen button lives in the story's control row, where it can't cover the diagram.
  if (!is3D) return null;

  const stop = (id: ToolId) => ({ 'data-tool': id, tabIndex: id === tabStop ? 0 : -1 });

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) return;
    const tools = [...e.currentTarget.querySelectorAll('button')];
    const at = tools.findIndex((tool) => tool === e.target);
    const to = {
      ArrowDown: (at + 1) % tools.length,
      ArrowUp: (at - 1 + tools.length) % tools.length,
      Home: 0,
      End: tools.length - 1,
    }[e.key];
    if (at < 0 || to === undefined) return;
    e.preventDefault();
    // Home and End are also the Playground's keys for the first and the last step
    e.stopPropagation();
    tools[to].focus();
  };

  return (
    <div
      role="toolbar"
      aria-label="Viewer controls"
      aria-orientation="vertical"
      onKeyDown={onKeyDown}
      onFocus={(e) => {
        const { tool } = (e.target as HTMLElement).dataset;
        if (tool) setTabStop(tool as ToolId);
      }}
      className={`absolute right-2 top-2 z-20 flex flex-col gap-0.5 rounded-lg border p-1 shadow-sm backdrop-blur-sm ${CHROME[theme].bar}`}
    >
      <ToolButton
        {...stop('zoomIn')}
        theme={theme}
        label="Zoom in"
        shortcut="+"
        keys="+"
        icon={ZoomIn}
        onClick={() => command({ kind: 'zoomIn' })}
      />
      <ToolButton
        {...stop('zoomOut')}
        theme={theme}
        label="Zoom out"
        shortcut="-"
        keys="-"
        icon={ZoomOut}
        onClick={() => command({ kind: 'zoomOut' })}
      />
      <ToolButton
        {...stop('fit')}
        theme={theme}
        label="Fit"
        icon={Scan}
        onClick={() => command({ kind: 'fit' })}
      />
      <ToolButton
        {...stop('pan')}
        theme={theme}
        label="Pan mode"
        icon={Hand}
        pressed={pan}
        onClick={togglePan}
      />
      <Divider theme={theme} />
      <div role="radiogroup" aria-label="View preset" className="flex flex-col gap-0.5">
        {PRESETS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="radio"
            {...stop(id)}
            aria-checked={preset === id}
            aria-label={label}
            title={label}
            onClick={() => setPreset(id)}
            className={`${base} ${preset === id ? CHROME[theme].on : CHROME[theme].idle}`}
          >
            <Icon className="h-4 w-4" aria-hidden />
          </button>
        ))}
      </div>
      <Divider theme={theme} />
      <ToolButton
        {...stop('hold')}
        theme={theme}
        label="Hold view"
        shortcut="H"
        keys="H"
        icon={Pin}
        pressed={hold}
        onClick={toggleHold}
      />
      <ToolButton
        {...stop('reset')}
        theme={theme}
        label="Reset view"
        shortcut="0"
        keys="0"
        icon={LocateFixed}
        onClick={reset}
      />
      {fullscreen.supported && (
        <>
          <Divider theme={theme} />
          <ToolButton
            {...stop('fullscreen')}
            theme={theme}
            label={fullscreen.isFullscreen ? 'Exit full screen' : 'Full screen'}
            shortcut="F"
            keys="F"
            icon={fullscreen.isFullscreen ? Minimize2 : Maximize2}
            onClick={fullscreen.toggle}
          />
        </>
      )}
    </div>
  );
};

export default Viewer3DToolbar;
