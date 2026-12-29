import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import RequestLifecycle from './RequestLifecycle';

describe('the Request Lifecycle page', () => {
  it('has the story below the six steps and above the takeaways', () => {
    render(<RequestLifecycle />);
    const order = [
      screen.getByRole('heading', { name: 'The “Buy Now” Journey' }),
      screen.getByLabelText(/^Does every request reach the database story\./),
      screen.getByRole('heading', { name: 'Key Takeaways' }),
    ];
    order.slice(1).forEach((element, i) => {
      const follows = order[i].compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING;
      expect(follows, `${i}`).toBeTruthy();
    });
    expect(screen.queryByText('Latency Budget')).not.toBeInTheDocument();
  });

  it('still steps through the six steps, without durations', () => {
    render(<RequestLifecycle />);
    for (const [step, title] of [
      ['1', 'DNS Resolution'],
      ['4', 'Application Logic + Cache'],
      ['6', 'Response to Client'],
    ]) {
      fireEvent.click(screen.getByRole('button', { name: step }));
      expect(screen.getByRole('heading', { name: `Step ${step}: ${title}` })).toBeInTheDocument();
      expect(screen.queryByText(/Latency:/)).not.toBeInTheDocument();
    }
  });
});
