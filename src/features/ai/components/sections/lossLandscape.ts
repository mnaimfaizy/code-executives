/** Where the landscape is deepest: the "Global Min" marker stands here. */
export const GLOBAL_MIN = { x: 300, y: 200 };

/**
 * Rastrigin-like loss landscape: a bowl with ripples, so there are many local minima. The cosines
 * are subtracted, which makes the middle of the bowl its deepest point.
 */
export const lossAt = (x: number, y: number): number => {
  const nx = (x - GLOBAL_MIN.x) / 60;
  const ny = (y - GLOBAL_MIN.y) / 60;
  return (
    0.5 * (nx * nx + ny * ny) -
    2 * Math.cos(2 * Math.PI * nx * 0.6) -
    2 * Math.cos(2 * Math.PI * ny * 0.6)
  );
};

export const gradAt = (x: number, y: number): [number, number] => {
  const eps = 0.5;
  const dx = (lossAt(x + eps, y) - lossAt(x - eps, y)) / (2 * eps);
  const dy = (lossAt(x, y + eps) - lossAt(x, y - eps)) / (2 * eps);
  return [dx, dy];
};
