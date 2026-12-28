import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import WhichTwoToFreeStory from './WhichTwoToFreeStory';
import MemoryManagement from './MemoryManagement';
import AdvancedConcepts from './AdvancedConcepts';
import { STORY_BEATS, STORY_CODE, badgesOf, lineNote } from '../../utils/whichTwoToFreeStory';
import {
  STORY_PHONE_BLEED,
  STORY_SPLIT,
  labelPx,
} from '../../../../shared/components/viz/storyLayout';

const COUNT = STORY_BEATS.length;
const next = () => fireEvent.click(screen.getByRole('button', { name: 'Next beat' }));
const steps = (n: number) => {
  for (let i = 0; i < n; i++) next();
};
const drawing = () => screen.getByRole('img', { name: /^Stack and heap: / });
const VIEW_BOX = '0 0 444 504';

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
  return (to: boolean) =>
    act(() => {
      matches = to;
      listeners.forEach((listener) => listener());
    });
}

describe('WhichTwoToFreeStory', () => {
  it('shows each beat with its line, its note, its output, and the numbers and tags', () => {
    render(<WhichTwoToFreeStory />);
    const lines = STORY_CODE.split('\n');
    const printed: string[] = [];
    STORY_BEATS.forEach((beat, i) => {
      expect(screen.getByText(`Beat ${i + 1} / ${COUNT}`)).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: beat.title })).toBeInTheDocument();
      const current = screen.getByLabelText('Story code').querySelector('[aria-current="step"]');
      expect(current!.querySelector('code')!.textContent).toBe(lines[beat.line - 1]);
      expect(screen.getByTestId('line-note').textContent).toBe(lineNote(beat) ?? '');
      printed.push(...beat.prints);
      const log = screen.queryByRole('list', { name: 'Console output so far' });
      expect(log ? within(log).getAllByRole('listitem') : []).toHaveLength(printed.length);

      const expected = [...badgesOf(beat).values()].map(({ count, working, tag }) =>
        [tag, `count ${count}`, working === undefined ? undefined : `working ${working}`].filter(
          Boolean
        )
      );
      const drawn = [...drawing().querySelectorAll('[data-viz-badge]')].map((badge) =>
        [...badge.querySelectorAll('text')].map((t) => t.textContent)
      );
      expect(drawn, beat.id).toEqual(expected);
      expect(drawing()).not.toHaveTextContent(/MARKED|ROOT|RECLAIMED|#/);
      expect(drawing()).toHaveAttribute('viewBox', VIEW_BOX);
      if (i < COUNT - 1) next();
    });
    expect(screen.getByRole('button', { name: 'Next beat' })).toBeDisabled();
  });

  it('draws the two unreachable pages apart on the beat that finds them', () => {
    render(<WhichTwoToFreeStory />);
    steps(7);
    expect(drawing().querySelector('[data-viz-unreachable]')).toBeNull();
    next();
    expect(drawing().querySelectorAll('[data-viz-unreachable]')).toHaveLength(2);
    next();
    expect(drawing().querySelector('[data-viz-unreachable]')).toBeNull();
  });

  it('says in words what the drawing shows', () => {
    render(<WhichTwoToFreeStory />);
    steps(8);
    expect(drawing()).toHaveAccessibleName(
      'Stack and heap: Zero does not always mean unused. home links to about, count 1, working number 1, kept. about links to no page, count 1, working number 0, kept. draft links to note, count 1, working number 0, unreachable. note links to draft, count 1, working number 0, unreachable'
    );
  });

  it('is 2D only and has no Playground link', () => {
    render(<WhichTwoToFreeStory />);
    expect(screen.queryByRole('radio')).toBeNull();
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('has no text under 13 units, which is 10px or more at every page width', () => {
    const { container } = render(<WhichTwoToFreeStory />);
    for (const text of drawing().querySelectorAll('[font-size]'))
      expect(Number(text.getAttribute('font-size'))).toBeGreaterThanOrEqual(13);

    const viewer = container.querySelector<HTMLElement>('[data-viz-viewer]')!;
    expect(viewer.parentElement!.className).toBe(STORY_SPLIT.viewer);
    // A 1px border and no padding; from 500px on, the drawing doesn't grow any more.
    expect(viewer).toHaveClass('w-full', 'max-w-[500px]', 'mx-auto');
    const box = { view: { width: 444, height: 504 }, inset: 2 };
    for (const page of [360, 375, 390])
      expect(labelPx(page, box, 13), `${page}`).toBeGreaterThanOrEqual(10);
    const widest = (13 * (500 - 2)) / 444;
    for (const page of [1024, 1280, 1440, 1535, 1536, 1920])
      expect(labelPx(page, box, 13), `${page}`).toBeGreaterThan(widest);
    // From sm to lg the page has no sidebar and takes 146px, which storyLayout does not model.
    expect((13 * (640 - 146 - 2)) / 444).toBeGreaterThanOrEqual(10);
  });

  it('shows the same drawing on a phone, at full width, and keeps the beat when it turns', () => {
    const turn = mockScreen(true);
    render(<WhichTwoToFreeStory />);
    expect(screen.getByLabelText(/story\. Use the left and right/).className).toContain(
      STORY_PHONE_BLEED
    );
    expect(drawing()).toHaveAttribute('viewBox', VIEW_BOX);
    steps(3);
    turn(false);
    expect(drawing()).toHaveAttribute('viewBox', VIEW_BOX);
    expect(screen.getByText(`Beat 4 / ${COUNT}`)).toBeInTheDocument();
  });
});

describe('the pages around it', () => {
  it('Memory Management has the story first, then the takeaway and the link, and working tabs', () => {
    const { container } = render(<MemoryManagement />, { wrapper: MemoryRouter });
    const text = container.textContent!;
    const order = [
      'How does Python know which two to free?',
      'Python frees an object at once when its count reaches 0.',
      "It also runs by itself, at moments that depend on the Python version. The story shows CPython's default build.",
      "JavaScript's collector works the other way round.",
      'Memory Management in Practice',
    ].map((part) => text.indexOf(part));
    expect(order).not.toContain(-1);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(
      screen.getByRole('link', { name: 'See the JavaScript Garbage Collection story' })
    ).toHaveAttribute('href', '/javascript?section=Garbage%20Collection');
    // Across the full width: not in the two thirds beside the sidebar.
    expect(screen.getByLabelText(/Which two to free story/).closest('.lg\\:col-span-2')).toBeNull();
    expect(text).not.toMatch(/Interactive Memory Model|Counting Demo|Collection Simulation/);

    fireEvent.click(screen.getByRole('button', { name: 'gc Module' }));
    expect(container).toHaveTextContent('Controlling the Garbage Collector');
  });

  it('Advanced Concepts links to the story, and counts what is left', () => {
    render(<AdvancedConcepts />, { wrapper: MemoryRouter });
    expect(
      screen.getByRole('link', { name: 'See the story on the Memory Management page' })
    ).toHaveAttribute('href', '/python?section=Memory%20Management');
    expect(screen.getByText('24')).toBeInTheDocument();
    expect(screen.queryByText('25+')).toBeNull();
  });
});
