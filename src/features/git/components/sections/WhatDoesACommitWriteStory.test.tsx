import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import {
  SPLIT_FROM,
  STORY_PHONE_BLEED,
  labelPx,
} from '../../../../shared/components/viz/storyLayout';
import { STORY_BEATS } from '../../utils/whatDoesACommitWriteStory';
import ObjectModel from './ObjectModel';
import Visualization from './Visualization';
import WhatDoesACommitWriteStory from './WhatDoesACommitWriteStory';

const total = STORY_BEATS.length;
const drawing = () => screen.getByRole('img', { name: /^What a commit writes: / });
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

describe('WhatDoesACommitWriteStory', () => {
  it('steps forward and back, with the buttons and the arrow keys', async () => {
    const user = userEvent.setup();
    render(<WhatDoesACommitWriteStory />);
    expect(screen.getByText(`Beat 1 / ${total}`)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Previous beat' })).toBeDisabled();

    await user.click(next());
    expect(screen.getByText(`Beat 2 / ${total}`)).toBeInTheDocument();
    screen.getByLabelText(/^Story: What does a commit write\?/).focus();
    for (let i = 0; i < total; i++) await user.keyboard('{ArrowRight}');
    expect(screen.getByText(`Beat ${total} / ${total}`)).toBeInTheDocument();
    expect(next()).toBeDisabled();
    await user.keyboard('{ArrowLeft}');
    expect(screen.getByText(`Beat ${total - 1} / ${total}`)).toBeInTheDocument();
  });

  it('names the number of objects, the new ones and the reused ones', async () => {
    const user = userEvent.setup();
    const { container } = render(<WhatDoesACommitWriteStory />);
    expect(drawing()).toHaveAccessibleName(
      'What a commit writes: Two files, and nothing in Git yet. Objects stored by Git: 0.'
    );
    await goTo(user, 'new-ids-up-to-the-top');
    expect(drawing()).toHaveAccessibleName(
      'What a commit writes: A new id means a new tree. Objects stored by Git: 10. New: tree 16d7f4e, tree d7661ed, commit "second".'
    );
    expect(container.querySelectorAll('[data-object]')).toHaveLength(10);
    expect(container.querySelector('[data-object="top-tree-2"]')).toHaveTextContent(
      'tree d7661eddocs cda839asrc 16d7f4e'
    );
    await user.click(next());
    expect(drawing()).toHaveAccessibleName(/Reused: blob f82f58e, tree cda839a\.$/);
  });

  it('marks the lines that git show compares, on that beat only', async () => {
    const user = userEvent.setup();
    const { container } = render(<WhatDoesACommitWriteStory />);
    const blob = (id: string) => container.querySelector(`[data-object="${id}"]`);
    await goTo(user, 'first-commit-complete');
    expect(blob('app-blob-1')).toHaveTextContent('blob 4a35a8cname = "Ada"print(name)');
    await user.click(next());
    expect(blob('app-blob-1')).toHaveTextContent('blob 4a35a8c- name = "Ada"print(name)');
    expect(blob('app-blob-2')).toHaveTextContent('blob 8e96698+ name = "Sam"print(name)');
  });

  it('shows Git’s output on the four beats that print something', async () => {
    const user = userEvent.setup();
    render(<WhatDoesACommitWriteStory />);
    for (const b of STORY_BEATS) {
      const output = screen.queryByLabelText("Git's output");
      if (b.output) expect(output!.textContent).toContain(b.output);
      else expect(output).not.toBeInTheDocument();
      if (b !== STORY_BEATS[total - 1]) await user.click(next());
    }
    expect(screen.getByLabelText("Git's output")).toHaveTextContent(
      /^\(first: commit id, author, date, message\)/
    );
  });

  it('draws 12-unit labels at 10px or more on both pages, and nothing smaller', async () => {
    const turn = mockScreen(false);
    const user = userEvent.setup();
    render(<WhatDoesACommitWriteStory />);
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
    render(<WhatDoesACommitWriteStory />);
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
  it('is in the Object Model section, where the four buttons still change the details', async () => {
    const user = userEvent.setup();
    render(<ObjectModel />);
    expect(drawing()).toBeInTheDocument();
    for (const name of ['Tree', 'Commit', 'Tag', 'Blob']) {
      await user.click(screen.getByRole('button', { name: new RegExp(`^${name} Stores`) }));
      expect(screen.getByRole('heading', { name: `${name} Object` })).toBeInTheDocument();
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
    await user.click(screen.getByRole('button', { name: /^Object Model/ }));
    expect(drawing()).toBeInTheDocument();
    expect(screen.queryByText('How to Use This Visualization')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Guide' })).not.toBeInTheDocument();
  });
});
