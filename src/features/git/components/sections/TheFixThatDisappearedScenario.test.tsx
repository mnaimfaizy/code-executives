import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { STORY_PHONE_BLEED, labelPx } from '../../../../shared/components/viz/storyLayout';
import { SCENARIO_PATHS } from '../../utils/theFixThatDisappearedScenario';
import TheFixThatDisappeared2D from '../visualizations/2d/TheFixThatDisappeared2D';
import TheFixThatDisappearedScenario from './TheFixThatDisappearedScenario';
import Visualization from './Visualization';

type User = ReturnType<typeof userEvent.setup>;

const BEATS = SCENARIO_PATHS.flatMap((p) => p.beats);
const drawing = () => screen.getByRole('img', { name: /^The fix that disappeared: / });
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const step = async (user: User, times: number) => {
  for (let i = 0; i < times; i++) await user.click(button('Next beat'));
};

const originalMatchMedia = window.matchMedia;
afterEach(() => {
  window.matchMedia = originalMatchMedia;
  vi.restoreAllMocks();
});

/** A screen the test can turn: only the phone query follows it. */
function mockScreen(phone: boolean) {
  let matches = phone;
  const listeners = new Set<() => void>();
  window.matchMedia = vi.fn((query: string) => {
    const isPhoneQuery = query === '(max-width: 639px)';
    return {
      get matches() {
        return isPhoneQuery && matches;
      },
      addEventListener: (_: string, listener: () => void) => {
        if (isPhoneQuery) listeners.add(listener);
      },
      removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
    } as unknown as MediaQueryList;
  });
  return (nowPhone: boolean) =>
    act(() => {
      matches = nowPhone;
      listeners.forEach((listener) => listener());
    });
}

describe('TheFixThatDisappearedScenario', { timeout: 20_000 }, () => {
  it('stops at the choice, with two buttons high enough to tap', async () => {
    const user = userEvent.setup();
    render(<TheFixThatDisappearedScenario />);
    expect(screen.queryByRole('radiogroup')).toBeNull();
    expect(button('Previous beat')).toBeDisabled();
    await step(user, 5);
    expect(screen.getByText('Beat 6')).toBeInTheDocument();
    expect(button('Next beat')).toBeDisabled();
    expect(button('Play')).toBeDisabled();
    const options = within(screen.getByRole('group', { name: 'Choice point' })).getAllByRole(
      'button'
    );
    expect(options.map((o) => o.textContent)).toEqual([
      'Put a new branch on the lost commit, on top of Release 1.0',
      'Copy its change onto main, on top of Add export',
    ]);
    for (const o of options) expect(o).toHaveClass('min-h-11');
  });

  it('walks both paths to their outcome, and back to the choice', async () => {
    const user = userEvent.setup();
    render(<TheFixThatDisappearedScenario />);
    await step(user, 5);

    await user.click(button(/^Put a new branch/));
    expect(drawing()).toHaveAccessibleName(/HEAD is on main.*says dueDays = 3\. Your fix is not/);
    await step(user, 3);
    expect(screen.getByRole('group', { name: 'Outcome' })).toHaveTextContent(
      /main still needs the fix: merge fix-1\.0 into it/
    );

    await user.click(button(/Try the other path/));
    expect(screen.getByText('Beat 6')).toBeInTheDocument();
    await user.click(button(/^Copy its change/));
    expect(drawing()).toHaveAccessibleName(
      /says dueDays = 30\. No branch or tag leads to your fix/
    );
    await step(user, 2);
    expect(screen.getByRole('group', { name: 'Outcome' })).toHaveTextContent(
      /The fix is on main, as a copy/
    );
  });

  it('steps with the arrow keys and keeps the transcript', async () => {
    const user = userEvent.setup();
    render(<TheFixThatDisappearedScenario />);
    screen.getByLabelText(/scenario\. Use the left and right arrow keys/).focus();
    await user.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}');
    const entries = within(screen.getByRole('list', { name: 'Transcript' })).getAllByRole(
      'listitem'
    );
    expect(entries).toHaveLength(4);
    expect(entries[3]).toHaveAttribute('aria-current', 'step');
    expect(entries[3]).toHaveTextContent('Warning: you are leaving 1 commit behind');
    await user.keyboard('{ArrowLeft}');
    expect(screen.getByText('Beat 3')).toBeInTheDocument();
  });

  it('starts the transcript at the warning when it is higher than the panel', async () => {
    const user = userEvent.setup();
    render(<TheFixThatDisappearedScenario />);
    const list = screen.getByRole('list', { name: 'Transcript' });
    await step(user, 2);
    vi.spyOn(list, 'clientHeight', 'get').mockReturnValue(288);
    vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockReturnValue(500);
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(400);
    await step(user, 1);
    expect(list.scrollTop).toBe(492);
  });

  it('draws HEAD, the lost commit and the reflog marker', async () => {
    const user = userEvent.setup();
    const { container } = render(<TheFixThatDisappearedScenario />);
    const fix = () => container.querySelector('[data-commit="fix"]');
    const label = (key: string) => container.querySelector(`[data-label="${key}"]`);
    await step(user, 2);
    expect(fix()).toHaveAttribute('data-state', 'kept');
    expect(label('head')).toHaveTextContent('HEAD');
    await step(user, 1);
    expect(fix()).toHaveAttribute('data-state', 'lost');
    expect(fix()).toHaveTextContent('no branch or tag');
    expect(label('head')).toBeNull();
    expect(label('branch.main')).toHaveTextContent('HEAD → main');
    expect(container.querySelector('[data-marker]')).toBeNull();
    await step(user, 2);
    expect(container.querySelectorAll('[data-marker]')).toHaveLength(1);
    expect(container.querySelector('[data-reflog="commit-fix"] [data-marker]')).not.toBeNull();
  });

  it('leaves room for the controls below the drawing in full screen', () => {
    // The test browser has no Fullscreen API.
    let element: Element | null = null;
    const root = document.documentElement;
    Object.defineProperties(document, {
      fullscreenEnabled: { configurable: true, value: true },
      fullscreenElement: { configurable: true, get: () => element },
    });
    Object.defineProperty(root, 'requestFullscreen', { configurable: true, value: vi.fn() });
    try {
      const { container } = render(<TheFixThatDisappearedScenario />);
      element = container.firstElementChild;
      act(() => void document.dispatchEvent(new Event('fullscreenchange')));
      // The height that is left beside the title and the controls, times the drawing's own ratio.
      expect(document.querySelector('[data-viz-viewer]')!.className).toContain(
        'max-w-[calc((100vh-260px)*660/256)]'
      );
      expect(drawing()).toHaveAttribute('viewBox', '0 0 660 256');
    } finally {
      Reflect.deleteProperty(document, 'fullscreenEnabled');
      Reflect.deleteProperty(document, 'fullscreenElement');
      Reflect.deleteProperty(root, 'requestFullscreen');
    }
  });

  it('keeps the beat when a phone turns, and fills the page’s width on it', async () => {
    const turn = mockScreen(true);
    const user = userEvent.setup();
    render(<TheFixThatDisappearedScenario />);
    expect(screen.getByLabelText(/arrow keys/).className).toContain(STORY_PHONE_BLEED);
    await step(user, 5);
    await user.click(button(/^Copy its change/));
    expect(drawing()).toHaveAttribute('viewBox', '0 0 410 396');
    turn(false);
    expect(drawing()).toHaveAttribute('viewBox', '0 0 660 256');
    expect(screen.getByText('Beat 7')).toBeInTheDocument();
    // The drawing sets the height.
    expect(document.querySelector('[data-viz-viewer]')!.className).not.toMatch(/aspect-|\bh-/);
  });

  it.each(BEATS.map((b) => [b.id, b] as const))(
    'draws the same things in both layouts, in 12-unit text: %s',
    (_, beat) => {
      const draw = (orientation: 'portrait' | 'landscape') => {
        const { container, unmount } = render(
          <TheFixThatDisappeared2D beat={beat} orientation={orientation} />
        );
        const texts = [...container.querySelectorAll('text')];
        for (const t of texts) expect(t).toHaveAttribute('font-size', '12');
        const content = texts.map((t) => t.textContent);
        unmount();
        return content;
      };
      expect(draw('portrait')).toEqual(draw('landscape'));
    }
  );

  it('draws labels at 10px or more on the Visualization page', () => {
    const phone = { view: { width: 410, height: 396 }, inset: 2 };
    // From 1024px this page's own p-6 takes another 48px, and the viewer stops at 880px.
    const desktop = { view: { width: 660, height: 256 }, inset: 50 };
    for (const page of [360, 375, 390]) expect(labelPx(page, phone)).toBeGreaterThanOrEqual(10);
    for (const page of [1024, 1280]) expect(labelPx(page, desktop)).toBeGreaterThanOrEqual(10);
    expect((12 * 878) / 660).toBeGreaterThanOrEqual(10);
  });
});

describe('on the Visualization page', () => {
  const renderAt = (query: string) =>
    render(
      <MemoryRouter initialEntries={[`/git?section=Visualization${query}`]}>
        <Visualization />
      </MemoryRouter>
    );

  it('is listed next to Shipping a feature', () => {
    renderAt('');
    const cards = [...document.querySelectorAll('[data-scenario-card]')];
    expect(cards.map((c) => c.getAttribute('data-scenario-card'))).toEqual([
      'ship-a-feature',
      'the-fix-that-disappeared',
    ]);
    expect(cards[1]).toHaveTextContent('1 choice point');
  });

  it('opens from its address, and so does Shipping a feature', () => {
    const { unmount } = renderAt('&scenario=the-fix-that-disappeared');
    expect(drawing().closest('.max-sm\\:-mx-6')).not.toBeNull();
    unmount();
    renderAt('&scenario=ship-a-feature');
    expect(screen.getByRole('img', { name: /^Shipping a feature: / })).toBeInTheDocument();
  });
});
