import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import TransactionsACID from './TransactionsACID';
import Visualization from './Visualization';

const ADDRESS = '/database?section=Visualization&scenario=two-sales-one-stock';
const open = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Visualization />
    </MemoryRouter>
  );
const scenario = () => screen.queryByLabelText(/^Two Sales, One Stock scenario\./);

describe('the Database Visualization page', () => {
  it('opens the scenario by its address, above the tabs', () => {
    open(ADDRESS);
    expect(scenario()).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'ACID Transactions' })).toBeInTheDocument();
  });

  it('shows the gallery first, also for an unknown id', () => {
    open('/database?section=Visualization&scenario=no-such-scenario');
    expect(scenario()).not.toBeInTheDocument();
    const card = screen.getByRole('heading', { name: 'Two Sales, One Stock' }).closest('article')!;
    expect(card).toHaveTextContent('2 choice points');
    const hero = screen.getByRole('heading', { level: 1 });
    expect(card.compareDocumentPosition(hero) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Open scenario: Two Sales, One Stock' }));
    expect(scenario()).toBeInTheDocument();
  });

  it('still opens the old transaction tool in its tab', async () => {
    open('/database?section=Visualization');
    fireEvent.click(screen.getByRole('button', { name: 'ACID Transactions' }));
    expect(await screen.findByText(/Write-Ahead Log/i)).toBeInTheDocument();
  });
});

describe('the Transactions & ACID page', () => {
  it('links to the scenario, below the old tool', () => {
    render(<TransactionsACID />, { wrapper: MemoryRouter });
    const link = screen.getByRole('link', { name: 'Open the scenario: Two Sales, One Stock' });
    expect(link).toHaveAttribute('href', ADDRESS);
    const old = screen.getByRole('heading', { name: 'Interactive: Concurrent Transactions' });
    expect(old.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
