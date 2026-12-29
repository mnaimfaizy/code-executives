import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { STORY_PHONE_BLEED, labelPx } from '../../../../shared/components/viz/storyLayout';
import { SCENARIO_PATHS } from '../../utils/theLoginThatFailsInTheFirstTabScenario';
import TheLoginThatFailsInTheFirstTab2D from '../visualizations/2d/TheLoginThatFailsInTheFirstTab2D';
import PKCEFlow from './PKCEFlow';
import TheLoginThatFailsInTheFirstTabScenario from './TheLoginThatFailsInTheFirstTabScenario';
import Visualization from './Visualization';

type User = ReturnType<typeof userEvent.setup>;

const BEATS = SCENARIO_PATHS.flatMap((p) => p.beats);
const LINK = '/auth?section=Visualization&scenario=the-login-that-fails-in-the-first-tab';
const drawing = () => screen.getByRole('img', { name: /^The login that fails in the first tab: / });
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const takeaway = () => screen.queryByRole('note', { name: 'What to take away' });
const step = async (user: User, times: number) => {
  for (let i = 0; i < times; i++) await user.click(button('Next beat'));
};

const originalMatchMedia = window.matchMedia;
afterEach(() => {
  window.matchMedia = originalMatchMedia;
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

describe('TheLoginThatFailsInTheFirstTabScenario', { timeout: 20_000 }, () => {
  it('walks both paths, and shows the takeaway only on an ending', async () => {
    const user = userEvent.setup();
    render(<TheLoginThatFailsInTheFirstTabScenario />);
    await step(user, 8);
    expect(screen.getByText('Beat 9')).toBeInTheDocument();
    expect(button('Next beat')).toBeDisabled();
    expect(takeaway()).toBeNull();

    const options = within(screen.getByRole('group', { name: 'Choice point' })).getAllByRole(
      'button'
    );
    expect(options).toHaveLength(2);
    for (const o of options) expect(o).toHaveClass('min-h-11');

    await user.click(button(/^One verifier for each login/));
    await step(user, 5);
    expect(screen.getByRole('group', { name: 'Outcome' })).toHaveTextContent(
      /the code from the error log was useless/
    );
    expect(takeaway()).toHaveTextContent(/PKCE does not stop a code from leaking/);
    expect(drawing()).toHaveAccessibleName(/Sam's last answer: 400 invalid_grant\./);

    await user.click(button(/Try the other path/));
    expect(screen.getByText('Beat 9')).toBeInTheDocument();
    expect(takeaway()).toBeNull();
    await user.click(button(/^One fixed verifier/));
    await step(user, 4);
    expect(screen.getByRole('group', { name: 'Outcome' })).toHaveTextContent(
      /PKCE no longer protects a leaked code/
    );
    expect(drawing()).toHaveAccessibleName(/Sam's last answer: 200, your orders\./);
  });

  it('writes each entry in the transcript, without a shell prompt', async () => {
    const user = userEvent.setup();
    render(<TheLoginThatFailsInTheFirstTabScenario />);
    await step(user, 5);
    const entries = within(screen.getByRole('list', { name: 'Transcript' })).getAllByRole(
      'listitem'
    );
    expect(entries).toHaveLength(7);
    expect(entries.map((e) => e.getAttribute('aria-current')).slice(-2)).toEqual(['step', 'step']);
    expect(entries[6]).toHaveTextContent('Authorization server');
    expect(entries[6]).toHaveTextContent('Redirect tab 1 to /callback code=c6LX…');
    expect(entries.map((e) => e.textContent).join()).not.toContain('$');
  });

  it('lights what the beat is about, and marks a failed tab by its outline too', async () => {
    const user = userEvent.setup();
    const { container } = render(<TheLoginThatFailsInTheFirstTabScenario />);
    const lit = () =>
      new Set(
        [...container.querySelectorAll('[data-focus]')].map((e) => e.getAttribute('data-focus'))
      );
    await step(user, 6);
    expect(lit()).toEqual(new Set(['request', 'storage']));
    expect(container.querySelector('[data-broken]')).toBeNull();
    await step(user, 1);
    expect(lit()).toEqual(new Set(['auth.check', 'auth.codes', 'tab1.status']));
    expect(container.querySelector('[data-broken]')).toHaveAttribute('data-outline', 'tab1');
  });

  it('keeps the beat when a phone turns, and fills the page’s width on it', async () => {
    const turn = mockScreen(true);
    const user = userEvent.setup();
    render(<TheLoginThatFailsInTheFirstTabScenario />);
    expect(screen.getByLabelText(/arrow keys/).className).toContain(STORY_PHONE_BLEED);
    await step(user, 8);
    await user.click(button(/^One fixed verifier/));
    expect(drawing()).toHaveAttribute('viewBox', '0 0 410 538');
    turn(false);
    expect(drawing()).toHaveAttribute('viewBox', '0 0 590 372');
    expect(screen.getByText('Beat 10')).toBeInTheDocument();
    // The drawing sets the height.
    expect(document.querySelector('[data-viz-viewer]')!.className).not.toMatch(/aspect-|\bh-/);
  });

  it.each(BEATS.map((b) => [b.id, b] as const))('lights every focus key: %s', (_, beat) => {
    for (const orientation of ['landscape', 'portrait'] as const) {
      const { container, unmount } = render(
        <TheLoginThatFailsInTheFirstTab2D beat={beat} orientation={orientation} />
      );
      for (const t of container.querySelectorAll('text'))
        expect(t).toHaveAttribute('font-size', '12');
      for (const key of beat.focus)
        expect(container.querySelector(`[data-focus="${key}"]`), key).not.toBeNull();
      unmount();
    }
  });

  it('draws labels at 10px or more at every width', () => {
    const phone = { view: { width: 410, height: 538 }, inset: 2 };
    const desktop = { view: { width: 590, height: 372 }, inset: 2 };
    for (const page of [360, 375, 390]) expect(labelPx(page, phone)).toBeGreaterThanOrEqual(10);
    for (const page of [1024, 1280]) expect(labelPx(page, desktop)).toBeGreaterThanOrEqual(10);
    // The viewer stops at 880px. From 640px, without the sidebar, the page takes 146px.
    expect((12 * 878) / 590).toBeGreaterThanOrEqual(10);
    expect((12 * (640 - 146 - 2)) / 590).toBeGreaterThanOrEqual(10);
  });
});

describe('on the Auth pages', () => {
  const renderAt = (query: string) =>
    render(
      <MemoryRouter initialEntries={[`/auth?section=Visualization${query}`]}>
        <Visualization />
      </MemoryRouter>
    );

  it('is in the gallery, above four tabs that start with the BFF pattern', () => {
    renderAt('&scenario=nope');
    const card = document.querySelector(
      '[data-scenario-card="the-login-that-fails-in-the-first-tab"]'
    );
    expect(card).toHaveTextContent('1 choice point');
    expect(button(/^BFF Pattern/)).toHaveClass('border-amber-500');
    expect(button(/^Zero Trust Access/)).not.toHaveClass('border-amber-500');
    expect(screen.queryByText('PKCE Auth Flow')).toBeNull();
  });

  it('opens from its address, with the tabs still below it', () => {
    renderAt('&scenario=the-login-that-fails-in-the-first-tab');
    expect(drawing()).toBeInTheDocument();
    expect(button(/^BFF Pattern/)).toBeInTheDocument();
  });

  it('is linked from the PKCE section', () => {
    render(<PKCEFlow />, { wrapper: MemoryRouter });
    expect(
      screen.getByRole('link', {
        name: 'Open the scenario: The login that fails in the first tab',
      })
    ).toHaveAttribute('href', LINK);
  });
});
