import React, { useId } from 'react';
import {
  FILE_NAME,
  STORY_BEATS,
  VERSIONS,
  isFocused,
  leavingNote,
  versionIn,
  type PlaceId,
  type ShotId,
  type StoryBeat,
  type VersionId,
} from '../../../utils/whichVersionIsWhereStory';
import {
  NOTE_Y,
  cardBox,
  copyLabel,
  copyPath,
  noteLines,
  placeBox,
  viewOf,
  type Box,
  type Orientation,
} from './whichVersionIsWhereGeometry';

interface WhichVersionIsWhere2DProps {
  beat: StoryBeat;
  /** `portrait` narrows the columns for a phone; the section decides, the view never looks. */
  orientation?: Orientation;
}

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const FOCUS = '#f59e0b'; // amber-500
const ARROW = '#c2410c'; // orange-700

const PLACES: Record<PlaceId, { name: string; gitName: string; spoken: string }> = {
  file: { name: 'YOUR FILE', gitName: 'working tree', spoken: 'Your file' },
  staged: { name: 'STAGING AREA', gitName: 'index', spoken: 'Staging area' },
  commit: { name: 'LAST COMMIT', gitName: 'HEAD', spoken: 'Last commit' },
};

/** The places a shot keeps in frame. All three always show, so a shot only sets the outline. */
const IN_SHOT: Record<ShotId, PlaceId[]> = {
  overview: [],
  file: ['file'],
  staged: ['staged'],
  'file-staged': ['file', 'staged'],
  'staged-commit': ['staged', 'commit'],
};

/** A tint for each version, besides its word and its content. */
const TINT: Record<VersionId, { fill: string; stroke: string }> = {
  v1: { fill: '#f1f5f9', stroke: '#64748b' }, // slate
  v2: { fill: '#dbeafe', stroke: '#2563eb' }, // blue
  v3: { fill: '#d1fae5', stroke: '#059669' }, // emerald
  v4: { fill: '#ede9fe', stroke: '#7c3aed' }, // violet
};

/** One version of the file, as a card. */
const Card: React.FC<{ box: Box; version: VersionId; focused?: boolean }> = ({
  box: b,
  version,
  focused,
}) => {
  const { number, content } = VERSIONS[version];
  const tint = TINT[version];
  return (
    <>
      <rect
        x={b.x}
        y={b.y}
        width={b.w}
        height={b.h}
        rx={8}
        fill="#ffffff"
        stroke={focused ? FOCUS : tint.stroke}
        strokeWidth={focused ? 3 : 1.5}
      />
      <text x={b.x + 8} y={b.y + 18} fontSize={12} fontFamily={MONO} className="fill-slate-600">
        {FILE_NAME}
      </text>
      <text x={b.x + 8} y={b.y + 35} fontSize={12} fontWeight={700} className="fill-slate-900">
        version {number}
      </text>
      <rect
        x={b.x + 6}
        y={b.y + 43}
        width={b.w - 12}
        height={26}
        rx={4}
        fill={tint.fill}
        stroke={tint.stroke}
        strokeWidth={0.75}
      />
      <text
        x={b.x + b.w / 2}
        y={b.y + 61}
        textAnchor="middle"
        fontSize={14}
        fontWeight={700}
        fontFamily={MONO}
        className="fill-slate-900"
      >
        {content}
      </text>
    </>
  );
};

const describe = (beat: StoryBeat) =>
  beat.places
    .map((p) => `${PLACES[p.id].spoken}: version ${VERSIONS[p.version].number}.`)
    .join(' ');

const WhichVersionIsWhere2D: React.FC<WhichVersionIsWhere2DProps> = ({
  beat,
  orientation = 'landscape',
}) => {
  const uid = useId();
  const marker = `wv-arrow-${uid}`;
  const view = viewOf(orientation);
  const { action } = beat;
  const inShot = IN_SHOT[beat.shot];

  const index = STORY_BEATS.findIndex((b) => b.id === beat.id);
  const note = leavingNote(index);
  const copying = action?.kind === 'copy' ? action : undefined;
  /** What the copy replaces: shown under the arriving card until it lands, or seen leaving. */
  const replaced = copying && index > 0 ? versionIn(STORY_BEATS[index - 1], copying.to) : undefined;
  const travel = copying
    ? cardBox(orientation, copying.from).x - cardBox(orientation, copying.to).x
    : 0;

  return (
    <svg
      viewBox={`0 0 ${view.width} ${view.height}`}
      className="block h-full w-full"
      role="img"
      aria-label={`Which version is where: ${beat.title}. ${describe(beat)}`}
    >
      <style>{`
        .wv-shape { transition: stroke 300ms, stroke-width 300ms; }
        .wv-enter { animation: wv-fade 400ms ease-out both; }
        .wv-late { animation: wv-fade 400ms ease-out 700ms both; }
        .wv-travel { animation: wv-travel 900ms ease-in-out both; }
        .wv-covered { animation: wv-covered 900ms linear both; }
        .wv-leave { animation: wv-leave 700ms ease-in both; }
        @keyframes wv-fade { from { opacity: 0; } to { opacity: 1; } }
        @keyframes wv-travel { from { transform: translateX(var(--wv-from)); } to { transform: none; } }
        @keyframes wv-covered { 0%, 99% { opacity: 1; } 100% { opacity: 0; } }
        @keyframes wv-leave { from { opacity: 1; transform: none; } to { opacity: 0; transform: translateY(44px); } }
        @media (prefers-reduced-motion: reduce) {
          .wv-enter, .wv-late, .wv-travel { animation: none; }
          .wv-covered, .wv-leave { display: none; }
          .wv-shape { transition: none; }
        }
      `}</style>
      <defs>
        <marker
          id={marker}
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto"
        >
          <path d="M 0 0 L 10 5 L 0 10 z" fill={ARROW} />
        </marker>
      </defs>

      {/* The three places */}
      {beat.places.map(({ id }) => {
        const b = placeBox(orientation, id);
        const heavy = inShot.includes(id);
        return (
          <g key={id} data-viz-label data-place={id}>
            <rect
              className="wv-shape"
              x={b.x}
              y={b.y}
              width={b.w}
              height={b.h}
              rx={12}
              fill="#fff7ed"
              stroke={isFocused(beat, id) ? FOCUS : heavy ? '#ea580c' : '#fdba74'}
              strokeWidth={heavy || isFocused(beat, id) ? 2.5 : 1}
            />
            <text
              x={b.x + 10}
              y={b.y + 19}
              fontSize={12}
              fontWeight={700}
              letterSpacing={0.5}
              className="fill-orange-800"
            >
              {PLACES[id].name}
            </text>
            <text
              x={b.x + 10}
              y={b.y + 35}
              fontSize={12}
              fontFamily={MONO}
              className="fill-slate-600"
            >
              {PLACES[id].gitName}
            </text>
          </g>
        );
      })}

      {/* A copy's source and the third place stay as they are; only the target's card changes. */}
      {beat.places
        .filter((p) => p.id !== copying?.to)
        .map((p) => (
          <g key={`${p.id}:${p.version}`} data-card={p.id} className="wv-enter">
            <Card
              box={cardBox(orientation, p.id)}
              version={p.version}
              focused={isFocused(beat, `${p.id}.version`)}
            />
          </g>
        ))}

      {copying && (
        <g key={beat.id}>
          {replaced && (
            <g aria-hidden data-replaced className={note ? 'wv-leave' : 'wv-covered'}>
              <Card box={cardBox(orientation, copying.to)} version={replaced} />
            </g>
          )}
          <g
            data-card={copying.to}
            className="wv-travel"
            style={{ '--wv-from': `${travel}px` } as React.CSSProperties}
          >
            <Card
              box={cardBox(orientation, copying.to)}
              version={versionIn(beat, copying.to)}
              focused={isFocused(beat, `${copying.to}.version`)}
            />
          </g>
          <path
            data-copy={`${copying.from}-${copying.to}`}
            d={copyPath(orientation, copying.from, copying.to)}
            fill="none"
            stroke={ARROW}
            strokeWidth={2.5}
            markerEnd={`url(#${marker})`}
          />
          <text
            {...copyLabel(orientation, copying.from, copying.to)}
            textAnchor="middle"
            fontSize={12}
            fontWeight={700}
            fontFamily={MONO}
            className="fill-orange-800"
          >
            {copying.label}
          </text>
        </g>
      )}

      {/* "you edit" and "you look" sit on the lower edge of the card */}
      {action && action.kind !== 'copy' && (
        <ActionTag
          key={beat.id}
          box={cardBox(orientation, action.place)}
          text={action.kind === 'edit' ? 'you edit' : 'you look'}
        />
      )}

      {note && (
        <text
          key={note.text}
          data-note={note.place}
          className="wv-late fill-rose-800"
          fontSize={12}
          fontWeight={700}
          textAnchor="middle"
        >
          {noteLines(note.text).map((line, i) => {
            const b = placeBox(orientation, note.place);
            return (
              <tspan key={line} x={b.x + b.w / 2} y={NOTE_Y[i]}>
                {line}
              </tspan>
            );
          })}
        </text>
      )}
    </svg>
  );
};

const ActionTag: React.FC<{ box: Box; text: string }> = ({ box, text }) => {
  const w = 64;
  const x = box.x + (box.w - w) / 2;
  const y = box.y + box.h - 9;
  return (
    <g data-tag={text} className="wv-enter">
      <rect x={x} y={y} width={w} height={20} rx={10} fill="#fef3c7" stroke={FOCUS} />
      <text
        x={x + w / 2}
        y={y + 14}
        textAnchor="middle"
        fontSize={12}
        fontWeight={700}
        className="fill-amber-900"
      >
        {text}
      </text>
    </g>
  );
};

export default WhichVersionIsWhere2D;
