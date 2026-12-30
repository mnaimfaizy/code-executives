import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import PaneTabList, { type PaneTabItem } from './PaneTabList';

type Id = 'editor' | 'trace' | 'console';

const TABS: PaneTabItem<Id>[] = [
  { id: 'editor', label: 'Editor' },
  { id: 'trace', label: 'Trace', mark: 'steps recorded' },
  { id: 'console', label: 'Console', errors: 2 },
];

const Tabs = ({ onKey }: { onKey?: () => void }) => {
  const [active, setActive] = useState<Id>('editor');
  return (
    <div onKeyDown={onKey}>
      <PaneTabList label="Panes" tabs={TABS} active={active} onChange={setActive} />
    </div>
  );
};

const selected = () => screen.getByRole('tab', { selected: true });

describe('PaneTabList', () => {
  it('names the tabs, their marks and their errors, and ties each to its panel', () => {
    render(<Tabs />);
    expect(screen.getByRole('tablist', { name: 'Panes' })).toBeInTheDocument();
    expect(screen.getAllByRole('tab')).toHaveLength(3);
    expect(screen.getByRole('tab', { name: /Trace.*steps recorded/ })).toBeInTheDocument();
    const last = screen.getByRole('tab', { name: /Console.*2\s*errors/ });
    expect(last).toHaveAttribute('id', 'pg-tab-console');
    expect(last).toHaveAttribute('aria-controls', 'pg-tabpanel-console');
  });

  it('drops the error count while its tab is in front', () => {
    render(<Tabs />);
    fireEvent.click(screen.getByRole('tab', { name: /Console/ }));
    expect(selected()).toHaveTextContent(/^Console$/);
  });

  it('moves with Left and Right, round the ends, and keeps those keys from the page', () => {
    const onKey = vi.fn();
    render(<Tabs onKey={onKey} />);
    fireEvent.keyDown(selected(), { key: 'ArrowRight' });
    expect(selected()).toHaveTextContent('Trace');
    expect(selected()).toHaveFocus();
    fireEvent.keyDown(selected(), { key: 'ArrowRight' });
    fireEvent.keyDown(selected(), { key: 'ArrowRight' });
    expect(selected()).toHaveTextContent('Editor');
    fireEvent.keyDown(selected(), { key: 'ArrowLeft' });
    expect(selected()).toHaveTextContent('Console');
    expect(onKey).not.toHaveBeenCalled();
  });
});
