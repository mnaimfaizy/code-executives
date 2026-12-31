import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import PipelineViewer from './PipelineViewer';

const box = (name: string) => screen.getByText(name).parentElement;

describe('PipelineViewer', () => {
  it('counts every step in the total, so that it is never below the time of one step', () => {
    render(<PipelineViewer />);

    // 15 + 5 + 8 + 45
    expect(screen.getByText('Total Duration').previousElementSibling).toHaveTextContent('73ms');
    expect(screen.getByText('Handler Time').previousElementSibling).toHaveTextContent('45ms');
  });

  describe('playing', () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('plays on from the first view, without a reset, and ends with every step completed', () => {
      render(<PipelineViewer />);
      expect(box('Route Handler')).toHaveClass('bg-purple-100');

      fireEvent.click(screen.getByRole('button', { name: /Play/ }));
      act(() => {
        vi.advanceTimersByTime(1000);
      });
      expect(box('Route Handler')).toHaveClass('bg-green-100');
      expect(box('Response')).toHaveClass('bg-yellow-100');

      act(() => {
        vi.advanceTimersByTime(1000);
      });
      expect(box('Response')).toHaveClass('bg-green-100');
      expect(screen.getByRole('button', { name: /Play/ })).toBeInTheDocument();
    });

    it('starts again from the first step once the flow has ended', () => {
      render(<PipelineViewer />);
      fireEvent.click(screen.getByRole('button', { name: /Play/ }));
      act(() => {
        vi.advanceTimersByTime(1000);
      });
      act(() => {
        vi.advanceTimersByTime(1000);
      });

      fireEvent.click(screen.getByRole('button', { name: /Play/ }));
      expect(box('Response')).toHaveClass('bg-gray-100');
      act(() => {
        vi.advanceTimersByTime(1000);
      });
      expect(box('Request Start')).toHaveClass('bg-blue-100');
    });

    it('shows the status that the selected step has now, not the one it had when clicked', () => {
      render(<PipelineViewer />);
      fireEvent.click(screen.getByText('Response'));
      const status = screen.getByText('Status:').parentElement;
      expect(status).toHaveTextContent('Status: pending');

      fireEvent.click(screen.getByRole('button', { name: /Play/ }));
      act(() => {
        vi.advanceTimersByTime(1000);
      });
      expect(status).toHaveTextContent('Status: processing');
      act(() => {
        vi.advanceTimersByTime(1000);
      });
      expect(status).toHaveTextContent('Status: completed');
    });
  });
});
