import React, { useId } from 'react';
import {
  COMMITS,
  fileInFolder,
  headCommit,
  isDetached,
  isFocused,
  isLost,
  type CommitName,
  type ScenarioBeat,
  type ShotId,
} from '../../../utils/theFixThatDisappearedScenario';
import {
  PAD,
  cardBox,
  fileBox,
  lostTextY,
  parentPath,
  placeLabels,
  reflogLineBox,
  reflogText,
  regionBox,
  viewOf,
  type Orientation,
  type PlacedLabel,
} from './theFixThatDisappearedGeometry';

interface TheFixThatDisappeared2DProps {
  beat: ScenarioBeat;
  /** `portrait` puts the reflog below the commits, for a phone. The section decides. */
  orientation?: Orientation;
}

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const FOCUS = '#f59e0b'; // amber-500
const LINK = '#64748b'; // slate-500

/** The regions a shot keeps in frame. Both always show, so a shot only sets the outline. */
const IN_SHOT: Record<ShotId, ('commits' | 'reflog')[]> = {
  overview: [],
  commits: ['commits'],
  reflog: ['reflog'],
  'commits-reflog': ['commits', 'reflog'],
};

const HEADING = { commits: 'Your repository', reflog: 'HEAD reflog, newest first' } as const;

function describe(beat: ScenarioBeat): string {
  const at = `the commit ${COMMITS[headCommit(beat)].message}`;
  const head = 'branch' in beat.head ? `HEAD is on ${beat.head.branch}, at ${at}.` : '';
  const fix = beat.commits.includes('fix')
    ? isLost(beat, 'fix')
      ? ' No branch or tag leads to your fix.'
      : ' Your fix is not lost.'
    : '';
  return `${isDetached(beat) ? `HEAD points straight at ${at}.` : head} invoice.js in your folder says ${fileInFolder(beat)}.${fix}`;
}

const CommitView: React.FC<{
  name: CommitName;
  lost: boolean;
  focused: boolean;
  orientation: Orientation;
}> = ({ name, lost, focused, orientation }) => {
  const b = cardBox(orientation, name);
  const cx = b.x + b.w / 2;
  return (
    <>
      <rect
        className="fd-shape"
        x={b.x}
        y={b.y}
        width={b.w}
        height={b.h}
        rx={7}
        fill={lost ? '#f8fafc' : '#ffffff'}
        stroke={focused ? FOCUS : lost ? '#94a3b8' : '#f97316'}
        strokeWidth={focused ? 3 : 1.5}
        strokeDasharray={lost ? '5 3' : undefined}
      />
      <text
        x={cx}
        y={b.y + 16}
        textAnchor="middle"
        fontSize={12}
        fontWeight={700}
        fontFamily={MONO}
        className={lost ? 'fill-slate-600' : 'fill-orange-800'}
      >
        {COMMITS[name].gitId}
      </text>
      <text
        x={cx}
        y={b.y + 32}
        textAnchor="middle"
        fontSize={12}
        className={lost ? 'fill-slate-600' : 'fill-slate-900'}
      >
        {COMMITS[name].message}
      </text>
      {lost && (
        <text
          data-lost={name}
          x={cx}
          y={lostTextY(b)}
          textAnchor="middle"
          fontSize={12}
          fontWeight={700}
          className="fd-enter fill-slate-600"
        >
          no branch or tag
        </text>
      )}
    </>
  );
};

/** Branches are round, tags have a point on the left, and a detached HEAD has square corners. */
const LABEL_LOOK = {
  branch: { fill: '#9a3412', stroke: '#9a3412', text: 'fill-white' },
  tag: { fill: '#d1fae5', stroke: '#059669', text: 'fill-emerald-800' },
  head: { fill: '#1e293b', stroke: '#1e293b', text: 'fill-white' },
} as const;

const TAG_POINT = 8;

const LabelView: React.FC<{ label: PlacedLabel; focused: boolean }> = ({ label, focused }) => {
  const look = LABEL_LOOK[label.kind];
  const { w, h } = label;
  const shape = {
    className: 'fd-shape',
    fill: look.fill,
    stroke: focused ? FOCUS : look.stroke,
    strokeWidth: focused ? 3 : 1,
  };
  const tag = label.kind === 'tag';
  return (
    <>
      {tag ? (
        <path {...shape} d={`M 0 ${h / 2} L ${TAG_POINT} 0 H ${w} V ${h} H ${TAG_POINT} Z`} />
      ) : (
        <rect {...shape} width={w} height={h} rx={label.kind === 'head' ? 0 : 8} />
      )}
      <text
        x={tag ? (w + TAG_POINT) / 2 : w / 2}
        y={13}
        textAnchor="middle"
        fontSize={12}
        fontWeight={700}
        className={look.text}
      >
        {label.text}
      </text>
    </>
  );
};

const TheFixThatDisappeared2D: React.FC<TheFixThatDisappeared2DProps> = ({
  beat,
  orientation = 'landscape',
}) => {
  const markerId = `fd-link-${useId()}`;
  const view = viewOf(orientation);
  const inShot = IN_SHOT[beat.shot];
  const file = fileBox(orientation);
  const textAt = reflogText(orientation);

  return (
    <svg
      viewBox={`0 0 ${view.width} ${view.height}`}
      className="block h-full w-full"
      role="img"
      aria-label={`The fix that disappeared: ${beat.title}. ${describe(beat)}`}
    >
      <style>{`
        .fd-shape { transition: fill 500ms, stroke 300ms, stroke-width 300ms; }
        .fd-move { transition: transform 600ms ease-in-out; }
        .fd-enter { animation: fd-fade 500ms ease-out both; }
        @keyframes fd-fade { from { opacity: 0; } to { opacity: 1; } }
        @media (prefers-reduced-motion: reduce) {
          .fd-shape, .fd-move { transition: none; }
          .fd-enter { animation: none; }
        }
      `}</style>
      <defs>
        <marker
          id={markerId}
          viewBox="0 0 10 10"
          refX="9"
          refY="5"
          markerWidth="5"
          markerHeight="5"
          orient="auto"
        >
          <path d="M 0 0 L 10 5 L 0 10 z" fill={LINK} />
        </marker>
      </defs>

      {(['commits', 'reflog'] as const).map((region) => {
        const r = regionBox(orientation, region);
        const heavy = inShot.includes(region);
        return (
          <g key={region} data-region={region}>
            <rect
              className="fd-shape"
              x={r.x}
              y={r.y}
              width={r.w}
              height={r.h}
              rx={10}
              fill={region === 'commits' ? '#fff7ed' : '#f1f5f9'}
              stroke={heavy ? '#ea580c' : region === 'commits' ? '#fed7aa' : '#cbd5e1'}
              strokeWidth={heavy ? 2.5 : 1}
            />
            <text
              data-viz-label
              x={r.x + PAD}
              y={r.y + 17}
              fontSize={12}
              fontWeight={700}
              className="fill-slate-900"
            >
              {HEADING[region]}
            </text>
          </g>
        );
      })}

      <g data-viz-label data-file={fileInFolder(beat)}>
        {isFocused(beat, 'file') && (
          <rect x={file.x - 4} y={file.y} width={file.w} height={file.h} rx={4} fill="#fde68a" />
        )}
        <text x={file.x} y={file.y + 13} fontSize={12} className="fill-slate-800">
          invoice.js in your folder:
          <tspan dx={6} fontFamily={MONO} fontWeight={700}>
            {fileInFolder(beat)}
          </tspan>
        </text>
      </g>

      {beat.commits.map((name) => {
        const { parent } = COMMITS[name];
        if (!parent) return null;
        return (
          <path
            key={name}
            data-parent={name}
            className="fd-enter"
            d={parentPath(orientation, name, parent)}
            fill="none"
            stroke={LINK}
            strokeWidth={1.75}
            strokeDasharray={isLost(beat, name) ? '4 3' : undefined}
            markerEnd={`url(#${markerId})`}
          />
        );
      })}

      {beat.commits.map((name) => (
        <g
          key={name}
          data-viz-label
          data-commit={name}
          data-state={isLost(beat, name) ? 'lost' : 'kept'}
          className="fd-enter"
        >
          <CommitView
            name={name}
            lost={isLost(beat, name)}
            focused={isFocused(beat, `commit.${name}`)}
            orientation={orientation}
          />
        </g>
      ))}

      {beat.commits
        .flatMap((name) => placeLabels(orientation, beat, name))
        .map((label) => (
          <g
            key={label.key}
            data-viz-label
            data-label={label.key}
            className="fd-move"
            style={{ transform: `translate(${label.x}px, ${label.y}px)` }}
          >
            <LabelView
              label={label}
              focused={isFocused(beat, label.key) || (label.withHead && isFocused(beat, 'head'))}
            />
          </g>
        ))}

      {beat.reflog.map((line, n) => {
        const b = reflogLineBox(orientation, n);
        const focused = isFocused(beat, `reflog.${line.id}`);
        return (
          <g
            key={line.id}
            data-viz-label
            data-reflog={line.id}
            className="fd-move"
            style={{ transform: `translate(${b.x}px, ${b.y}px)` }}
          >
            <g className="fd-enter">
              {focused && (
                <>
                  <rect width={b.w} height={b.h} rx={4} fill="#fde68a" />
                  <rect data-marker width={4} height={b.h} rx={2} fill="#b45309" />
                </>
              )}
              <text
                x={textAt.id.x}
                y={textAt.id.y}
                fontSize={12}
                fontFamily={MONO}
                className="fill-slate-900"
              >
                {`HEAD@{${n}} `}
                <tspan fontWeight={700}>{COMMITS[line.commit].gitId}</tspan>
              </text>
              <text x={textAt.text.x} y={textAt.text.y} fontSize={12} className="fill-slate-800">
                {line.text}
              </text>
            </g>
          </g>
        );
      })}
    </svg>
  );
};

export default TheFixThatDisappeared2D;
