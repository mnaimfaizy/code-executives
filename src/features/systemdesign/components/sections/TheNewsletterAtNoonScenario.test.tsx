import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { STORY_PHONE_BLEED } from '../../../../shared/components/viz/storyLayout';
import { canUseWebGL } from '../../../../shared/utils/webgl';
import { SCENARIO_PATHS, type ScenarioBeat } from '../../utils/theNewsletterAtNoonScenario';
import TheNewsletterAtNoon2D from '../visualizations/2d/TheNewsletterAtNoon2D';
import ScalingStrategies from './ScalingStrategies';
import TheNewsletterAtNoonScenario from './TheNewsletterAtNoonScenario';
import Visualization from './Visualization';

vi.mock('../../../../shared/utils/webgl', () => ({ canUseWebGL: vi.fn(() => false) }));
vi.mock('../visualizations/3d/TheNewsletterAtNoon3D', () => ({
  default: ({ beat }: { beat: ScenarioBeat }) => <div data-testid="scene-3d">{beat.id}</div>,
}));

type User = ReturnType<typeof userEvent.setup>;

const BEATS = SCENARIO_PATHS.flatMap((p) => p.beats);
const LINK = '/systemdesign?section=Visualization&scenario=the-newsletter-at-noon';
const drawing = () => screen.getByRole('img', { name: /^The newsletter at noon: / });
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const takeaway = () => screen.queryByRole('note', { name: 'What to take away' });
const viewer = () => document.querySelector('[data-viz-viewer]')!;
const step = async (user: User, times: number) => {
  for (let i = 0; i < times; i++) await user.click(button('Next beat'));
};

const originalMatchMedia = window.matchMedia;
beforeEach(() => {
  vi.mocked(canUseWebGL).mockReturnValue(false);
  window.localStorage.clear();
});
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

describe('TheNewsletterAtNoonScenario', { timeout: 20_000 }, () => {
  it('walks both paths, and shows the takeaway only on an ending', async () => {
    const user = userEvent.setup();
    render(<TheNewsletterAtNoonScenario />);
    await step(user, 7);
    expect(screen.getByText('Beat 8')).toBeInTheDocument();
    expect(button('Next beat')).toBeDisabled();
    expect(takeaway()).toBeNull();

    const options = within(screen.getByRole('group', { name: 'Choice point' })).getAllByRole(
      'button'
    );
    expect(options).toHaveLength(2);
    for (const o of options) expect(o).toHaveClass('min-h-11');

    await user.click(button(/^The database machine/));
    await step(user, 4);
    expect(screen.getByRole('group', { name: 'Outcome' })).toHaveTextContent(
      /everything still depends on one database machine/
    );
    expect(takeaway()).toHaveTextContent(/First find out which machine is full/);

    await user.click(button(/Try the other path/));
    expect(screen.getByText('Beat 8')).toBeInTheDocument();
    expect(takeaway()).toBeNull();
    await user.click(button(/^The app: two app servers/));
    await step(user, 5);
    expect(screen.getByRole('group', { name: 'Outcome' })).toHaveTextContent(
      /one app server can stop without harm/
    );
    expect(takeaway()).toBeInTheDocument();
  });

  it('ends every beat’s entries with the numbers of its second, without a prompt', async () => {
    const user = userEvent.setup();
    render(<TheNewsletterAtNoonScenario />);
    await step(user, 6);
    const entries = within(screen.getByRole('list', { name: 'Transcript' })).getAllByRole(
      'listitem'
    );
    expect(entries).toHaveLength(13);
    expect(entries.map((e) => e.getAttribute('aria-current')).slice(-3)).toEqual([
      null,
      'step',
      'step',
    ]);
    expect(entries[0]).toHaveTextContent('in 25, answered 25, errors 0, 45 ms per answer');
    expect(entries[12]).toHaveTextContent('in 100, answered 50, errors 50, 2.0 s per answer');
    expect(entries.map((e) => e.textContent).join()).not.toContain('$');
  });

  it('says in the drawing’s name what every machine does', async () => {
    const user = userEvent.setup();
    render(<TheNewsletterAtNoonScenario />);
    await step(user, 5);
    expect(drawing()).toHaveAccessibleName(
      'The newsletter at noon: Two servers, the same numbers. ' +
        'This second: in 100, answered 50, errors 50, 2.0 s per answer. ' +
        'load balancer: in turn. server A: 25% busy. server B: 25% busy. shared cache: none. ' +
        'database, 2 cores: 100% busy, 50 queries. 200 requests are waiting.'
    );
  });

  it('keeps the beat and the path when the view changes to 3D and back', async () => {
    vi.mocked(canUseWebGL).mockReturnValue(true);
    const user = userEvent.setup();
    render(<TheNewsletterAtNoonScenario />);
    expect(viewer()).toHaveAttribute('data-view', '2d');
    await step(user, 7);
    await user.click(button(/^The app: two app servers/));
    await user.click(screen.getByRole('radio', { name: '3D' }));
    expect(await screen.findByTestId('scene-3d')).toHaveTextContent('ask-cache-first');
    // The toolbar has the full-screen button in 3D.
    expect(screen.getByRole('toolbar', { name: 'Viewer controls' })).toBeInTheDocument();
    await step(user, 1);
    expect(screen.getByTestId('scene-3d')).toHaveTextContent('first-second');
    await user.click(screen.getByRole('radio', { name: '2D' }));
    expect(drawing()).toHaveAccessibleName(/The first second on Thursday/);
  });

  it('stays in 2D without WebGL', () => {
    window.localStorage.setItem('code-executives.the-newsletter-at-noon-scenario.view', '3d');
    render(<TheNewsletterAtNoonScenario />);
    expect(screen.getByRole('radio', { name: '3D' })).toBeDisabled();
    expect(drawing()).toBeInTheDocument();
  });

  it('keeps the beat when a phone turns, and fills the page’s width on it', async () => {
    const turn = mockScreen(true);
    const user = userEvent.setup();
    render(<TheNewsletterAtNoonScenario />);
    expect(screen.getByLabelText(/arrow keys/).className).toContain(STORY_PHONE_BLEED);
    await step(user, 3);
    expect(drawing()).toHaveAttribute('viewBox', '0 0 410 418');
    // The drawing sets the height.
    expect(viewer().className).not.toMatch(/aspect-|\bh-/);
    turn(false);
    expect(drawing()).toHaveAttribute('viewBox', '0 0 590 418');
    expect(screen.getByText('Beat 4')).toBeInTheDocument();
    expect(viewer()).toHaveClass('max-w-[640px]');
  });
});

describe('TheNewsletterAtNoon2D', () => {
  it.each(BEATS.map((b) => [b.id, b] as const))('draws %s', (_, beat) => {
    for (const orientation of ['landscape', 'portrait'] as const) {
      const { container, unmount } = render(
        <TheNewsletterAtNoon2D beat={beat} orientation={orientation} />
      );
      const all = (selector: string) => [...container.querySelectorAll(selector)];
      for (const t of all('text')) expect(t).toHaveAttribute('font-size', '12');
      expect(
        all('[data-focus]')
          .map((e) => e.getAttribute('data-focus'))
          .sort()
      ).toEqual([...beat.focus].sort());
      expect(all('[data-core]').map((e) => Number(e.getAttribute('data-core')))).toEqual(
        beat.database.cores
      );
      expect(all('[data-block="waiting"]')).toHaveLength(Math.ceil(beat.waiting / 10));
      expect(all('[data-block]')).toHaveLength(20);
      unmount();
    }
  });
});

describe('on the System Design pages', () => {
  const renderAt = (query: string) =>
    render(
      <MemoryRouter initialEntries={[`/systemdesign?section=Visualization${query}`]}>
        <Visualization />
      </MemoryRouter>
    );

  it('is in the gallery, above the C4 part', () => {
    renderAt('&scenario=nope');
    const card = document.querySelector('[data-scenario-card="the-newsletter-at-noon"]');
    expect(card).toHaveTextContent('1 choice point');
    expect(screen.getAllByText(/C4 Model/).length).toBeGreaterThan(0);
  });

  it('opens from its address, with the C4 part still below it', () => {
    renderAt('&scenario=the-newsletter-at-noon');
    expect(drawing()).toBeInTheDocument();
    expect(screen.getAllByText(/C4 Model/).length).toBeGreaterThan(0);
  });

  it('is linked twice from Scaling Strategies, which has no old tool', async () => {
    const Address = () => {
      const { pathname, search } = useLocation();
      return <output data-testid="address">{pathname + search}</output>;
    };
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/systemdesign?section=Scaling%20Strategies']}>
        <ScalingStrategies />
        <Address />
      </MemoryRouter>
    );
    expect(
      screen.getByRole('link', { name: 'Open the scenario: The newsletter at noon' })
    ).toHaveAttribute('href', LINK);
    await user.click(screen.getByText('A traffic spike, step by step'));
    expect(screen.getByTestId('address')).toHaveTextContent(LINK);
    expect(screen.queryByText(/Interactive Scaling/)).toBeNull();
    expect(screen.getByText(/^Autoscaling adds servers by itself/)).toBeInTheDocument();
  });
});
