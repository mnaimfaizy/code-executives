import React from 'react';
import {
  isFocused,
  short,
  type ScenarioBeat,
} from '../../../utils/theLoginThatFailsInTheFirstTabScenario';
import {
  IN_SHOT,
  LINE_H,
  MARGIN,
  boxOf,
  lineAt,
  linesOf,
  outlines,
  textWidth,
  viewOf,
  type BoxId,
  type Orientation,
  type Tone,
} from './theLoginThatFailsInTheFirstTabGeometry';

interface TheLoginThatFailsInTheFirstTab2DProps {
  beat: ScenarioBeat;
  /** `portrait` puts the boxes in two columns, for a phone. The section decides. */
  orientation?: Orientation;
}

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const FOCUS = '#fde68a'; // amber-200

const LOOK: Record<BoxId, { fill: string; stroke: string }> = {
  tab1: { fill: '#fff7ed', stroke: '#fdba74' },
  tab2: { fill: '#fff7ed', stroke: '#fdba74' },
  storage: { fill: '#fffbeb', stroke: '#fcd34d' },
  app: { fill: '#fffbeb', stroke: '#fcd34d' },
  request: { fill: '#ffffff', stroke: '#94a3b8' },
  auth: { fill: '#f1f5f9', stroke: '#cbd5e1' },
  api: { fill: '#f0fdfa', stroke: '#99f6e4' },
  sam: { fill: '#fdf2f8', stroke: '#fbcfe8' },
};

const TONE: Record<Tone, string> = {
  name: 'fill-slate-900',
  quiet: 'fill-slate-600',
  good: 'fill-green-800',
  bad: 'fill-rose-800',
};

const BOXES: BoxId[] = ['tab1', 'tab2', 'storage', 'app', 'request', 'auth', 'api', 'sam'];

function describe(beat: ScenarioBeat): string {
  const { tabs, storage, appVerifier, sam } = beat;
  const stored = storage.map((s) => short(s.verifier)).join(' and ');
  const request = linesOf('landscape', beat, 'request')
    .map((l) => l.text)
    .join(', ');
  return [
    `Tab 1: ${tabs.tab1.status}. Tab 2: ${tabs.tab2.status}.`,
    stored ? `localStorage has the verifier ${stored}.` : 'localStorage is empty.',
    appVerifier ? `The app's JavaScript has the verifier ${short(appVerifier)}.` : '',
    beat.request ? `Request: ${request}.` : 'No request.',
    sam.answer ? `Sam's last answer: ${sam.answer}.` : '',
  ]
    .filter(Boolean)
    .join(' ');
}

/** A failed tab has a dashed outline as well as its words. */
const isBroken = (beat: ScenarioBeat, id: string) =>
  (id === 'tab1' || id === 'tab2') &&
  ['sign-in failed', 'stopped by an error'].includes(beat.tabs[id].status);

const TheLoginThatFailsInTheFirstTab2D: React.FC<TheLoginThatFailsInTheFirstTab2DProps> = ({
  beat,
  orientation = 'landscape',
}) => {
  const view = viewOf(orientation);
  const inShot = IN_SHOT[beat.shot];
  return (
    <svg
      viewBox={`0 0 ${view.width} ${view.height}`}
      className="block h-full w-full"
      role="img"
      aria-label={`The login that fails in the first tab: ${beat.title}. ${describe(beat)}`}
    >
      <style>{`
        .lf-shape { transition: fill 300ms, stroke 300ms, stroke-width 300ms; }
        .lf-enter { animation: lf-fade 500ms ease-out both; }
        @keyframes lf-fade { from { opacity: 0; } to { opacity: 1; } }
        @media (prefers-reduced-motion: reduce) {
          .lf-shape { transition: none; }
          .lf-enter { animation: none; }
        }
      `}</style>

      {outlines(orientation).map(({ id, box, holds }) => {
        const heavy = holds.some((h) => inShot.includes(h));
        const broken = isBroken(beat, id);
        const look = LOOK[holds[0]];
        return (
          <rect
            key={id}
            data-outline={id}
            data-broken={broken || undefined}
            data-focus={id === 'request' && isFocused(beat, 'request') ? 'request' : undefined}
            className="lf-shape"
            x={box.x}
            y={box.y}
            width={box.w}
            height={box.h}
            rx={8}
            fill={id === 'request' && isFocused(beat, 'request') ? '#fef3c7' : look.fill}
            stroke={broken ? '#e11d48' : heavy ? '#ea580c' : look.stroke}
            strokeWidth={heavy || broken ? 2.5 : 1}
            strokeDasharray={broken ? '6 3' : undefined}
          />
        );
      })}

      {BOXES.map((id) => {
        const box = boxOf(orientation, id);
        return (
          <g key={id} data-box={id}>
            {linesOf(orientation, beat, id).map((line) => {
              const at = lineAt(box, line);
              // The request lights its whole band instead.
              const focused = id !== 'request' && !!line.focus && isFocused(beat, line.focus);
              return (
                // The key holds the text, so a line that changes fades in.
                <g key={`${line.row}:${line.dx ?? 0}:${line.text}`} className="lf-enter">
                  {focused && (
                    <rect
                      data-focus={line.focus}
                      x={at.x - 3}
                      y={at.y - 12}
                      width={Math.min(
                        textWidth(line.text) + 6,
                        box.x + box.w - at.x + 3 - MARGIN / 2
                      )}
                      height={LINE_H}
                      fill={FOCUS}
                    />
                  )}
                  <text
                    data-viz-label
                    x={at.x}
                    y={at.y}
                    fontSize={12}
                    fontFamily={MONO}
                    fontWeight={line.tone === 'name' || line.tone === 'bad' ? 700 : undefined}
                    className={line.tone ? TONE[line.tone] : 'fill-slate-800'}
                  >
                    {/* SVG draws two spaces as one. */}
                    {line.text.replaceAll('  ', '\u00a0\u00a0')}
                  </text>
                </g>
              );
            })}
          </g>
        );
      })}
    </svg>
  );
};

export default TheLoginThatFailsInTheFirstTab2D;
