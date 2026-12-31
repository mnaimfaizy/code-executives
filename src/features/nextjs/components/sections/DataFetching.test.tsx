import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import DataFetching from './DataFetching';

describe('Next.js Data Fetching', () => {
  it('shows every code example of several lines in an element that keeps the lines', () => {
    const { container } = render(<DataFetching />);

    const examples = [...container.querySelectorAll('.font-mono')].filter(
      (element) => element.children.length === 0 && element.textContent!.trim().includes('\n')
    );
    expect(examples.length).toBeGreaterThanOrEqual(7);
    for (const example of examples) {
      expect(example.closest('pre')).not.toBeNull();
    }
  });
});
