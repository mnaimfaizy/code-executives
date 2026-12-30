import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ReactPage from '../../ReactPage';
import { getSectionPathByLabel } from '../../../../shared/constants/moduleNavigation';

const COMPILER = '/react?section=React%20Compiler';
const open = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <ReactPage />
    </MemoryRouter>
  );
const title = () => screen.getByRole('heading', { level: 1 });

describe('the React Compiler section', () => {
  it('opens from its address, which the navigation has too', () => {
    open(COMPILER);
    expect(title()).toHaveTextContent('React Compiler');
    expect(getSectionPathByLabel('react', 'React Compiler')).toBe(COMPILER);
  });

  it('shows the story first, and then the four cards', () => {
    open(COMPILER);
    const story = screen.getByLabelText(/^Which parts render again story\./);
    const cards = screen.getAllByRole('heading', { level: 2 });
    expect(cards.map((card) => card.textContent)).toEqual([
      'What is the React Compiler?',
      'The same work by hand',
      'What the compiler does not do',
      'How do I notice a skipped component?',
    ]);
    expect(story.compareDocumentPosition(cards[0]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('has the recorded calls in a table, which the keyboard can scroll like the code', () => {
    open(COMPILER);
    const table = screen.getByRole('table', { name: /^How often React called Tips/ });
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows.map((row) => [...row.children].map((cell) => cell.textContent))).toEqual([
      ['memo and useCallback', '1', '1'],
      ['The same, with onReset={() => handleReset()}', '4', '1'],
      ['useCallback, but no memo', '4', '1'],
    ]);
    for (const name of [/^How often React called Tips/, /^Code: memo and useCallback/])
      expect(screen.getByRole('group', { name })).toHaveAttribute('tabindex', '0');
  });

  it("links to React's introduction and to the Hooks section, which links back", () => {
    const { container } = open(COMPILER);
    expect(container.textContent).not.toMatch(/`|_c\(|\$\[|\bslot/);
    const outside = screen.getByRole('link', { name: /^Introduction/ });
    expect(outside).toHaveAttribute('href', 'https://react.dev/learn/react-compiler/introduction');
    expect(outside).toHaveAttribute('rel', 'noopener noreferrer');

    fireEvent.click(screen.getByRole('link', { name: 'Hooks section' }));
    expect(title()).toHaveTextContent('React Hooks');
    const back = screen.getByRole('link', { name: 'React Compiler' });
    expect(back.closest('p')).toHaveTextContent(
      "For new code, React's documentation recommends the React Compiler for this kind of work. It does most of what useMemo and useCallback do, when your app is built. See React Compiler."
    );
    fireEvent.click(back);
    expect(title()).toHaveTextContent('React Compiler');
  });
});
