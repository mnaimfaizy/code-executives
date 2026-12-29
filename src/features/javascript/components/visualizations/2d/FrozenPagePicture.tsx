import React from 'react';
import { useReducedMotion } from '../../../../../shared/hooks';
import { MONO, type Box } from '../../../../../shared/components/viz/stackheap/stackGeometry';
import { vizPalette } from '../../../../../shared/viz/palette';
import type { CastId, PagePicture } from '../../../utils/frozenPageScenario';
import { RESULT_ROWS, pageGeometry, type Orientation } from './frozenPageGeometry';

const P = vizPalette.light;

/** The name tag has the colours of its owner's tag in the cast strip. */
const OWNER: Record<CastId, { name: string; fill: string }> = {
  you: { name: 'Your browser', fill: '#4f46e5' },
  alex: { name: "Alex's browser", fill: '#be185d' },
};

const QUERY = 'wirless hedphones cancelling';

const resultWords = (results: PagePicture['results']) =>
  results === 0 ? 'no results' : `${results} results`;

/** What the drawing shows, in words. */
const pageLabel = (page: PagePicture) =>
  `The page in ${page.owner === 'you' ? 'your browser' : "Alex's browser"}: ` +
  `${page.products.toLocaleString('en-US')} products, the text ${page.message}, ` +
  `${resultWords(page.results)}` +
  (page.unpainted ? `. Set by the code, not drawn yet: ${page.unpainted}` : '');

const CSS = `
        .fp-enter { animation: fp-fade 300ms ease-out both; }
        .fp-shape { transition: stroke 400ms; }
        @keyframes fp-fade { from { opacity: 0; } to { opacity: 1; } }
        @media (prefers-reduced-motion: reduce) {
          .fp-enter { animation: none; }
          .fp-shape { transition: none; }
        }
      `;

/** A flat outline: a picture of a button, which must not look like one to press. */
const DrawnButton: React.FC<{ at: Box; text: string }> = ({ at, text }) => (
  <>
    <rect x={at.x} y={at.y} width={at.w} height={at.h} rx={3} fill="none" stroke={P.region.label} />
    <text
      x={at.x + at.w / 2}
      y={at.y + at.h / 2 + 4}
      fontSize={12}
      textAnchor="middle"
      fill={P.text.secondary}
    >
      {text}
    </text>
  </>
);

/** The outline of a part of the page that the beat is about. */
const Spotlight: React.FC<{ at: Box; on: boolean }> = ({ at, on }) => (
  <rect
    className="fp-shape"
    x={at.x}
    y={at.y}
    width={at.w}
    height={at.h}
    rx={5}
    fill="none"
    stroke={on ? P.focus : 'transparent'}
    strokeWidth={2.5}
  />
);

interface FrozenPagePictureProps {
  page: PagePicture;
  /** The beat's focus keys; the picture reads the ones that start with `page.`. */
  focus: readonly string[];
  /** The page is one of the regions the beat is about: a heavier outline. */
  emphasised: boolean;
  orientation: Orientation;
}

/**
 * One browser tab as its owner sees it: only what the browser has drawn. A text that the code has
 * set and the browser has not drawn is written under the status text, marked as such. The field
 * and the buttons are part of the picture, not controls.
 */
const FrozenPagePicture: React.FC<FrozenPagePictureProps> = ({
  page,
  focus,
  emphasised,
  orientation,
}) => {
  const reducedMotion = useReducedMotion();
  const at = pageGeometry(orientation);
  const owner = OWNER[page.owner];
  const messageFocused = focus.includes('page.message');
  const unpaintedFocused = focus.includes('page.unpainted');
  return (
    <svg
      viewBox={`0 0 ${at.width} ${at.height}`}
      className="block w-full"
      role="img"
      aria-label={pageLabel(page)}
      data-viz-page={page.owner}
    >
      <style>{CSS}</style>
      {/* Another owner is another tab: it fades in, because nothing moves between two browsers. */}
      <g key={page.owner} className={reducedMotion ? undefined : 'fp-enter'}>
        <rect
          x={at.panel.x}
          y={at.panel.y}
          width={at.panel.w}
          height={at.panel.h}
          rx={10}
          fill="#ffffff"
          stroke={emphasised ? P.region.label : P.region.stroke}
          strokeWidth={emphasised ? 2.5 : 1.5}
          data-viz-emphasis={emphasised || undefined}
        />

        <rect
          x={at.tag.x}
          y={at.tag.y}
          width={at.tag.w}
          height={at.tag.h}
          rx={at.tag.h / 2}
          fill={owner.fill}
        />
        <text
          x={at.tag.x + at.tag.w / 2}
          y={at.tag.y + at.tag.h / 2 + 4}
          fontSize={12}
          fontWeight={700}
          textAnchor="middle"
          fill="#ffffff"
          data-viz-owner
        >
          {owner.name}
        </text>
        <text
          x={at.products.x}
          y={at.products.y}
          fontSize={12}
          textAnchor="end"
          fill={P.text.secondary}
        >
          {`${page.products.toLocaleString('en-US')} products loaded`}
        </text>

        <rect
          x={at.field.x}
          y={at.field.y}
          width={at.field.w}
          height={at.field.h}
          rx={3}
          fill="none"
          stroke={P.region.label}
        />
        <text
          x={at.field.x + 8}
          y={at.field.y + at.field.h / 2 + 4}
          fontSize={12}
          fontFamily={MONO}
          fill={P.text.primary}
        >
          {QUERY}
        </text>
        <DrawnButton at={at.search} text="Search" />
        <DrawnButton at={at.cancel} text="Cancel" />

        <Spotlight
          at={{
            x: at.message.x - 6,
            y: at.message.y - 14,
            w: page.message.length * 7.6 + 18,
            h: 19,
          }}
          on={messageFocused}
        />
        <text
          x={at.message.x}
          y={at.message.y}
          fontSize={13}
          fontWeight={700}
          fill={P.text.primary}
          data-viz-message
        >
          {page.message}
        </text>

        {page.unpainted && (
          <g data-viz-unpainted className={reducedMotion ? undefined : 'fp-enter'}>
            <rect
              className="fp-shape"
              x={at.unpainted.x}
              y={at.unpainted.y}
              width={at.unpainted.w}
              height={at.unpainted.h}
              rx={4}
              fill={P.region.fill}
              stroke={unpaintedFocused ? P.focus : P.region.label}
              strokeWidth={unpaintedFocused ? 2.5 : 1.25}
              strokeDasharray="5 3"
            />
            <text
              x={at.unpainted.x + 8}
              y={at.unpainted.y + 14}
              fontSize={12}
              fill={P.text.secondary}
            >
              {'set by the code, not drawn yet: '}
              <tspan fontWeight={700}>{page.unpainted}</tspan>
            </text>
          </g>
        )}

        <Spotlight at={at.results} on={focus.includes('page.results')} />
        <text
          x={at.count.x}
          y={at.count.y}
          fontSize={12}
          fontWeight={page.results ? 700 : 400}
          fill={page.results ? P.text.primary : P.text.muted}
          data-viz-results={page.results}
        >
          {resultWords(page.results)}
        </text>
        {page.results === RESULT_ROWS &&
          at.bars.map((bar, i) => (
            <rect
              key={i}
              x={bar.x}
              y={bar.y}
              width={bar.w}
              height={bar.h}
              rx={2}
              fill={P.region.label}
              data-viz-result
            />
          ))}
      </g>
    </svg>
  );
};

export default FrozenPagePicture;
