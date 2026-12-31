import { describe, expect, it } from 'vitest';
import {
  createCTAClass,
  createNavCardClass,
  createStatsCardClass,
  getSchemeClasses,
  theme,
} from './theme';

describe('colour schemes', () => {
  it('uses a Tailwind colour as it is', () => {
    expect(createCTAClass('teal')).toContain('from-teal-600');
    expect(createNavCardClass('teal')).toContain('border-teal-200');
    expect(createStatsCardClass('teal')).toContain('border-teal-100');
  });

  it.each(Object.entries(theme.colors))("uses the primary colour for the module '%s'", (id, c) => {
    expect(getSchemeClasses(id)).toBe(getSchemeClasses(c.primary));
    expect(createCTAClass(id)).toContain(`from-${c.primary}-600`);
  });

  it('gives a name that is no colour a real one, so that white text stays readable', () => {
    expect(createCTAClass('primary')).toContain('from-blue-600');
  });
});
