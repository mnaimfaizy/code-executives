import React from 'react';
import { useReducedMotion } from '../../../../../shared/hooks/useReducedMotion';
import {
  STORY_BEATS,
  counterText,
  isFocused,
  isIndexPage,
  matchesOnReadPages,
  pageNumber,
  type StoryBeat,
} from '../../../utils/howManyPagesDoesItReadStory';
import {
  COLORS,
  FONT,
  drawBeat,
  type Arrow,
  type Orientation,
  type PageDrawing,
  type TextLine,
} from './howManyPagesDoesItReadGeometry';

interface HowManyPagesDoesItRead2DProps {
  beat: StoryBeat;
  /** `portrait` is the phone's layout; the section decides, the view never looks. */
  orientation?: Orientation;
}

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const RADIUS = 5;
/** From one page being marked as read to the next. */
const STEP_MS = 110;

const pageName = (id: string) =>
  isIndexPage(id)
    ? id === 'top'
      ? 'the top index page'
      : `${id.split('.')[0]} index page ${pageNumber(id)}`
    : `table page ${pageNumber(id)}`;

/** What the drawing shows, in words. */
function describeBeat(beat: StoryBeat): string {
  if (beat.growth)
    return [
      `Pages read: ${beat.title}.`,
      ...beat.growth.map(
        ({ rows, scan, lookup }) => `${rows} rows: full scan ${scan}, lookup ${lookup}.`
      ),
    ].join(' ');
  const { query, read, leadsTo } = beat;
  const found = matchesOnReadPages(beat);
  const wanted =
    query &&
    (query.from === query.to ? `order ${query.from}` : `orders ${query.from} to ${query.to}`);
  return [
    `Pages read: ${beat.title}.`,
    `A table of ${beat.table.length} pages, ${beat.index ? 'and an index of 9 pages' : 'and no index'}.`,
    ...(query ? [`${query.kind === 'scan' ? 'Full scan' : 'Lookup'} for ${wanted}.`] : []),
    ...(read.length ? [`Read in this order: ${read.map(pageName).join(', ')}.`] : []),
    ...(leadsTo ? [`This leads to ${pageName(leadsTo)}.`] : []),
    ...(found.length ? [`Found: ${found.join(', ')}.`] : []),
    `${counterText(beat).join(', ')}.`,
  ].join(' ');
}

const Line: React.FC<{ line: TextLine; name: string; fill: string; weight?: number }> = ({
  line,
  name,
  fill,
  weight,
}) => (
  <text
    data-viz-label
    data-text={name}
    x={line.x}
    y={line.y}
    fontSize={FONT}
    fontWeight={weight}
    fontFamily={MONO}
    textAnchor={line.anchor}
    fill={fill}
  >
    {line.text}
  </text>
);

/** The band at the top of a page: round above, straight below. */
const headingBand = (w: number, h: number) =>
  `M 0 ${h} L 0 ${RADIUS} C 0 2 2 0 ${RADIUS} 0 L ${w - RADIUS} 0 C ${w - 2} 0 ${w} 2 ${w} ${RADIUS} L ${w} ${h} Z`;

const Page: React.FC<{
  page: PageDrawing;
  beat: StoryBeat;
  /** When a page that is read on this beat gets its mark; undefined without motion. */
  delay?: number;
}> = ({ page, beat, delay }) => {
  const colors = COLORS[page.kind];
  const read = beat.read.includes(page.id);
  const focused = isFocused(beat, page.id);
  const outline = focused ? COLORS.focus : read ? colors.read : colors.stroke;
  const mark = {
    className: delay === undefined ? '' : 'hmp-mark',
    style: delay ? { animationDelay: `${delay}ms` } : undefined,
  };
  return (
    <g data-viz-label data-page={page.id} data-read={read} data-focused={focused}>
      <g transform={`translate(${page.x} ${page.y})`}>
        <rect width={page.w} height={page.h} rx={RADIUS} fill={colors.fill} />
        <path d={headingBand(page.w, page.headingH)} fill={colors.heading} />
        <rect
          width={page.w}
          height={page.h}
          rx={RADIUS}
          fill="none"
          stroke={colors.stroke}
          strokeWidth={1.25}
        />
      </g>
      {page.heading && <Line line={page.heading} name="page-name" fill={COLORS.ink} />}
      {(read || focused) && (
        <g {...mark}>
          <g transform={`translate(${page.x} ${page.y})`}>
            {read && <path d={headingBand(page.w, page.headingH)} fill={colors.read} />}
            <rect
              data-outline
              width={page.w}
              height={page.h}
              rx={RADIUS}
              fill="none"
              stroke={outline}
              strokeWidth={3}
              strokeDasharray={focused && !read && beat.leadsTo === page.id ? '6 3' : undefined}
            />
          </g>
          {read && page.heading && (
            <Line line={page.heading} name="page-name-read" fill={COLORS.onRead} weight={700} />
          )}
        </g>
      )}
      {page.numbers.map((number) => {
        const found =
          page.kind === 'table' && read && matchesOnReadPages(beat).includes(number.key);
        const framed = found || isFocused(beat, number.id);
        return (
          <g key={number.id} data-number={number.id} data-framed={framed}>
            {framed && (
              <rect
                {...mark}
                x={number.frame.x}
                y={number.frame.y}
                width={number.frame.w}
                height={number.frame.h}
                rx={3}
                fill={COLORS.framed}
                stroke={COLORS.focus}
                strokeWidth={1.5}
              />
            )}
            <text
              x={number.x}
              y={number.y}
              fontSize={FONT}
              fontWeight={framed ? 700 : undefined}
              fontFamily={MONO}
              textAnchor={number.anchor}
              fill={framed ? COLORS.onFocus : COLORS.ink}
            >
              {number.text}
            </text>
          </g>
        );
      })}
    </g>
  );
};

const LinkArrow: React.FC<{ arrow: Arrow }> = ({ arrow: { link, points } }) => {
  const color = link.followed ? COLORS.focus : COLORS.arrow;
  const width = link.followed ? 3 : 1;
  const end = points[points.length - 1];
  const before = points[points.length - 2];
  const length = Math.hypot(end.x - before.x, end.y - before.y);
  const [dx, dy] = [(end.x - before.x) / length, (end.y - before.y) / length];
  const [long, wide] = link.followed ? [9, 5.5] : [6, 3];
  const base = { x: end.x - dx * long, y: end.y - dy * long };
  const line = [...points.slice(0, -1), base]
    .map(({ x, y }, i) => `${i ? 'L' : 'M'} ${x} ${y}`)
    .join(' ');
  return (
    <g data-link={link.id} data-followed={link.followed} data-arrived={link.arrived}>
      <path
        d={line}
        fill="none"
        stroke={color}
        strokeWidth={width}
        strokeDasharray={link.followed && !link.arrived ? '6 4' : undefined}
      />
      <path
        d={`M ${end.x} ${end.y} L ${base.x - dy * wide} ${base.y + dx * wide} L ${base.x + dy * wide} ${base.y - dx * wide} Z`}
        fill={color}
      />
    </g>
  );
};

/** Every page of the table and its index, the pages that a query has read, and their number. */
const HowManyPagesDoesItRead2D: React.FC<HowManyPagesDoesItRead2DProps> = ({
  beat,
  orientation = 'landscape',
}) => {
  const reducedMotion = useReducedMotion();
  const at = drawBeat(beat, orientation);
  // The pages that this beat adds are marked one after the other
  const before = STORY_BEATS[STORY_BEATS.findIndex((b) => b.id === beat.id) - 1]?.read ?? [];
  const fresh = before.every((id, i) => beat.read[i] === id)
    ? beat.read.slice(before.length)
    : beat.read;
  // A new query starts with no marks: the key gives each page a new mark, so none stays from the last
  const queryKey = beat.query ? `${beat.query.kind}-${beat.query.from}-${beat.query.to}` : 'none';
  const links = [...at.arrows].sort((a, b) => Number(a.link.followed) - Number(b.link.followed));

  return (
    <svg
      viewBox={`0 0 ${at.view.width} ${at.view.height}`}
      className="h-full w-full"
      role="img"
      aria-label={describeBeat(beat)}
    >
      <style>{`
        .hmp-mark { animation: hmp-fade 250ms ease-out both; }
        @keyframes hmp-fade { from { opacity: 0; } to { opacity: 1; } }
        @media (prefers-reduced-motion: reduce) { .hmp-mark { animation: none; } }
      `}</style>

      {at.noIndex && (
        <g data-viz-label data-text="no-index">
          <rect
            x={at.noIndex.x}
            y={at.noIndex.y}
            width={at.noIndex.w}
            height={at.noIndex.h}
            rx={RADIUS}
            fill="none"
            stroke={COLORS.empty}
            strokeWidth={1.25}
            strokeDasharray="5 4"
          />
          <Line line={at.noIndex.label} name="no-index-label" fill={COLORS.inkSoft} />
        </g>
      )}

      {links.map((arrow) => (
        <LinkArrow key={arrow.link.id} arrow={arrow} />
      ))}

      {at.pages.map((page) => (
        <Page
          key={`${queryKey}.${page.id}`}
          page={page}
          beat={beat}
          delay={reducedMotion ? undefined : Math.max(0, fresh.indexOf(page.id)) * STEP_MS}
        />
      ))}

      {at.names.map((line) => (
        <Line key={line.text} line={line} name="part" fill={COLORS.inkSoft} weight={700} />
      ))}
      {at.counter.map((line, i) => (
        <Line
          key={i}
          line={line}
          name="counter"
          fill={i === 0 ? COLORS.onFocus : COLORS.inkSoft}
          weight={i === 0 ? 700 : undefined}
        />
      ))}

      {at.growth.map(({ heading, bars }) => (
        <g key={heading.text} data-growth={heading.text}>
          <Line line={heading} name="growth-rows" fill={COLORS.ink} weight={700} />
          {bars.map((bar, i) => (
            <g key={bar.id} data-bar={bar.id}>
              <Line line={bar.label} name="growth-count" fill={COLORS.ink} />
              <rect
                x={bar.x}
                y={bar.y}
                width={bar.w}
                height={bar.h}
                rx={2}
                fill={i === 0 ? COLORS.table.read : COLORS.index.read}
              />
            </g>
          ))}
        </g>
      ))}
    </svg>
  );
};

export default HowManyPagesDoesItRead2D;
