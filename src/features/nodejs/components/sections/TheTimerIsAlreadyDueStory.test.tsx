import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import TheTimerIsAlreadyDueStory from './TheTimerIsAlreadyDueStory';
import EventLoop from './EventLoop';
import { STORY_BEATS, STORY_CODE, idleNote } from '../../utils/theTimerIsAlreadyDueStory';
import {
  STORY_PHONE_BLEED,
  STORY_SPLIT,
  labelPx,
} from '../../../../shared/components/viz/storyLayout';

const COUNT = STORY_BEATS.length;
const next = () => fireEvent.click(screen.getByRole('button', { name: 'Next beat' }));
const toBeat = (n: number) => {
  for (let i = 1; i < n; i++) next();
};
const drawing = () => screen.getByRole('img', { name: /^Node event loop: / });
const viewBox = () => drawing().getAttribute('viewBox');
const drawn = (selector: string) => drawing().querySelector(selector);

const originalMatchMedia = window.matchMedia;
afterEach(() => {
  window.matchMedia = originalMatchMedia;
});

/** A screen the test can turn: only the phone query follows it. */
function mockScreen(phone: boolean, reducedMotion = false) {
  let matches = phone;
  const listeners = new Set<() => void>();
  window.matchMedia = vi.fn((query: string) => {
    const isPhoneQuery = query === '(max-width: 639px)';
    return {
      get matches() {
        return isPhoneQuery ? matches : reducedMotion && query.includes('reduced-motion');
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

describe('TheTimerIsAlreadyDueStory', () => {
  it('shows each beat with its line, its note under the code and its output', () => {
    render(<TheTimerIsAlreadyDueStory />);
    const lines = STORY_CODE.split('\n');
    const printed: string[] = [];
    STORY_BEATS.forEach((beat, i) => {
      expect(screen.getByText(`Beat ${i + 1} / ${COUNT}`)).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: beat.title })).toBeInTheDocument();
      const current = screen.getByLabelText('Story code').querySelector('[aria-current="step"]');
      expect(current!.querySelector('code')!.textContent).toBe(lines[beat.line - 1]);
      expect(screen.getByTestId('idle-note').textContent).toBe(idleNote(beat) ?? '');
      if (beat.prints) printed.push(beat.prints);
      const log = screen.queryByRole('list', { name: 'Console output so far' });
      expect(log ? within(log).getAllByRole('listitem') : []).toHaveLength(printed.length);
      expect(viewBox()).toBe('0 0 590 336');
      if (i < COUNT - 1) next();
    });
    expect(screen.getByRole('button', { name: 'Next beat' })).toBeDisabled();
  });

  it('is 2D only and has no Playground link', () => {
    render(<TheTimerIsAlreadyDueStory />);
    expect(screen.queryByRole('radio')).toBeNull();
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('marks the phase the loop is in, and says when it sleeps', () => {
    render(<TheTimerIsAlreadyDueStory />);
    expect(drawn('[data-viz-marker]')).toBeNull();
    expect(drawn('[data-viz-loop-state]')).toHaveTextContent('not started yet');
    expect(drawn('[data-viz-job]')).toHaveTextContent('pbkdf2');
    toBeat(3);
    expect(drawn('[data-viz-marker="poll"]')).toHaveTextContent('LOOP ASLEEP');
    next();
    expect(drawn('[data-viz-marker="poll"]')).toHaveTextContent('LOOP IS HERE');
    expect(drawn('[data-viz-running]')).toHaveTextContent('POLL');
    expect(drawn('[data-viz-region="pool"]')).toHaveTextContent('4 threads, 0 at work');
    toBeat(5);
    expect(drawn('[data-viz-marker="check"]')).toHaveTextContent('LOOP IS HERE');
    expect(drawn('[data-viz-running]')).toHaveTextContent('CHECK');
    toBeat(3);
    expect(drawn('[data-viz-marker]')).toBeNull();
    expect(drawn('[data-viz-loop-state]')).toHaveTextContent('ended');
  });

  it('keeps the timer in its place when it is due, with a tag and a solid outline', () => {
    render(<TheTimerIsAlreadyDueStory />);
    toBeat(5);
    const timer = () => drawn('[data-viz-entry="onTimeout"]')!;
    const place = timer().getAttribute('transform');
    expect(timer()).toHaveTextContent('timeout · 0 ms');
    expect(timer()).not.toHaveTextContent('DUE');
    expect(timer().querySelector('rect')).toHaveAttribute('stroke-dasharray');
    for (let i = 0; i < 3; i++) {
      next();
      expect(timer()).toHaveTextContent('DUE');
      expect(timer().querySelector('rect')).not.toHaveAttribute('stroke-dasharray');
      expect(timer().getAttribute('transform')).toBe(place);
    }
  });

  it('says in words what the drawing shows', () => {
    render(<TheTimerIsAlreadyDueStory />);
    toBeat(3);
    expect(drawing()).toHaveAccessibleName(
      'Node event loop: The loop sleeps in poll. No code is running. The loop is asleep in poll. The thread pool works on pbkdf2, then onHash'
    );
    toBeat(4);
    expect(drawing()).toHaveAccessibleName(
      /onHash\(\) is running\. The loop is in poll\. The pool has no job\. onPromise waits in the microtask queue\. onImmediate waits in check\. onTimeout waits in timers and is due$/
    );
  });

  it('has labels of 10px or more at every page width, and stands beside the code from 2xl', () => {
    const { container } = render(<TheTimerIsAlreadyDueStory />);
    const viewer = container.querySelector<HTMLElement>('[data-viz-viewer]')!;
    expect(viewer.parentElement!.className).toBe(STORY_SPLIT.viewer);
    // A 1px border, no padding and no fixed height: the width alone sizes the drawing.
    expect(viewer.className).not.toMatch(/(^| )(\w+:)?(p|h)-/);
    const phone = { view: { width: 410, height: 410 }, inset: 2 };
    const desktop = { view: { width: 590, height: 336 }, inset: 2 };
    for (const page of [360, 375, 390])
      expect(labelPx(page, phone), `${page}`).toBeGreaterThanOrEqual(10);
    for (const page of [1024, 1280, 1440, 1535, 1536, 1920])
      expect(labelPx(page, desktop), `${page}`).toBeGreaterThanOrEqual(10);
    // From sm to lg the page has no sidebar and takes 146px, which storyLayout does not model.
    for (const page of [640, 768, 1023])
      expect((12 * (page - 146 - 2)) / 590, `${page}`).toBeGreaterThanOrEqual(10);
  });

  it('draws in portrait on a phone at full width, and keeps the beat when the phone turns', () => {
    const turn = mockScreen(true);
    render(<TheTimerIsAlreadyDueStory />);
    expect(screen.getByLabelText(/story\. Use the left and right/).className).toContain(
      STORY_PHONE_BLEED
    );
    expect(viewBox()).toBe('0 0 410 410');
    toBeat(6);
    expect(viewBox()).toBe('0 0 410 410');
    turn(false);
    expect(viewBox()).toBe('0 0 590 336');
    expect(screen.getByText(`Beat 6 / ${COUNT}`)).toBeInTheDocument();
  });

  it('does not move or fade anything when motion is reduced', () => {
    mockScreen(false, true);
    render(<TheTimerIsAlreadyDueStory />);
    toBeat(5);
    expect(drawing().querySelector('.el-enter, .el-move')).toBeNull();
  });
});

describe('the Event Loop page of the Node.js module', () => {
  const page = () =>
    render(
      <MemoryRouter>
        <EventLoop />
      </MemoryRouter>
    );

  it('has the story first, then the takeaway, the warning and the table with its link', () => {
    const { container } = page();
    const text = container.textContent!;
    const order = [
      'Why does setImmediate still run first?',
      "Being due doesn't make a timer run. Its phase has to come.",
      "isn't guaranteed. The timer needs at least 1 ms.",
      'The event loop in a browser and in Node.js',
      'What the loop does while work is running',
      'The 6 Phases of the Event Loop',
    ].map((part) => text.indexOf(part));
    expect(order).not.toContain(-1);
    expect(order).toEqual([...order].sort((a, b) => a - b));

    const table = screen.getByRole('table', { name: /in a browser and in Node\.js/ });
    expect(within(table).getAllByRole('row')).toHaveLength(6);
    expect(within(table).getByRole('row', { name: /setImmediate/ })).toHaveTextContent(
      "Doesn't exist"
    );
    expect(
      screen.getByRole('link', {
        name: /See the browser's side in the JavaScript Event Loop story/,
      })
    ).toHaveAttribute('href', '/javascript?section=Event%20Loop%20%26%20Coordination');
  });

  it('keeps the phase cards, in the order of a round', () => {
    page();
    const cards = screen
      .getAllByRole('heading', { level: 3 })
      .map((h) => h.textContent!)
      .filter((title) => /^\d\. /.test(title));
    expect(cards).toEqual([
      '1. Pending Callbacks',
      '2. Idle / Prepare',
      '3. Poll',
      '4. Check',
      '5. Close Callbacks',
      '6. Timers',
    ]);
  });
});
