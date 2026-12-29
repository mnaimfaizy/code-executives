import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Reconciliation from './Reconciliation';

describe('the Reconciliation section', () => {
  it('shows the story below the introduction, outside the narrow column', () => {
    const { container } = render(<Reconciliation />, { wrapper: MemoryRouter });
    const story = screen.getByLabelText(/^Which row is which story\./);
    const column = container.querySelector('.lg\\:col-span-2')!;
    expect(column.contains(story)).toBe(false);
    const hero = screen.getByRole('heading', { level: 1 });
    const follows = Node.DOCUMENT_POSITION_FOLLOWING;
    expect(hero.compareDocumentPosition(story) & follows).toBeTruthy();
    expect(story.compareDocumentPosition(column) & follows).toBeTruthy();
  });

  it('keeps the cards around it, and no longer has the old tool', () => {
    render(<Reconciliation />, { wrapper: MemoryRouter });
    for (const name of [
      'The Diffing Algorithm: Finding What Changed',
      'React Fiber: Concurrent Rendering Engine',
      'Performance Implications',
      'Reconciliation Process',
    ])
      expect(screen.getByRole('heading', { name })).toBeInTheDocument();
    expect(screen.queryByText('Fiber Reconciliation in Action')).not.toBeInTheDocument();
  });
});
