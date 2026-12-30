import { lazy } from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import SuspenseRoute from './SuspenseRoute';

describe('SuspenseRoute', () => {
  it('shows the fallback until the page has loaded', async () => {
    let load: (page: { default: React.FC }) => void = () => {};
    const Page = lazy(() => new Promise<{ default: React.FC }>((resolve) => (load = resolve)));
    render(
      <SuspenseRoute fallback={<p>Loading</p>}>
        <Page />
      </SuspenseRoute>
    );
    expect(screen.getByText('Loading')).toBeInTheDocument();
    load({ default: () => <p>Page</p> });
    expect(await screen.findByText('Page')).toBeInTheDocument();
    expect(screen.queryByText('Loading')).not.toBeInTheDocument();
  });

  // A short document while the fallback shows would lose the scroll position on Back and Forward
  it('keeps the page in place when it renders again, as on a navigation', () => {
    const route = (section: string) => (
      <SuspenseRoute fallback={<p>Loading</p>}>
        <p>{section}</p>
      </SuspenseRoute>
    );
    const { rerender } = render(route('Hooks'));
    const page = screen.getByText('Hooks');
    rerender(route('Reconciliation'));
    expect(screen.getByText('Reconciliation')).toBe(page);
    expect(screen.queryByText('Loading')).not.toBeInTheDocument();
  });
});
