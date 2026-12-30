import { StrictMode, useEffect } from 'react';
import { act, render } from '@testing-library/react';
import {
  createMemoryRouter,
  RouterProvider,
  useLocation,
  type NavigateOptions,
  type To,
} from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ScrollToTop from './ScrollToTop';

const scrollTo = vi.fn();
const scrollBySection = vi.fn();

/** Stands in for a section that scrolls by itself, as ScenarioGallery does. */
const Section = () => {
  const { state, key } = useLocation();
  useEffect(() => {
    if (state?.showScenario) scrollBySection();
  }, [state, key]);
  return null;
};

const open = (path: string) => {
  const router = createMemoryRouter(
    [
      {
        path: '*',
        element: (
          <>
            <Section />
            <ScrollToTop />
          </>
        ),
      },
    ],
    { initialEntries: [path] }
  );
  render(
    <StrictMode>
      <RouterProvider router={router} />
    </StrictMode>
  );
  return {
    go: (to: To, options?: NavigateOptions) => act(() => router.navigate(to, options)),
    move: (delta: number) => act(() => router.navigate(delta)),
  };
};

describe('ScrollToTop', () => {
  beforeEach(() => {
    vi.stubGlobal('scrollTo', scrollTo);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('leaves the position alone when the site opens', () => {
    open('/react?section=Hooks');
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('goes to the top, without an animation, when a link changes the section', async () => {
    const { go } = open('/react?section=Hooks');
    await go('/react?section=Reconciliation');
    expect(scrollTo).toHaveBeenCalledExactlyOnceWith({ top: 0, left: 0, behavior: 'instant' });
  });

  it('goes to the top when a link changes the path', async () => {
    const { go } = open('/react?section=Introduction');
    await go('/git?section=Introduction');
    expect(scrollTo).toHaveBeenCalledOnce();
  });

  it('leaves the position to the browser on Back and Forward', async () => {
    const { go, move } = open('/react?section=Hooks');
    await go('/react?section=Reconciliation');
    scrollTo.mockClear();
    await move(-1);
    await move(1);
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('goes to the top for a link followed after Back', async () => {
    const { go, move } = open('/react?section=Hooks');
    await go('/react?section=Reconciliation');
    await move(-1);
    scrollTo.mockClear();
    await go('/react?section=Reconciliation');
    expect(scrollTo).toHaveBeenCalledOnce();
  });

  it('leaves a link with a hash alone', async () => {
    const { go } = open('/react?section=Hooks');
    await go('/react?section=Reconciliation#keys');
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('does not jump when only another search param or the hash changes', async () => {
    const { go } = open('/auth?section=Visualization');
    await go('/auth?section=Visualization&scenario=one');
    await go('/auth?scenario=two&section=Visualization');
    await go('/auth?section=Visualization');
    await go('/auth?section=Visualization#main-content');
    await go('/auth?section=Visualization');
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('goes to the top before a section scrolls by itself', async () => {
    const { go } = open('/git?section=Bisect');
    await go('/git?section=Visualization&scenario=ship-a-feature', {
      state: { showScenario: true },
    });
    expect(scrollTo).toHaveBeenCalledOnce();
    expect(scrollBySection).toHaveBeenCalled();
    expect(scrollTo.mock.invocationCallOrder[0]).toBeLessThan(
      scrollBySection.mock.invocationCallOrder[0]
    );
  });
});
