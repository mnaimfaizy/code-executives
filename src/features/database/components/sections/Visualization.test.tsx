import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Visualization from './Visualization';

describe('the Database Visualization section', () => {
  it('says how many tools it has, and has them', async () => {
    render(<Visualization />, { wrapper: MemoryRouter });
    expect(screen.getByText(/These 8 interactive visualizations/)).toBeInTheDocument();
    const tabs = [
      'Database Taxonomy',
      'Query Lifecycle',
      'Buffer Manager',
      'ACID Transactions',
      'MVCC Comparison',
      'ER Diagram Builder',
      'SQL vs NoSQL',
      'Vector Search',
    ];
    expect(tabs).toHaveLength(8);
    for (const name of tabs) expect(screen.getByRole('button', { name })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'B-Tree Index' })).not.toBeInTheDocument();
  });
});
