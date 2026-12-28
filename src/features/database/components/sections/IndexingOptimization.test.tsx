import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import IndexingOptimization from './IndexingOptimization';

describe('the Indexing & Optimization section', () => {
  it('shows the story below the introduction, outside the narrow column', () => {
    const { container } = render(<IndexingOptimization />, { wrapper: MemoryRouter });
    const story = screen.getByLabelText(/^How many pages does it read story\./);
    const column = container.querySelector('.lg\\:col-span-2')!;
    expect(column.contains(story)).toBe(false);
    const follows = Node.DOCUMENT_POSITION_FOLLOWING;
    const hero = screen.getByRole('heading', { level: 1 });
    expect(hero.compareDocumentPosition(story) & follows).toBeTruthy();
    expect(story.compareDocumentPosition(column) & follows).toBeTruthy();
  });

  it('keeps the cards around it, and no longer has the old tool', () => {
    render(<IndexingOptimization />, { wrapper: MemoryRouter });
    for (const name of ['The Textbook Index Analogy', 'B-Tree vs Hash Index'])
      expect(screen.getByRole('heading', { name })).toBeInTheDocument();
    expect(screen.queryByText('Interactive B-Tree Index')).not.toBeInTheDocument();
  });
});
