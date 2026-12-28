import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import HashTables from './HashTables';

describe('the Hash Tables section', () => {
  it('shows the story below the introduction, outside the narrow column', () => {
    const { container } = render(<HashTables />, { wrapper: MemoryRouter });
    const story = screen.getByLabelText(/^Which bucket is it in now story\./);
    const column = container.querySelector('.lg\\:col-span-2')!;
    expect(column.contains(story)).toBe(false);
    const hero = screen.getByRole('heading', { level: 1 });
    const follows = Node.DOCUMENT_POSITION_FOLLOWING;
    expect(hero.compareDocumentPosition(story) & follows).toBeTruthy();
    expect(story.compareDocumentPosition(column) & follows).toBeTruthy();
    expect(screen.getByText(/open addressing, or probing/)).toBeInTheDocument();
  });

  it('keeps the cards and the practice around it, and no longer has the old tools', () => {
    render(<HashTables />, { wrapper: MemoryRouter });
    for (const name of [
      'Hash Functions',
      'Performance Factors',
      'Popular Hash Functions',
      'Real-World Applications',
      'Language Implementations',
      'When to Use Hash Tables',
    ])
      expect(screen.getByRole('heading', { name })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /practice/i })).toBeInTheDocument();
    for (const gone of ['Configuration', 'Interactive Hash Table Demo', 'Collision Resolution'])
      expect(screen.queryByText(gone)).not.toBeInTheDocument();
  });
});
