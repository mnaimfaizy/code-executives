import React from 'react';
import {
  isFocused,
  numbersLine,
  placeText,
  stateOf,
  type PlaceId,
  type ScenarioBeat,
} from '../../../utils/theNewsletterAtNoonScenario';
import {
  IN_SHOT,
  blockBoxes,
  boxOf,
  cellBoxes,
  coreBoxes,
  filledBlocks,
  linesOf,
  linkPaths,
  viewOf,
  type LinkPath,
  type Orientation,
  type Tone,
} from './theNewsletterAtNoonGeometry';

interface TheNewsletterAtNoon2DProps {
  beat: ScenarioBeat;
  /** `portrait` is the narrower drawing, for a phone. The section decides. */
  orientation?: Orientation;
}

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const REQUEST = '#4338ca'; // indigo-700
const AWAY = '#be123c'; // rose-700
const FOCUS = '#f59e0b'; // amber-500

const TONE: Record<Tone, string> = {
  name: 'fill-slate-800',
  quiet: 'fill-slate-600',
  empty: 'fill-slate-500',
  good: 'fill-emerald-700',
  bad: 'fill-rose-700',
};

const MACHINES = ['visitors', 'balancer', 'serverA', 'serverB', 'cache', 'database'] as const;
const PLACES: PlaceId[] = [...MACHINES, 'waiting', 'numbers'];

const describe = (beat: ScenarioBeat) =>
  [
    `This second: ${numbersLine(beat)}.`,
    ...MACHINES.slice(1).map((m) => `${placeText(beat, m).join(': ')}.`),
    `${beat.waiting} requests are waiting.`,
  ].join(' ');

/** The arrowhead at the end of a used link: its tip is the end of the link. */
function arrowHead({ from, to }: LinkPath): string {
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  const [ux, uy] = [(to.x - from.x) / length, (to.y - from.y) / length];
  const [bx, by] = [to.x - 9 * ux, to.y - 9 * uy];
  return `${to.x},${to.y} ${bx - 5 * uy},${by + 5 * ux} ${bx + 5 * uy},${by - 5 * ux}`;
}

const TheNewsletterAtNoon2D: React.FC<TheNewsletterAtNoon2DProps> = ({
  beat,
  orientation = 'landscape',
}) => {
  const view = viewOf(orientation);
  const inShot = IN_SHOT[beat.shot];
  const cells = cellBoxes(orientation);
  const links = linkPaths(orientation, beat);
  const filled = filledBlocks(beat);
  return (
    <svg
      viewBox={`0 0 ${view.width} ${view.height}`}
      className="block h-full w-full"
      role="img"
      aria-label={`The newsletter at noon: ${beat.title}. ${describe(beat)}`}
    >
      <style>{`
        .nn-shape { transition: fill 300ms, stroke 300ms; }
        .nn-block { transition: opacity 250ms ease-out; }
        .nn-flow { animation: nn-flow 1.6s linear infinite; }
        @keyframes nn-flow { from { stroke-dashoffset: 16; } to { stroke-dashoffset: 0; } }
        @media (prefers-reduced-motion: reduce) {
          .nn-shape, .nn-block { transition: none; }
          .nn-flow { animation: none; opacity: 0; }
        }
      `}</style>

      {/*
        Under the links: the lane in front of the database, and places without a machine. A link
        that passes through one of them stays visible all the way.
      */}
      {PLACES.map((place) => {
        const empty = stateOf(beat, place) === 'absent';
        if (!empty && place !== 'waiting') return null;
        const box = boxOf(orientation, place);
        return (
          <rect
            key={place}
            data-under={place}
            x={box.x}
            y={box.y}
            width={box.w}
            height={box.h}
            rx={7}
            fill="#ffffff"
            stroke={empty ? '#94a3b8' : '#cbd5e1'}
            strokeDasharray={empty ? '5 4' : undefined}
          />
        );
      })}

      {links.map((link) => {
        const { id, from, to, used } = link;
        const line = { x1: from.x, y1: from.y, x2: to.x, y2: to.y };
        return used ? (
          <g key={id} data-link={id} data-used>
            <line {...line} stroke={REQUEST} strokeWidth={3} />
            {/* Dashes that move at one slow speed. It says nothing about the number. */}
            <line
              {...line}
              className="nn-flow"
              stroke="#c7d2fe"
              strokeWidth={3}
              strokeDasharray="5 11"
            />
            <polygon points={arrowHead(link)} fill={REQUEST} />
          </g>
        ) : (
          <line key={id} data-link={id} {...line} stroke="#cbd5e1" strokeWidth={1} />
        );
      })}

      {PLACES.map((place) => {
        const box = boxOf(orientation, place);
        const state = stateOf(beat, place);
        const [empty, away] = [state === 'absent', state === 'away'];
        return (
          <g key={place} data-place={place} data-state={state}>
            {isFocused(beat, place) && (
              <rect
                data-focus={place}
                x={box.x - 2.5}
                y={box.y - 2.5}
                width={box.w + 5}
                height={box.h + 5}
                rx={9}
                fill="none"
                stroke={FOCUS}
                strokeWidth={2.5}
              />
            )}
            {place !== 'waiting' && !empty && (
              <rect
                className="nn-shape"
                x={box.x}
                y={box.y}
                width={box.w}
                height={box.h}
                rx={7}
                fill="#f8fafc"
                stroke={away ? AWAY : inShot.includes(place) ? '#64748b' : '#cbd5e1'}
                strokeWidth={away ? 2 : inShot.includes(place) ? 1.5 : 1}
              />
            )}
          </g>
        );
      })}

      {cells.slice(1).map((c) => (
        <line key={c.x} x1={c.x} y1={c.y} x2={c.x} y2={c.y + c.h} stroke="#cbd5e1" />
      ))}

      {coreBoxes(orientation, beat).map((core, i) => (
        <g key={i} data-core={core.work}>
          <rect
            x={core.x}
            y={core.y}
            width={core.w}
            height={core.h}
            fill="#ffffff"
            stroke="#475569"
          />
          {core.work > 0 && (
            <rect
              x={core.x}
              y={core.y}
              width={(core.w * core.work) / 100}
              height={core.h}
              fill="#475569"
            />
          )}
        </g>
      ))}

      {/* All 20 are always there, so that new ones appear one after another and old ones fade. */}
      {blockBoxes(orientation).map((block, i) => (
        <rect
          key={i}
          data-block={i < filled ? 'waiting' : 'none'}
          className="nn-block"
          x={block.x}
          y={block.y}
          width={block.w}
          height={block.h}
          rx={2}
          fill={REQUEST}
          opacity={i < filled ? 1 : 0}
          style={{ transitionDelay: i < filled ? `${i * 38}ms` : '0ms' }}
        />
      ))}

      {links.map(
        ({ id, label }) =>
          label && (
            <g key={id} data-link-label={id}>
              <rect
                x={label.box.x}
                y={label.box.y}
                width={label.box.w}
                height={label.box.h}
                rx={4}
                fill="#ffffff"
              />
              <text
                data-viz-label
                x={label.box.x + label.box.w / 2}
                y={label.box.y + 12}
                textAnchor="middle"
                fontSize={12}
                fontFamily={MONO}
                fontWeight={600}
                fill={REQUEST}
              >
                {label.text}
              </text>
            </g>
          )
      )}

      {linesOf(orientation, beat).map((line) => (
        <text
          key={`${line.place}:${line.x}:${line.y}`}
          data-viz-label
          data-text={line.place}
          x={line.x}
          y={line.y}
          fontSize={12}
          fontFamily={MONO}
          fontWeight={['name', 'good', 'bad'].includes(line.tone) ? 700 : undefined}
          className={TONE[line.tone]}
        >
          {line.text}
        </text>
      ))}
    </svg>
  );
};

export default TheNewsletterAtNoon2D;
