import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import OOPFundamentals from './OOPFundamentals';

describe('TypeScript OOP Fundamentals', () => {
  it('keeps the lines of its code examples', () => {
    const { container } = render(
      <MemoryRouter>
        <OOPFundamentals />
      </MemoryRouter>
    );

    const examples = [...container.querySelectorAll('pre')].map((pre) => pre.textContent);
    expect(examples).toHaveLength(2);
    for (const example of examples) {
      expect(example).toContain('\n');
    }
  });
});
