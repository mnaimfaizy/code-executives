import { describe, expect, it } from 'vitest';
import { STORY_BEATS, STORY_CODE, getLinks, looseNodes } from '../../../utils/tokensToTreeStory';
import { labelPx } from '../../../../../shared/components/viz/storyLayout';
import {
  COLORS,
  FONT,
  TOKEN_WORD_Y,
  linkPath,
  tokensToTreeDrawing,
  type Box,
  type Orientation,
} from './tokensToTreeGeometry';

const last = STORY_BEATS[STORY_BEATS.length - 1];
const ORIENTATIONS: Orientation[] = ['landscape', 'portrait'];
/** Monospace runs 0.6em a character; the sans of a node's type is narrower than this. */
const MONO_W = 0.6 * FONT;
const SANS_W = 0.56 * FONT;

const inside = (inner: Box, outer: Box) =>
  inner.x >= outer.x &&
  inner.y >= outer.y &&
  inner.x + inner.w <= outer.x + outer.w &&
  inner.y + inner.h <= outer.y + outer.h;
const apart = (a: Box, b: Box) =>
  a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;

describe.each(ORIENTATIONS)('the %s drawing', (orientation) => {
  const at = tokensToTreeDrawing(orientation);
  const rowOf = (line: number) => last.tokens.filter((t) => t.line === line).length;
  const everLoose = new Set(STORY_BEATS.flatMap(looseNodes));
  // With the word each can carry: `waiting` under a token, `loose` above a node that is ever loose.
  const tokens = last.tokens.map((t) => {
    const box = at.token(t, rowOf(t.line));
    return { line: t.line, text: t.text, box: { ...box, h: TOKEN_WORD_Y + 4 } };
  });
  const nodes = last.nodes.map((n) => {
    const box = at.node(n);
    const word = everLoose.has(n.id) ? 20 : 0;
    return { line: n.line, text: n.type, box: { ...box, y: box.y - word, h: box.h + word } };
  });

  it('keeps both panels in the view, and everything in its own panel', () => {
    const view = { x: 0, y: 0, w: at.view.width, h: at.view.height };
    expect(inside(at.panel(1), view)).toBe(true);
    expect(inside(at.panel(2), view)).toBe(true);
    expect(apart(at.panel(1), at.panel(2))).toBe(true);
    for (const { line, box, text } of [...tokens, ...nodes])
      expect(inside(box, at.panel(line)), text).toBe(true);
  });

  it('lets no two entities touch, with the words they can carry', () => {
    const all = [...tokens, ...nodes];
    all.forEach((a, i) =>
      all.slice(i + 1).forEach((b) => expect(apart(a.box, b.box), `${a.text} ${b.text}`).toBe(true))
    );
  });

  it('has room for every label', () => {
    for (const { text, box } of tokens) expect(text.length * MONO_W).toBeLessThan(box.w - 4);
    for (const { text, box } of nodes) expect(text.length * SANS_W).toBeLessThan(box.w - 6);
    STORY_CODE.split('\n').forEach((code, i) => {
      const line = i === 0 ? 1 : 2;
      const x = at.heading(line).x + 'Line 1'.length * MONO_W + 8;
      expect(x + code.length * MONO_W).toBeLessThan(at.panel(line).x + at.panel(line).w);
    });
  });

  it('draws every link downwards and straight past every other node', () => {
    const boxes = new Map(last.nodes.map((n) => [n.id, at.node(n)]));
    for (const { parent, child } of getLinks(last)) {
      const [x1, y1, x2, y2] = linkPath(boxes.get(parent)!, boxes.get(child)!)
        .match(/-?[\d.]+/g)!
        .map(Number);
      expect(y2).toBeGreaterThan(y1);
      const link = { x: Math.min(x1, x2), y: y1, w: Math.abs(x1 - x2), h: y2 - y1 };
      for (const box of boxes.values()) expect(apart(link, box)).toBe(true);
    }
  });
});

describe('sizes on the page', () => {
  it('fits both trees on one phone screen, with labels of 10px or more', () => {
    const { view } = tokensToTreeDrawing('portrait');
    expect(view.width).toBe(444);
    expect(view.height).toBeLessThanOrEqual(660);
    expect(labelPx(390, { view, inset: 2 }, FONT)).toBeGreaterThanOrEqual(10);
  });

  it('is at most 800 wide on a desktop, with labels of 10px or more', () => {
    const { view } = tokensToTreeDrawing('landscape');
    expect(view.width).toBeLessThanOrEqual(800);
    for (const page of [1024, 1280, 1440, 1536, 1920])
      expect(labelPx(page, { view, inset: 2 }, FONT), `${page}`).toBeGreaterThanOrEqual(10);
  });
});

describe('colours', () => {
  /** WCAG 2.x contrast ratio between two 6-digit hex colours. */
  const contrast = (a: string, b: string) => {
    const luminance = (hex: string) =>
      [0.2126, 0.7152, 0.0722].reduce((sum, weight, i) => {
        const c = parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16) / 255;
        return sum + weight * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
      }, 0);
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };

  it('keeps all text at 4.5:1, the faded panel’s included', () => {
    const { panel, token, node, faded, word, ink, inkSoft } = COLORS;
    const fills = [panel, ...Object.values(token), ...Object.values(node)].map((c) => c.fill);
    for (const fill of fills)
      for (const text of [ink, inkSoft]) expect(contrast(text, fill)).toBeGreaterThanOrEqual(4.5);
    for (const text of Object.values(word))
      expect(contrast(text, panel.fill)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(faded.ink, faded.fill)).toBeGreaterThanOrEqual(4.5);
  });

  it('keeps outlines and links at 3:1 outside the faded panel', () => {
    const { panel, token, node, link, focus } = COLORS;
    const strokes = [...Object.values(token), ...Object.values(node)].map((c) => c.stroke);
    for (const stroke of [...strokes, link, focus])
      expect(contrast(stroke, panel.fill)).toBeGreaterThanOrEqual(3);
  });
});
