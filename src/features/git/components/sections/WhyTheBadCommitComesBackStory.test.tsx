import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import {
  SPLIT_FROM,
  STORY_PHONE_BLEED,
  labelPx,
} from '../../../../shared/components/viz/storyLayout';
import { STORY_BEATS } from '../../utils/whyTheBadCommitComesBackStory';
import HistoryManagement from './HistoryManagement';
import Visualization from './Visualization';
import WhyTheBadCommitComesBackStory from './WhyTheBadCommitComesBackStory';

const total = STORY_BEATS.length;
const drawing = () => screen.getByRole('img', { name: /^Why the bad commit comes back: / });
const viewer = () => document.querySelector<HTMLElement>('[data-viz-viewer]')!;
const next = () => screen.getByRole('button', { name: 'Next beat' });
const viewBox = () => {
  const [, , width, height] = drawing().getAttribute('viewBox')!.split(' ').map(Number);
  return { width, height };
};
const goTo = async (user: ReturnType<typeof userEvent.setup>, id: string) => {
  for (let i = STORY_BEATS.findIndex((b) => b.id === id); i > 0; i--) await user.click(next());
};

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

const originalMatchMedia = window.matchMedia;
afterEach(() => {
  window.matchMedia = originalMatchMedia;
});

describe('WhyTheBadCommitComesBackStory', () => {
  it('steps forward and back, with the buttons and the arrow keys', async () => {
    const user = userEvent.setup();
    render(<WhyTheBadCommitComesBackStory />, { wrapper: MemoryRouter });
    expect(screen.getByText(`Beat 1 / ${total}`)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Previous beat' })).toBeDisabled();

    await user.click(next());
    expect(screen.getByText(`Beat 2 / ${total}`)).toBeInTheDocument();
    screen.getByLabelText(/^Story: Why does the bad commit come back\?/).focus();
    for (let i = 0; i < total; i++) await user.keyboard('{ArrowRight}');
    expect(screen.getByText(`Beat ${total} / ${total}`)).toBeInTheDocument();
    expect(next()).toBeDisabled();
    await user.keyboard('{ArrowLeft}');
    expect(screen.getByText(`Beat ${total - 1} / ${total}`)).toBeInTheDocument();
  });

  it('names where main is in each row, and the rate', async () => {
    const user = userEvent.setup();
    const { container } = render(<WhyTheBadCommitComesBackStory />, { wrapper: MemoryRouter });
    await goTo(user, 'pull-keeps-it');
    expect(drawing()).toHaveAccessibleName(
      "Why the bad commit comes back: Ben's pull does not remove it. Your copy: main is at Add discount, rate = 0.10. The server: main is at Add discount, rate = 0.10. Ben's copy: main is at Add cart, rate = 10."
    );
    expect(container.querySelector('[data-actor]')).toHaveAttribute('data-actor', 'ben');
    expect(container.querySelector('[data-rate="ben"]')).toHaveTextContent(
      'discount.js: rate = 10'
    );
  });

  it('fades the bad commit in your row, and takes it out of the server’s row', async () => {
    const user = userEvent.setup();
    const { container } = render(<WhyTheBadCommitComesBackStory />, { wrapper: MemoryRouter });
    const commit = (id: string) => container.querySelector(`[data-commit="${id}"]`);
    await goTo(user, 'force-push');
    expect(commit('you.bad')).toHaveAttribute('data-state', 'reflog');
    expect(commit('you.bad')).toHaveTextContent('4a871da badChange ratein your reflog');
    expect(commit('server.bad')).not.toBeInTheDocument();
    expect(container.querySelector('[data-gone]')).toHaveAttribute('data-gone', 'server.bad');
    expect(commit('ben.bad')).toHaveAttribute('data-state', 'live');
  });

  it('points the transfer arrow at the row that changes', async () => {
    const user = userEvent.setup();
    const { container } = render(<WhyTheBadCommitComesBackStory />, { wrapper: MemoryRouter });
    const seen: string[] = [];
    for (const b of STORY_BEATS) {
      const line = container.querySelector('[data-transfer]');
      const crossed = container.querySelector('[data-rejected]') ? ' crossed' : '';
      seen.push(line ? `${line.getAttribute('data-transfer')}${crossed}` : '');
      if (b !== STORY_BEATS[total - 1]) await user.click(next());
    }
    expect(seen).toEqual([
      '',
      '',
      'down crossed',
      'down',
      '',
      'down',
      'up',
      'up',
      '',
      'down',
      'down',
    ]);
  });

  it('shows the key lines of Git’s output on every beat', async () => {
    const user = userEvent.setup();
    render(<WhyTheBadCommitComesBackStory />, { wrapper: MemoryRouter });
    for (const b of STORY_BEATS) {
      expect(screen.getByLabelText("Git's output, key lines").textContent).toBe(b.output);
      if (b !== STORY_BEATS[total - 1]) await user.click(next());
    }
  });

  it('draws 12-unit labels at 10px or more on both pages, and nothing smaller', async () => {
    const turn = mockScreen(false);
    const user = userEvent.setup();
    render(<WhyTheBadCommitComesBackStory />, { wrapper: MemoryRouter });
    const desktop = { view: viewBox(), inset: 2 };
    for (const page of [1024, 1280, SPLIT_FROM]) {
      expect(labelPx(page, desktop), `${page}`).toBeGreaterThanOrEqual(10);
      // Both pages have 24px more padding on each side.
      expect(labelPx(page, { ...desktop, inset: 2 + 48 }), `${page}`).toBeGreaterThanOrEqual(10);
    }
    turn(true);
    const phone = { view: viewBox(), inset: 2 };
    expect(labelPx(390, phone)).toBeGreaterThanOrEqual(10);
    expect(labelPx(360, phone)).toBeGreaterThanOrEqual(9.95);

    for (const b of STORY_BEATS) {
      expect(viewBox()).toEqual(phone.view);
      for (const text of drawing().querySelectorAll('text'))
        expect(Number(text.getAttribute('font-size')), text.textContent!).toBeGreaterThanOrEqual(
          12
        );
      if (b !== STORY_BEATS[total - 1]) await user.click(next());
    }
  });

  it('fills a phone’s width, and keeps the beat when the phone turns', async () => {
    const turn = mockScreen(true);
    const user = userEvent.setup();
    render(<WhyTheBadCommitComesBackStory />, { wrapper: MemoryRouter });
    expect(screen.getByLabelText(/^Story: /).className).toContain(STORY_PHONE_BLEED);
    expect(viewer().className).toContain('h-auto');
    expect(viewBox().width).toBe(410);

    await user.click(next());
    turn(false);
    expect(viewBox().width).toBe(640);
    expect(screen.getByText(`Beat 2 / ${total}`)).toBeInTheDocument();
    turn(true);
    expect(viewBox().width).toBe(410);
    expect(screen.getByText(`Beat 2 / ${total}`)).toBeInTheDocument();
  });
});

describe('the pages that show the story', () => {
  const link = () => screen.getByRole('link', { name: 'Ship a Feature' });
  const SCENARIO_URL = '/git?section=Visualization&scenario=ship-a-feature';

  it('is in the History Management section, where the five buttons still change the details', async () => {
    const user = userEvent.setup();
    render(<HistoryManagement />, { wrapper: MemoryRouter });
    expect(drawing()).toBeInTheDocument();
    expect(link()).toHaveAttribute('href', SCENARIO_URL);
    expect(screen.queryByRole('button', { name: /Advanced/ })).not.toBeInTheDocument();
    for (const name of [
      'Git Revert',
      'Interactive Rebase',
      'Cherry Pick',
      'Reflog Recovery',
      'Git Reset',
    ]) {
      await user.click(screen.getByRole('button', { name }));
      expect(screen.getByRole('heading', { name })).toBeInTheDocument();
    }
  });

  it('replaces the card on the Visualization page', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <Visualization />
      </MemoryRouter>
    );
    expect(screen.getByText('How to Use This Visualization')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^History Management/ }));
    expect(drawing()).toBeInTheDocument();
    expect(screen.queryByText('How to Use This Visualization')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Guide' })).not.toBeInTheDocument();
    expect(link()).toHaveAttribute('href', SCENARIO_URL);

    // The scenario opens at the top of this page, far above the link
    const original = Element.prototype.scrollIntoView;
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = function () {
      scroll(this);
    };
    try {
      await user.click(link());
      expect(scroll.mock.calls).toEqual([[screen.getByRole('region', { name: 'Scenario' })]]);
    } finally {
      Element.prototype.scrollIntoView = original;
    }
  });
});
