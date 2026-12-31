import { describe, expect, it } from 'vitest';
import { GLOBAL_MIN, gradAt, lossAt } from './lossLandscape';

describe('the loss landscape', () => {
  it('is nowhere lower than at the global minimum', () => {
    const lowest = lossAt(GLOBAL_MIN.x, GLOBAL_MIN.y);
    for (let x = 0; x <= 600; x += 2) {
      for (let y = 0; y <= 400; y += 2) {
        expect(lossAt(x, y)).toBeGreaterThanOrEqual(lowest);
      }
    }
  });

  it('is flat at the global minimum, so a ball that gets there stays', () => {
    const [dx, dy] = gradAt(GLOBAL_MIN.x, GLOBAL_MIN.y);
    expect(dx).toBeCloseTo(0);
    expect(dy).toBeCloseTo(0);
  });
});
