import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Visualization from '../../sections/Visualization';

/** Each demo's name in the gallery, and what only its own drawing shows. */
const demos = [
  {
    demo: 'Event Listener Leak',
    title: 'Event Listener Memory Leak',
    drawn: 'Click Handler 1',
    text: /^Event listeners on something that lives longer/,
  },
  {
    demo: 'Global Variable',
    title: 'Global Variable Accumulation',
    drawn: 'largeDataArray',
    text: /^Variables are accidentally created/,
  },
  {
    demo: 'Detached DOM Node',
    title: 'Detached DOM Nodes',
    drawn: 'Detached Div 1',
    text: /^DOM elements are removed/,
  },
  {
    demo: 'Timer Leak',
    title: 'Timer and Interval Leaks',
    drawn: 'setInterval #1',
    text: /^Timers are created/,
  },
];

const settle = () => act(() => void vi.advanceTimersByTime(1500));

describe('MemoryLeaks2D in the Visualization gallery', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('draws each demo under its own title, and has no circular reference demo', () => {
    const { container } = render(<Visualization />, { wrapper: MemoryRouter });
    fireEvent.click(screen.getByRole('button', { name: 'Memory Leaks' }));
    settle();

    for (const [i, { demo, title, drawn, text }] of demos.entries()) {
      expect(screen.getByText(`Step ${i + 1} / ${demos.length}`)).toBeInTheDocument();
      expect(screen.getByText(demo)).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: title })).toBeInTheDocument();
      expect(screen.getByText(text)).toBeInTheDocument();
      for (const other of demos) {
        expect(screen.queryAllByText(other.drawn), `${demo}: ${other.drawn}`).toHaveLength(
          other.drawn === drawn ? 1 : 0
        );
      }
      expect(container).not.toHaveTextContent(/circular/i);
      if (i < demos.length - 1) {
        fireEvent.click(screen.getByRole('button', { name: 'Next' }));
        settle();
      }
    }
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
  });
});
