/** Geometry checks for tests of an SVG drawing: does anything overlap, leave or cross? */

export interface Point {
  x: number;
  y: number;
}
export interface Box extends Point {
  w: number;
  h: number;
}

/** Two boxes that share no area. Touching is fine. */
export const apart = (a: Box, b: Box): boolean =>
  a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;

const cross = (o: Point, a: Point, b: Point) =>
  (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

/** Two segments that cross, not only touch. */
export const crossing = (a: Point, b: Point, c: Point, d: Point): boolean =>
  cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0;

export const runsThrough = (from: Point, to: Point, { x, y, w, h }: Box): boolean => {
  const inside = (p: Point) => p.x > x && p.x < x + w && p.y > y && p.y < y + h;
  const [nw, ne, se, sw] = [
    { x, y },
    { x: x + w, y },
    { x: x + w, y: y + h },
    { x, y: y + h },
  ];
  return inside(from) || inside(to) || crossing(from, to, nw, se) || crossing(from, to, ne, sw);
};

/** WCAG 2.x contrast ratio between two 6-digit hex colours. */
export const contrast = (a: string, b: string): number => {
  const luminance = (hex: string) =>
    [0.2126, 0.7152, 0.0722].reduce((sum, weight, i) => {
      const c = parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16) / 255;
      return sum + weight * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    }, 0);
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
