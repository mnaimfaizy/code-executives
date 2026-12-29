import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';

const motion = vi.hoisted(() => ({ reduced: true }));
vi.mock('../../../../shared/hooks/useReducedMotion', () => ({
  useReducedMotion: () => motion.reduced,
  default: () => motion.reduced,
}));

import TwoSalesOneStockScenario from './TwoSalesOneStockScenario';
import { CONFLICT, allPickSets, routeFor } from '../../utils/twoSalesOneStockScenario';
import { STORY_PHONE_BLEED } from '../../../../shared/components/viz/storyLayout';
import { PHONE_QUERY } from '../../../../shared/hooks/usePhoneScreen';

const plain = (text: string) => text.replaceAll('`', '');
const next = () => fireEvent.click(screen.getByRole('button', { name: 'Next beat' }));
const choice = () => screen.queryByRole('group', { name: 'Choice point' });
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const drawing = () => screen.getByRole('img', { name: /^Two workers and PostgreSQL: / });
const stateOf = (worker: string) =>
  drawing().querySelector<SVGElement>(`[data-region="${worker}"]`)!.dataset.state;
const current = () =>
  screen
    .getByRole('list', { name: 'Transcript' })
    .querySelectorAll<HTMLElement>('li[aria-current="step"]');

/** Steps through a route, taking its picks, and calls `visit` on each beat. */
const walk = (picks: string[], visit?: (index: number) => void) => {
  const route = routeFor(picks);
  const left = [...picks];
  route.forEach((beat, i) => {
    visit?.(i);
    if (i === route.length - 1) return;
    if (beat.choice) {
      const pick = left.shift();
      press(beat.choice.options.find((option) => option.id === pick)!.label);
    } else next();
  });
};
const TAKEAWAY = /^A transaction alone does not protect a number/;

beforeEach(() => {
  motion.reduced = true;
});

describe('TwoSalesOneStockScenario', () => {
  it.each(allPickSets().map((picks) => [picks.join(' > '), picks] as const))(
    'plays the route %s, and shows the text below it only at the end',
    (_, picks) => {
      render(<TwoSalesOneStockScenario />);
      const route = routeFor(picks);
      walk(picks, (i) => {
        const beat = route[i];
        expect(screen.getByRole('heading', { level: 4 })).toHaveTextContent(beat.title);
        expect(
          screen.getByText(
            (_t, el) => el?.tagName === 'P' && el.textContent === plain(beat.caption)
          )
        ).toBeInTheDocument();
        expect(stateOf('w1')).toBe(beat.workers.w1.state);
        expect(stateOf('w2')).toBe(beat.workers.w2.state);
        const own = beat.events.length + Number(!!beat.action) + Number(!!beat.startsAgain);
        expect(current()).toHaveLength(own);
        expect(screen.queryByText(TAKEAWAY) !== null).toBe(i === route.length - 1);
      });
      expect(screen.getByRole('group', { name: 'Outcome' })).toHaveTextContent(
        plain(route[route.length - 1].outcome!)
      );
      expect(screen.queryByText('Outcome: the result is wrong') !== null).toBe(
        route[route.length - 1].stock.committed !== 5
      );
    }
  );

  it('shows SQL without a shell prompt, and the error as psql prints it', () => {
    render(<TwoSalesOneStockScenario />);
    walk(['repeatable-read', 'whole-sale'], (i) => {
      if (routeFor(['repeatable-read'])[i]?.id !== 'rr-error') return;
      const [commit, late] = current();
      expect(commit).toHaveTextContent('COMMIT');
      expect(late).toHaveTextContent('Reply to the waiting UPDATE');
      expect(late.querySelector('pre')!.textContent).toBe(CONFLICT);
    });
    const transcript = screen.getByRole('list', { name: 'Transcript' });
    expect(transcript.textContent).not.toContain('$');
    expect(within(transcript).getByText('Stock set back to 10')).toBeInTheDocument();
  });

  it('goes back to the last choice, or to the first one after two', () => {
    render(<TwoSalesOneStockScenario />);
    walk(['repeatable-read', 'last-statement']);
    press('Try the other path');
    expect(choice()).toHaveTextContent('What should the application repeat?');
    press('The whole sale, starting with the SELECT');
    next();
    next();
    press('Go back to the first choice');
    expect(choice()).toHaveTextContent('What should the team change?');
    press('The read: keep the default level and use SELECT ... FOR UPDATE');
    for (let i = 0; i < 4; i++) next();
    expect(screen.getByRole('group', { name: 'Outcome' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Go back to the first choice' })).toBeNull();
  });

  it('marks a waiting worker by word, by outline and by an arrow', () => {
    render(<TwoSalesOneStockScenario />);
    for (let i = 0; i < 4; i++) next();
    const worker = drawing().querySelector('[data-region="w2"]')!;
    expect(worker).toHaveTextContent('waiting');
    expect(worker.querySelector('rect[stroke-dasharray]')).not.toBeNull();
    expect(drawing().querySelector('[data-waits="w2"]')).not.toBeNull();
    const label = drawing().getAttribute('aria-label')!;
    expect(label).toContain(
      'Worker 2: waiting at Read Committed, holds 8 (10 - 2), last reply: no reply yet.'
    );
    expect(label).toContain('Committed stock: 10. Not committed: 7, by worker 1.');
    expect(label).toContain('The row is locked by worker 1.');
  });

  it('is 2D only, and has no motion with reduced motion', () => {
    render(<TwoSalesOneStockScenario />);
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
    expect(drawing().querySelectorAll('.tso-focus')).toHaveLength(0);
  });
});

describe('TwoSalesOneStockScenario on a phone', () => {
  const original = window.matchMedia;
  afterEach(() => {
    window.matchMedia = original;
  });

  it('takes the full width, and keeps one drawing size with no text under 12 units', () => {
    window.matchMedia = vi.fn(
      (query: string) =>
        ({
          matches: query === PHONE_QUERY,
          addEventListener: () => undefined,
          removeEventListener: () => undefined,
        }) as unknown as MediaQueryList
    );
    render(<TwoSalesOneStockScenario />);
    expect(screen.getByLabelText(/scenario\. Use the left and right/).className).toContain(
      STORY_PHONE_BLEED
    );
    walk(['for-update'], () => {
      expect(drawing()).toHaveAttribute('viewBox', '0 0 410 348');
      for (const text of drawing().querySelectorAll('text'))
        expect(Number(text.getAttribute('font-size'))).toBeGreaterThanOrEqual(12);
    });
  });
});
