import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import BinarySearchTrees from './BinarySearchTrees';

describe('the Binary Search Trees section', () => {
  it('shows the story below the introduction, outside the narrow column', () => {
    const { container } = render(<BinarySearchTrees />, { wrapper: MemoryRouter });
    const story = screen.getByLabelText(/^Which links change story\./);
    const column = container.querySelector('.lg\\:col-span-2')!;
    expect(column.contains(story)).toBe(false);
    const hero = screen.getByRole('heading', { level: 1 });
    const follows = Node.DOCUMENT_POSITION_FOLLOWING;
    expect(hero.compareDocumentPosition(story) & follows).toBeTruthy();
    expect(story.compareDocumentPosition(column) & follows).toBeTruthy();
  });

  it('keeps the cards around it, and no longer has the old tool', () => {
    render(<BinarySearchTrees />, { wrapper: MemoryRouter });
    for (const name of [
      'BST Ordering Property',
      'Core Operations',
      'Performance Considerations',
      'Real-World Applications',
      'Related Tree Structures',
      'Performance Summary',
    ])
      expect(screen.getByRole('heading', { name })).toBeInTheDocument();
    expect(screen.queryByText('Interactive BST Visualization')).not.toBeInTheDocument();
  });
});
