import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import TheBoxIsEmptyStory from './TheBoxIsEmptyStory';
import Operators from './Operators';
import {
  STORY_BEATS,
  STORY_CODE,
  boxText,
  lineNote,
  runningSearches,
} from '../../utils/theBoxIsEmptyStory';
import { LAYOUTS } from '../visualizations/2d/theBoxIsEmptyGeometry';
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
const drawing = () => screen.getByRole('img', { name: /^Time lines: / });
const text = (key: string) => drawing().querySelector(`[data-viz-text="${key}"]`)?.textContent;

const originalMatchMedia = window.matchMedia;
afterEach(() => {
  window.matchMedia = originalMatchMedia;
});

const PHONE = '(max-width: 639px)';
const REDUCED = '(prefers-reduced-motion: reduce)';

/** A screen that answers one media query with yes, until the test turns it. */
function mockMedia(yes: string) {
  let matches = true;
  const listeners = new Set<() => void>();
  window.matchMedia = vi.fn(
    (query: string) =>
      ({
        get matches() {
          return query === yes && matches;
        },
        addEventListener: (_: string, listener: () => void) => {
          if (query === yes) listeners.add(listener);
        },
        removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
      }) as unknown as MediaQueryList
  );
  return (to: boolean) =>
    act(() => {
      matches = to;
      listeners.forEach((listener) => listener());
    });
}

describe('TheBoxIsEmptyStory', () => {
  it('shows each beat with its line, its note, its output, and the search box', () => {
    render(<TheBoxIsEmptyStory />);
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

      expect(drawing()).toHaveAttribute('viewBox', '0 0 590 348');
      expect(text('search-box')).toBe(`search box: '${boxText(beat)}'`);
      expect(text('open')).toBe('open');
      for (const search of ['search-rx', 'search-rxjs'] as const) {
        const running = runningSearches(beat).find((s) => s.id === search);
        const cut = beat.searches.find((s) => s.id === search)?.end?.reason === 'stopped';
        expect(text(`due-${search}`), beat.id).toBe(
          running ? `due at ${running.dueAt} ms` : undefined
        );
        expect(text(`stopped-${search}`), beat.id).toBe(cut ? 'stopped' : undefined);
      }
      if (i < COUNT - 1) next();
    });
    expect(screen.getByRole('button', { name: 'Next beat' })).toBeDisabled();
  });

  it('writes why filter stopped a text, in two rows', () => {
    render(<TheBoxIsEmptyStory />);
    steps(8);
    expect([0, 1].map((row) => text(`reason-100-${row}`))).toEqual(['1 character,', 'stopped']);
    expect([0, 1].map((row) => text(`reason-600-${row}`))).toEqual(['0 characters,', 'stopped']);
  });

  it('says in words what the drawing shows', () => {
    render(<TheBoxIsEmptyStory />);
    steps(8);
    expect(drawing()).toHaveAccessibleName(
      'Time lines: The box is cleared, the search runs on. 600 ms. The search box holds nothing. filter stopped the text at 100 ms: 1 character. filter stopped the text at 600 ms: 0 characters. The search for rx was stopped at 400 ms. The search for rxjs runs and is due at 700 ms. The output is empty and open'
    );
    next();
    expect(drawing().getAttribute('aria-label')).toMatch(
      /The search for rxjs was answered at 700 ms\. The output has 'answer for rxjs' and is open$/
    );
  });

  it('is 2D only and has no Playground link', () => {
    render(<TheBoxIsEmptyStory />);
    expect(screen.queryByRole('radio')).toBeNull();
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('draws its 12-unit labels at 10px or more at every page width', () => {
    const { container } = render(<TheBoxIsEmptyStory />);
    for (const label of drawing().querySelectorAll('text'))
      expect(label.getAttribute('font-size')).toBe('12');
    const viewer = container.querySelector<HTMLElement>('[data-viz-viewer]')!;
    expect(viewer.parentElement!.className).toBe(STORY_SPLIT.viewer);
    expect(viewer).toHaveClass('w-full', 'border');
    expect(viewer.className).not.toMatch(/\bh-/);

    for (const page of [360, 375, 390, 430])
      expect(labelPx(page, { view: LAYOUTS.phone, inset: 2 }), `${page}`).toBeGreaterThanOrEqual(
        10
      );
    for (const page of [1024, 1280, 1440, 1535, 1536, 1920])
      expect(labelPx(page, { view: LAYOUTS.desktop, inset: 2 }), `${page}`).toBeGreaterThanOrEqual(
        10
      );
    // From sm to lg the page has no sidebar and takes 146px, which storyLayout does not model.
    expect((12 * (640 - 146 - 2)) / LAYOUTS.desktop.width).toBeGreaterThanOrEqual(10);
  });

  it('has its own drawing for a phone, at full width, and keeps the beat when it turns', () => {
    const turn = mockMedia(PHONE);
    render(<TheBoxIsEmptyStory />);
    expect(screen.getByLabelText(/story\. Use the left and right/).className).toContain(
      STORY_PHONE_BLEED
    );
    for (let i = 0; i < COUNT; i++) {
      expect(drawing()).toHaveAttribute('viewBox', '0 0 410 388');
      if (i < COUNT - 1) next();
    }
    turn(false);
    expect(drawing()).toHaveAttribute('viewBox', '0 0 590 348');
    expect(screen.getByText(`Beat ${COUNT} / ${COUNT}`)).toBeInTheDocument();
  });

  it('neither fades nor moves when the learner prefers reduced motion', () => {
    const moving = () => drawing().querySelectorAll('.tb-enter, .tb-time');
    const { unmount } = render(<TheBoxIsEmptyStory />);
    steps(7);
    expect(moving().length).toBeGreaterThan(0);
    unmount();

    mockMedia(REDUCED);
    render(<TheBoxIsEmptyStory />);
    steps(7);
    expect(moving()).toHaveLength(0);
  });
});

describe('the Operators page around it', () => {
  it('has the takeaway, the corrected lines, both texts and the link, then the cards', () => {
    const { container } = render(<Operators />, { wrapper: MemoryRouter });
    const page = container.textContent!;
    const order = [
      'What Are Operators?',
      'The box is empty. Why does an answer still come?',
      'switchMap stops the old search only when a new value reaches it. A value that filter stops never gets there. So let the empty text through, and answer it inside switchMap.',
      'switchMap((term) => (term.length < 2 ? of([]) : search(term))),',
      'The program prints [], search rx, stopped rx, search rxjs, stopped rxjs, [].',
      'A request made with a plain fetch() runs to its end',
      "It doesn't have switchMap.",
      'Operator Categories',
    ].map((part) => page.indexOf(part));
    expect(order).not.toContain(-1);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(screen.getByRole('link', { name: 'Open the marble diagram tool' })).toHaveAttribute(
      'href',
      '/rxjs?section=Visualization%20Tool'
    );
    expect(page).not.toContain('Interactive Operators Visualization');
    for (const tab of ['Filtering', 'Combination', 'Utility', 'Conditional'])
      fireEvent.click(screen.getByRole('button', { name: new RegExp(tab) }));
    expect(container).toHaveTextContent('defaultIfEmpty');
  });
});
