import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import RenderingStrategies from './RenderingStrategies';

describe('Next.js Rendering Strategies', () => {
  it.each([
    ['CSR vs SSR', 'Client-Side Rendering (CSR)'],
    ['Static Generation', 'Static Site Generation (SSG)'],
    ['Incremental Regeneration', 'Incremental Static Regeneration (ISR)'],
  ])('shows the strategy that the side card "%s" names', (card, heading) => {
    Element.prototype.scrollIntoView = vi.fn();
    render(<RenderingStrategies />);
    expect(screen.queryByRole('heading', { name: heading })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${card}`) }));

    expect(document.activeElement).toBe(screen.getByRole('heading', { name: heading }));
  });
});
