import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Visualization from './Visualization';

describe('the Backend Visualization page', () => {
  it('has three tabs and opens with the circuit breaker', async () => {
    render(<Visualization />, { wrapper: MemoryRouter });
    const tabs = ['Circuit Breaker', 'Architecture Patterns', 'API Evolution'];
    for (const name of tabs) expect(screen.getByRole('button', { name })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Request Lifecycle' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Circuit Breaker' }).className).toContain(
      'bg-slate-700'
    );
    expect(await screen.findByRole('heading', { name: /circuit breaker/i })).toBeInTheDocument();
  });
});
