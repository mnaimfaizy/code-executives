import { describe, expect, it } from 'vitest';
import { createSpaceTheme } from './useMonaco';

describe('createSpaceTheme', () => {
  it.each(Object.entries(createSpaceTheme().colors))(
    'gives %s as hex, because Monaco draws anything else as red',
    (_, colour) => {
      expect(colour).toMatch(/^#([0-9a-f]{6}|[0-9a-f]{8})$/i);
    }
  );
});
