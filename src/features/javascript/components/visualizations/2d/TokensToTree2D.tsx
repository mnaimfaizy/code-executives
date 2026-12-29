import React from 'react';
import { useReducedMotion } from '../../../../../shared/hooks/useReducedMotion';
import {
  STORY_CODE,
  getLinks,
  isFaded,
  isFocused,
  looseNodes,
  plainText,
  type StoryBeat,
  type StoryLine,
  type TokenState,
} from '../../../utils/tokensToTreeStory';
import {
  COLORS,
  FONT,
  TOKEN_WORD_Y,
  linkPath,
  tokensToTreeDrawing,
  type Orientation,
} from './tokensToTreeGeometry';

interface TokensToTree2DProps {
  beat: StoryBeat;
  /** `portrait` stacks the two panels for a phone; the section decides, the view never looks. */
  orientation?: Orientation;
}

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const LINES: StoryLine[] = [1, 2];
const CODE_LINES = STORY_CODE.split('\n');

/** The word under a token, so its state never rests on colour alone. */
const TOKEN_WORD: Partial<Record<TokenState, 'next' | 'waiting'>> = {
  next: 'next',
  waiting: 'waiting',
};
/** Unfinished things have a dashed outline: a waiting token and a loose node. */
const DASH = '5 3';

/** One panel per source line: its code, its row of tokens, and the nodes made from them. */
const TokensToTree2D: React.FC<TokensToTree2DProps> = ({ beat, orientation = 'landscape' }) => {
  const reducedMotion = useReducedMotion();
  const at = tokensToTreeDrawing(orientation);
  const loose = looseNodes(beat);
  const links = getLinks(beat);
  const enter = reducedMotion ? undefined : 'tt-enter';
  const shape = reducedMotion ? undefined : 'tt-shape';

  return (
    <svg
      viewBox={`0 0 ${at.view.width} ${at.view.height}`}
      className="h-full w-full"
      role="img"
      aria-label={`Tokens and trees: ${plainText(beat.title)}`}
    >
      <style>{`
        .tt-enter { animation: tt-fade 450ms ease-out both; }
        .tt-shape { transition: fill 400ms, stroke 400ms; }
        @keyframes tt-fade { from { opacity: 0; } to { opacity: 1; } }
        @media (prefers-reduced-motion: reduce) {
          .tt-enter { animation: none; }
          .tt-shape { transition: none; }
        }
      `}</style>

      {LINES.map((line) => {
        const faded = isFaded(beat, line);
        const panel = at.panel(line);
        const heading = at.heading(line);
        const panelFocused = isFocused(beat, `line-${line}`);
        const tokens = beat.tokens.filter((token) => token.line === line);
        const nodes = beat.nodes.filter((node) => node.line === line);
        const boxes = new Map(nodes.map((node) => [node.id, at.node(node)]));
        const ink = faded ? COLORS.faded.ink : COLORS.ink;
        const inkSoft = faded ? COLORS.faded.ink : COLORS.inkSoft;

        return (
          <g key={line} data-panel={line} data-faded={faded}>
            <rect
              className={shape}
              x={panel.x}
              y={panel.y}
              width={panel.w}
              height={panel.h}
              rx={14}
              fill={faded ? COLORS.faded.fill : COLORS.panel.fill}
              stroke={
                faded ? COLORS.faded.stroke : panelFocused ? COLORS.focus : COLORS.panel.stroke
              }
              strokeWidth={panelFocused ? 3 : 1}
            />
            <text
              data-viz-label
              data-heading={line}
              className={shape}
              x={heading.x}
              y={heading.y}
              fontSize={FONT}
              fill={ink}
            >
              <tspan fontWeight={700} fill={inkSoft}>{`Line ${line}`}</tspan>
              <tspan dx={8} fontFamily={MONO}>
                {CODE_LINES[line - 1]}
              </tspan>
            </text>

            {tokens.map((token) => {
              const box = at.token(token, tokens.length);
              const paint = faded ? COLORS.faded : COLORS.token[token.state];
              const focused = isFocused(beat, token.id);
              const word = TOKEN_WORD[token.state];
              const x = box.x + box.w / 2;
              return (
                <g
                  key={token.id}
                  data-viz-label
                  data-token={token.id}
                  data-state={token.state}
                  data-focused={focused}
                  className={enter}
                >
                  <rect
                    className={shape}
                    x={box.x}
                    y={box.y}
                    width={box.w}
                    height={box.h}
                    rx={5}
                    fill={paint.fill}
                    stroke={focused ? COLORS.focus : paint.stroke}
                    strokeWidth={focused ? 3 : token.state === 'next' ? 2.5 : 1.5}
                    strokeDasharray={token.state === 'waiting' ? DASH : undefined}
                  />
                  <text
                    className={shape}
                    x={x}
                    y={box.y + 18}
                    fontSize={FONT}
                    fontWeight={700}
                    fontFamily={MONO}
                    textAnchor="middle"
                    fill={token.state === 'unread' ? inkSoft : ink}
                  >
                    {token.text}
                  </text>
                  {word && (
                    <text
                      x={x}
                      y={box.y + TOKEN_WORD_Y}
                      fontSize={FONT}
                      fontWeight={600}
                      textAnchor="middle"
                      fill={COLORS.word[word]}
                    >
                      {word}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Links, drawn under the nodes they join */}
            {links.map((link) => {
              const parent = boxes.get(link.parent);
              const child = boxes.get(link.child);
              if (!parent || !child) return null;
              const focused = isFocused(beat, link.id);
              return (
                <path
                  key={link.id}
                  data-link={link.id}
                  data-focused={focused}
                  className={[enter, shape].filter(Boolean).join(' ') || undefined}
                  d={linkPath(parent, child)}
                  fill="none"
                  stroke={faded ? COLORS.faded.link : focused ? COLORS.focus : COLORS.link}
                  strokeWidth={focused ? 3 : 2}
                />
              );
            })}

            {nodes.map((node) => {
              const box = boxes.get(node.id)!;
              const paint = faded ? COLORS.faded : COLORS.node[node.type];
              const focused = isFocused(beat, node.id);
              const isLoose = loose.includes(node.id);
              const x = box.x + box.w / 2;
              return (
                <g
                  key={node.id}
                  data-viz-label
                  data-node={node.id}
                  data-loose={isLoose}
                  data-focused={focused}
                  className={enter}
                >
                  {isLoose && (
                    <text
                      x={x}
                      y={box.y - 7}
                      fontSize={FONT}
                      fontWeight={600}
                      textAnchor="middle"
                      fill={COLORS.word.loose}
                    >
                      loose
                    </text>
                  )}
                  <rect
                    className={shape}
                    x={box.x}
                    y={box.y}
                    width={box.w}
                    height={box.h}
                    rx={8}
                    fill={paint.fill}
                    stroke={focused ? COLORS.focus : paint.stroke}
                    strokeWidth={focused ? 3 : 1.5}
                    strokeDasharray={isLoose ? DASH : undefined}
                  />
                  <text
                    className={shape}
                    x={x}
                    y={box.y + 18}
                    fontSize={FONT}
                    textAnchor="middle"
                    fill={inkSoft}
                  >
                    {node.type}
                  </text>
                  <text
                    className={shape}
                    x={x}
                    y={box.y + 36}
                    fontSize={14}
                    fontWeight={700}
                    fontFamily={MONO}
                    textAnchor="middle"
                    fill={ink}
                  >
                    {node.text}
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

export default TokensToTree2D;
