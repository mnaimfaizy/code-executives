import React, { useId } from 'react';
import {
  STORY_BEATS,
  changedFiles,
  getObject,
  getReferences,
  isFocused,
  slotKey,
  tagFor,
  writtenOn,
  type FileId,
  type GitObject,
  type ObjectId,
  type ShotId,
  type StoryBeat,
  type Tag,
} from '../../../utils/whatDoesACommitWriteStory';
import {
  aboveY,
  arrowOf,
  belowY,
  fileBox,
  layoutOf,
  lineY,
  objectBox,
  type Box,
  type Orientation,
} from './whatDoesACommitWriteGeometry';

interface WhatDoesACommitWrite2DProps {
  beat: StoryBeat;
  /** `portrait` puts the files above the objects, for a phone. The section decides. */
  orientation?: Orientation;
}

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const FOCUS = '#f59e0b'; // amber-500
const LINK = '#64748b'; // slate-500
const LINK_FOCUS = '#d97706'; // amber-600

/** Blob, tree and commit have the colours of the four buttons on the Object Model page. */
const KIND: Record<GitObject['kind'], { stroke: string; fill: string; word: string }> = {
  blob: { stroke: '#3b82f6', fill: '#eff6ff', word: 'fill-blue-800' },
  tree: { stroke: '#16a34a', fill: '#f0fdf4', word: 'fill-green-800' },
  commit: { stroke: '#f97316', fill: '#fff7ed', word: 'fill-orange-800' },
};

const TAG_CLASS: Record<Tag, string> = {
  new: 'fill-emerald-800',
  reused: 'fill-violet-800',
  'not in Git': 'fill-rose-800',
};

/** What each shot keeps in frame. Everything always shows, so a shot only sets the outline. */
const IN_SHOT: Record<ShotId, (FileId | ObjectId)[]> = {
  overview: [],
  files: ['file-app', 'file-guide'],
  'src-line': ['src-tree-1', 'app-blob-1'],
  second: ['commit-2', 'top-tree-2', 'src-tree-2', 'app-blob-2', 'docs-tree', 'commit-1'],
  shared: ['top-tree-1', 'top-tree-2', 'docs-tree', 'guide-blob'],
  first: ['commit-1', 'top-tree-1', 'src-tree-1', 'app-blob-1', 'docs-tree', 'guide-blob'],
  blobs: ['app-blob-1', 'app-blob-2'],
};

interface Line {
  text: string;
  /** Second part of the line, e.g. the id after a tree entry's name. */
  id?: string;
  /** Focus key of the slot this line shows. */
  slot?: string;
  bold?: boolean;
}

const nameOf = (o: GitObject) =>
  o.kind === 'commit' ? `commit "${o.message}"` : `${o.kind} ${o.gitId}`;

/** A card's lines after its name. `marks` puts a `-` or `+` in front of a blob's lines. */
function linesOf(beat: StoryBeat, o: GitObject, marks: Map<string, string>): Line[] {
  if (o.kind === 'blob') {
    const slot = slotKey(o.id, 'lines');
    return o.lines.map((text) => {
      const mark = marks.get(`${o.id}:${text}`);
      return { text: mark ? `${mark} ${text}` : text, slot: mark ? slot : undefined };
    });
  }
  const targetId = (id: ObjectId) => {
    const target = getObject(beat, id);
    return target && target.kind !== 'commit' ? target.gitId : '';
  };
  if (o.kind === 'tree')
    return o.entries.map((e) => ({
      text: e.name,
      id: targetId(e.target),
      slot: slotKey(o.id, e.name),
    }));
  const lines: Line[] = [{ text: 'tree', id: targetId(o.tree), slot: slotKey(o.id, 'tree') }];
  const parent = o.parent && getObject(beat, o.parent);
  if (parent?.kind === 'commit')
    lines.push({ text: `parent "${parent.message}"`, slot: slotKey(o.id, 'parent') });
  return lines;
}

/** On the beat that compares, the lines `changedFiles` finds, marked as `git show` does. */
function changeMarks(beat: StoryBeat): Map<string, string> {
  const marks = new Map<string, string>();
  if (!isFocused(beat, 'app-blob-1.lines')) return marks;
  for (const { removed, added } of changedFiles(beat, 'commit-1', 'commit-2')) {
    for (const line of removed) marks.set(`app-blob-1:${line}`, '-');
    for (const line of added) marks.set(`app-blob-2:${line}`, '+');
  }
  return marks;
}

/** A line of yours that is in no blob is the one you just changed. */
const inSomeBlob = (beat: StoryBeat, line: string) =>
  beat.objects.some((o) => o.kind === 'blob' && o.lines.includes(line));

function describe(beat: StoryBeat, index: number): string {
  const tagged = (tag: Tag) => beat.objects.filter((o) => tagFor(index, o.id) === tag).map(nameOf);
  const parts = [`Objects stored by Git: ${beat.objects.length}.`];
  for (const [tag, word] of [
    ['new', 'New'],
    ['reused', 'Reused'],
  ] as const) {
    const names = tagged(tag);
    if (names.length) parts.push(`${word}: ${names.join(', ')}.`);
  }
  return parts.join(' ');
}

const Card: React.FC<{
  box: Box;
  stroke: string;
  fill: string;
  focused: boolean;
  heavy: boolean;
  lines: Line[];
  headClass: string;
  beat: StoryBeat;
}> = ({ box: b, stroke, fill, focused, heavy, lines, headClass, beat }) => (
  <>
    <rect
      className="cw-shape"
      x={b.x}
      y={b.y}
      width={b.w}
      height={b.h}
      rx={7}
      fill={fill}
      stroke={focused ? FOCUS : stroke}
      strokeWidth={focused ? 3 : heavy ? 2.5 : 1.25}
    />
    {lines.map((line, i) => {
      const y = b.y + lineY(i);
      return (
        <g key={i}>
          {line.slot && isFocused(beat, line.slot) && (
            <rect x={b.x + 3} y={y - 12} width={b.w - 6} height={16} rx={3} fill="#fde68a" />
          )}
          <text
            x={b.x + 6}
            y={y}
            fontSize={12}
            fontWeight={line.bold ? 700 : 400}
            fontFamily={MONO}
            className={line.bold ? headClass : 'fill-slate-800'}
          >
            {line.text}
            {line.id && ` ${line.id}`}
          </text>
        </g>
      );
    })}
  </>
);

const WhatDoesACommitWrite2D: React.FC<WhatDoesACommitWrite2DProps> = ({
  beat,
  orientation = 'landscape',
}) => {
  const uid = useId();
  const markerId = (focused: boolean) => `cw-arrow-${focused ? 'focus' : 'link'}-${uid}`;
  const layout = layoutOf(orientation);
  const index = STORY_BEATS.findIndex((b) => b.id === beat.id);
  const inShot = IN_SHOT[beat.shot];
  const marks = changeMarks(beat);

  /** New objects appear one after another, each after what it points to. */
  const written = writtenOn(index);
  const delayOf = (id: ObjectId): React.CSSProperties => ({
    animationDelay: `${Math.max(0, written.indexOf(id)) * 350}ms`,
  });

  const regions = [
    { box: layout.filesRegion, y: layout.titleY.files, title: 'YOUR FILES' },
    {
      box: layout.objectsRegion,
      y: layout.titleY.objects,
      title: `STORED BY GIT: ${beat.objects.length} OBJECTS`,
    },
  ];

  return (
    <svg
      viewBox={`0 0 ${layout.view.width} ${layout.view.height}`}
      className="block h-full w-full"
      role="img"
      aria-label={`What a commit writes: ${beat.title}. ${describe(beat, index)}`}
    >
      <style>{`
        .cw-shape { transition: stroke 300ms, stroke-width 300ms; }
        .cw-enter { animation: cw-fade 400ms ease-out both; }
        @keyframes cw-fade { from { opacity: 0; } to { opacity: 1; } }
        @media (prefers-reduced-motion: reduce) {
          .cw-shape { transition: none; }
          .cw-enter { animation: none; }
        }
      `}</style>
      <defs>
        {[false, true].map((focused) => (
          <marker
            key={String(focused)}
            id={markerId(focused)}
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth={focused ? 5 : 7}
            markerHeight={focused ? 5 : 7}
            orient="auto"
          >
            <path d="M 0 0 L 10 5 L 0 10 z" fill={focused ? LINK_FOCUS : LINK} />
          </marker>
        ))}
      </defs>

      {regions.map(({ box: b, y, title }, i) => (
        <g key={i}>
          <rect
            x={b.x}
            y={b.y}
            width={b.w}
            height={b.h}
            rx={10}
            fill={i === 0 ? '#fff7ed' : '#f8fafc'}
            stroke={i === 0 ? '#fed7aa' : '#cbd5e1'}
          />
          <text
            x={b.x + 7}
            y={y}
            fontSize={12}
            fontWeight={700}
            letterSpacing={0.5}
            className={i === 0 ? 'fill-orange-800' : 'fill-slate-700'}
          >
            {title}
          </text>
        </g>
      ))}

      {beat.files.map((file) => {
        const box = fileBox(orientation, file);
        const tag = tagFor(index, file.id);
        return (
          <g key={file.id} data-viz-label data-file={file.id}>
            <Card
              box={box}
              stroke="#fb923c"
              fill="#ffffff"
              focused={isFocused(beat, file.id) || isFocused(beat, slotKey(file.id, 'lines'))}
              heavy={inShot.includes(file.id)}
              lines={[
                { text: file.path, bold: true },
                ...file.lines.map((text) => ({
                  text,
                  slot: inSomeBlob(beat, text) ? undefined : slotKey(file.id, 'lines'),
                })),
              ]}
              headClass="fill-slate-900"
              beat={beat}
            />
            {tag && <CardTag tag={tag} x={box.x + box.w} y={belowY(box)} />}
          </g>
        );
      })}

      {getReferences(beat).map((ref) => {
        const from = getObject(beat, ref.from);
        const to = getObject(beat, ref.to);
        if (!from || !to) return null;
        const a = arrowOf(orientation, ref, from, to);
        const focused = isFocused(beat, ref.key);
        return (
          <g key={ref.key} className="cw-enter" style={delayOf(ref.from)}>
            <line
              data-arrow={ref.key}
              className="cw-shape"
              x1={a.from.x}
              y1={a.from.y}
              x2={a.to.x}
              y2={a.to.y}
              stroke={focused ? LINK_FOCUS : LINK}
              strokeWidth={focused ? 3 : 1.5}
              markerEnd={`url(#${markerId(focused)})`}
            />
            {ref.kind === 'parent' && (
              <text
                x={(a.from.x + a.to.x) / 2}
                y={a.from.y - 7}
                textAnchor="middle"
                fontSize={12}
                fontWeight={700}
                className="fill-slate-700"
              >
                parent
              </text>
            )}
          </g>
        );
      })}

      {beat.objects.map((o) => {
        const box = objectBox(orientation, o.cell);
        const tag = tagFor(index, o.id);
        const kind = KIND[o.kind];
        return (
          <g
            key={o.id}
            data-viz-label
            data-object={o.id}
            className="cw-enter"
            style={delayOf(o.id)}
          >
            <Card
              box={box}
              stroke={kind.stroke}
              fill={kind.fill}
              focused={isFocused(beat, o.id)}
              heavy={inShot.includes(o.id)}
              lines={[{ text: nameOf(o), bold: true }, ...linesOf(beat, o, marks)]}
              headClass={kind.word}
              beat={beat}
            />
            {(o.id === 'top-tree-1' || o.id === 'top-tree-2') && (
              <text x={box.x} y={aboveY(box)} fontSize={12} className="fill-slate-600">
                top tree
              </text>
            )}
            {tag && (
              <CardTag
                tag={tag}
                x={box.x + box.w}
                y={tag === 'reused' ? belowY(box) : aboveY(box)}
              />
            )}
          </g>
        );
      })}
    </svg>
  );
};

/** A word at the right end of a card, above or below it. */
const CardTag: React.FC<{ tag: Tag; x: number; y: number }> = ({ tag, x, y }) => (
  <text
    data-tag={tag}
    x={x}
    y={y}
    textAnchor="end"
    fontSize={12}
    fontWeight={700}
    className={TAG_CLASS[tag]}
  >
    {tag}
  </text>
);

export default WhatDoesACommitWrite2D;
