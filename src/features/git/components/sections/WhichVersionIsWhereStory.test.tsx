import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import {
  SPLIT_FROM,
  STORY_PHONE_BLEED,
  labelPx,
} from '../../../../shared/components/viz/storyLayout';
import { STORY_BEATS } from '../../utils/whichVersionIsWhereStory';
import ThreeTreeModel from './ThreeTreeModel';
import Visualization from './Visualization';
import WhichVersionIsWhereStory from './WhichVersionIsWhereStory';

const total = STORY_BEATS.length;
const drawing = () => screen.getByRole('img', { name: /^Which version is where: / });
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

describe('WhichVersionIsWhereStory', () => {
  it('steps forward and back, with the buttons and the arrow keys', async () => {
    const user = userEvent.setup();
    render(<WhichVersionIsWhereStory />);
    expect(screen.getByText(`Beat 1 / ${total}`)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Previous beat' })).toBeDisabled();

    await user.click(next());
    expect(screen.getByText(`Beat 2 / ${total}`)).toBeInTheDocument();
    screen.getByLabelText(/^Story: Which version is where\?/).focus();
    for (let i = 0; i < total; i++) await user.keyboard('{ArrowRight}');
    expect(screen.getByText(`Beat ${total} / ${total}`)).toBeInTheDocument();
    expect(next()).toBeDisabled();
    await user.keyboard('{ArrowLeft}');
    expect(screen.getByText(`Beat ${total - 1} / ${total}`)).toBeInTheDocument();
  });

  it('names the version in each place, and draws it there', async () => {
    const user = userEvent.setup();
    const { container } = render(<WhichVersionIsWhereStory />);
    await goTo(user, 'edit-again');
    expect(drawing()).toHaveAccessibleName(
      'Which version is where: Three places, three versions. Your file: version 3. Staging area: version 2. Last commit: version 1.'
    );
    const card = (place: string) => container.querySelector(`[data-card="${place}"]`);
    expect(card('file')).toHaveTextContent('version 3timeout: 30');
    expect(card('staged')).toHaveTextContent('version 2timeout: 20');
    expect(card('commit')).toHaveTextContent('version 1timeout: 10');
  });

  it('keeps the source card on a copy, and shows one labelled arrow', async () => {
    const user = userEvent.setup();
    const { container } = render(<WhichVersionIsWhereStory />);
    await goTo(user, 'restore-from-staged');
    expect(container.querySelectorAll('[data-copy]')).toHaveLength(1);
    expect(container.querySelector('[data-copy="staged-file"]')).toBeInTheDocument();
    expect(container.querySelector('[data-card="staged"]')).toHaveTextContent('version 3');
    expect(container.querySelector('[data-card="file"]')).toHaveTextContent('version 3');
    expect(container.querySelector('[data-replaced]')).toHaveTextContent('version 4');
    expect(container.querySelector('[data-note="file"]')).toHaveTextContent('version 4is gone');
  });

  it('shows Git’s output on beat 6 only', async () => {
    const user = userEvent.setup();
    render(<WhichVersionIsWhereStory />);
    for (const b of STORY_BEATS) {
      const output = screen.queryByLabelText("Git's output");
      if (b.id === 'staging-not-empty') expect(output).toHaveTextContent('timeout: 20');
      else expect(output).not.toBeInTheDocument();
      if (b !== STORY_BEATS[total - 1]) await user.click(next());
    }
  });

  it('draws 12-unit labels at 10px or more on both pages, and nothing smaller', async () => {
    const turn = mockScreen(false);
    const user = userEvent.setup();
    render(<WhichVersionIsWhereStory />);
    const desktop = { view: viewBox(), inset: 2 };
    for (const page of [1024, 1280, SPLIT_FROM]) {
      expect(labelPx(page, desktop), `${page}`).toBeGreaterThanOrEqual(10);
      // The Visualization page has 24px more padding on each side.
      expect(labelPx(page, { ...desktop, inset: 2 + 48 }), `${page}`).toBeGreaterThanOrEqual(10);
    }
    turn(true);
    const phone = { view: viewBox(), inset: 2 };
    expect(labelPx(390, phone)).toBeGreaterThanOrEqual(10);
    expect(labelPx(360, phone)).toBeGreaterThanOrEqual(9);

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
    render(<WhichVersionIsWhereStory />);
    expect(screen.getByLabelText(/^Story: /).className).toContain(STORY_PHONE_BLEED);
    expect(viewer().className).toContain('h-auto');
    expect(viewBox().width).toBe(444);

    await user.click(next());
    turn(false);
    expect(viewBox().width).toBe(640);
    expect(screen.getByText(`Beat 2 / ${total}`)).toBeInTheDocument();
    turn(true);
    expect(viewBox().width).toBe(444);
    expect(screen.getByText(`Beat 2 / ${total}`)).toBeInTheDocument();
  });
});

describe('the pages that show the story', () => {
  it('is in the Three-Tree Model section', () => {
    render(<ThreeTreeModel />);
    expect(drawing()).toBeInTheDocument();
  });

  it('replaces the card on the Visualization page', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <Visualization />
      </MemoryRouter>
    );
    expect(screen.getByText('How to Use This Visualization')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Three Tree Model/ }));
    expect(drawing()).toBeInTheDocument();
    expect(screen.queryByText('How to Use This Visualization')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Guide' })).not.toBeInTheDocument();
  });
});
