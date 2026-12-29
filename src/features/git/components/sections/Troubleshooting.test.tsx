import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { SHOW_SCENARIO } from '../../../../shared/components/viz/scenarioLink';
import Troubleshooting from './Troubleshooting';

const LOST = 'Commits missing after leaving a detached HEAD';
const LinkState = () => <output>{JSON.stringify(useLocation().state)}</output>;
const search = () => screen.getByRole('textbox');
const problem = (name: string) => screen.queryByRole('heading', { name });

describe('Troubleshooting', () => {
  beforeEach(() => {
    render(
      <>
        <Troubleshooting />
        <LinkState />
      </>,
      { wrapper: MemoryRouter }
    );
  });

  it('shows the selected category while the search is empty', async () => {
    expect(problem('Rebase conflicts')).toBeInTheDocument();
    expect(problem(LOST)).toBeNull();
    // The category's name is on its button only, not on the results.
    expect(screen.getAllByText('Merge Conflicts')).toHaveLength(1);

    await userEvent.type(search(), '   ');
    expect(problem('Rebase conflicts')).toBeInTheDocument();
    expect(problem(LOST)).toBeNull();
  });

  it('finds an entry of another category and names the category', async () => {
    await userEvent.type(search(), 'Detached');
    expect(problem(LOST)).toBeInTheDocument();
    expect(problem('Rebase conflicts')).toBeNull();
    expect(screen.getAllByText('History Issues')).toHaveLength(2);
    expect(
      screen.getByRole('link', { name: 'See it step by step: The fix that disappeared' })
    ).toHaveAttribute('href', '/git?section=Visualization&scenario=the-fix-that-disappeared');
  });

  it('asks the page to show the scenario that a link opens', async () => {
    await userEvent.type(search(), 'detached');
    await userEvent.click(screen.getByRole('link', { name: /The fix that disappeared/ }));
    expect(screen.getByRole('status')).toHaveTextContent(JSON.stringify(SHOW_SCENARIO));
  });

  it('clears the search when a category is clicked', async () => {
    await userEvent.type(search(), 'detached');
    await userEvent.click(screen.getByRole('button', { name: /Remote Issues/ }));
    expect(search()).toHaveValue('');
    expect(problem('Authentication failed')).toBeInTheDocument();
    expect(problem(LOST)).toBeNull();
  });

  it('says so when nothing matches in any category', async () => {
    await userEvent.type(search(), 'no such problem');
    expect(problem('No issues found')).toBeInTheDocument();
  });
});
