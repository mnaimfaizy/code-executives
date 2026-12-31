import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import Middleware from './Middleware';

describe('Next.js Middleware & Route Handlers', () => {
  it('has a heading for every button under Quick Navigation', () => {
    Element.prototype.scrollIntoView = vi.fn();
    render(<Middleware />);

    const box = screen.getByRole('heading', { name: /Quick Navigation/ }).parentElement;
    const buttons = within(box as HTMLElement).getAllByRole('button');
    expect(buttons).toHaveLength(6);
    for (const button of buttons) {
      fireEvent.click(button);
      expect(document.activeElement?.tagName).toBe('H3');
      button.focus();
    }
  });
});
