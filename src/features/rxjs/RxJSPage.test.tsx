import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import RxJSPage from './RxJSPage';
import { moduleNavigationSections } from '../../shared/constants/moduleNavigation';

const items = moduleNavigationSections['/rxjs'].flatMap((item) => [item, ...(item.subItems ?? [])]);
const own = items.filter((item) => !['Introduction', 'Quiz'].includes(item.label));

describe('the RxJS navigation', () => {
  it('names each section once', () => {
    const labels = items.map((item) => item.label);
    expect(new Set(labels).size).toBe(labels.length);
  });

  // An unknown section silently opens the Introduction.
  it.each(own)('$label opens a page of its own', async ({ path }) => {
    render(<RxJSPage />, {
      wrapper: ({ children }) => <MemoryRouter initialEntries={[path]}>{children}</MemoryRouter>,
    });
    await screen.findAllByRole('heading', {}, { timeout: 10_000 });
    expect(screen.queryByText('Reactive Programming with RxJS')).toBeNull();
  });
});
