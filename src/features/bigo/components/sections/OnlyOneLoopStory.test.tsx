import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';

const motion = vi.hoisted(() => ({ reduced: false }));
vi.mock('../../../../shared/hooks/useReducedMotion', () => ({
  useReducedMotion: () => motion.reduced,
  default: () => motion.reduced,
}));

import OnlyOneLoopStory from './OnlyOneLoopStory';
import { STORY_PHONE_BLEED, STORY_SPLIT } from '../../../../shared/components/viz/storyLayout';
import { PHONE_QUERY } from '../../../../shared/hooks/usePhoneScreen';
import { exerciseCards } from '../../../playground/exercises/catalog';
import { STORY_BEATS, STORY_CODE, counterText, tableRows } from '../../utils/onlyOneLoopStory';

const COUNT = STORY_BEATS.length;
const LINES = STORY_CODE.split('\n');
const plain = (text: string) => text.replaceAll('`', '');
const next = () => fireEvent.click(screen.getByRole('button', { name: 'Next beat' }));
const stepTo = (id: string) => {
  const at = STORY_BEATS.findIndex((beat) => beat.id === id);
  for (let i = 0; i < at; i++) next();
};
const drawing = () => screen.getByRole('img', { name: /^Names and comparisons: / });
const all = (selector: string) => [...drawing().querySelectorAll<SVGElement>(selector)];
const cells = (kind: string) => all(`[data-cell^="${kind}"]`);

beforeEach(() => {
  motion.reduced = true;
});

describe('OnlyOneLoopStory', () => {
  it('draws every beat as the model has it, with its code, its caption and its note', () => {
    render(<OnlyOneLoopStory />);
    STORY_BEATS.forEach((beat, i) => {
      expect(screen.getByText(`Beat ${i + 1} / ${COUNT}`)).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent(beat.title);
      // Without the backticks: they mark code
      expect(screen.getByTestId('story-caption').textContent).toBe(plain(beat.caption));
      if (beat.lineNote) expect(screen.getByTestId('line-note')).toHaveTextContent(beat.lineNote);
      else expect(screen.queryByTestId('line-note')).toBeNull();

      expect(cells('cmp-').map((cell) => cell.dataset.cell)).toEqual(
        (beat.comparisons ?? []).map((c) => `cmp-${c.row}-${c.with}`)
      );
      expect(cells('look-')).toHaveLength(beat.lookups?.length ?? 0);
      expect(cells('seen').map((cell) => cell.textContent)).toEqual(beat.seen ?? []);
      expect(all('[data-counter]').map((counter) => counter.textContent)).toEqual([
        counterText(beat.comparisons),
        counterText(beat.lookups),
      ]);
      expect(all('[data-pointer]').map((p) => Number(p.dataset.pointer))).toEqual(
        beat.current === null ? [] : [beat.current]
      );
      expect(
        [...all('[data-focused="true"]'), ...all('[data-ring]')]
          .map((element) => element.dataset.cell ?? element.dataset.ring)
          .sort()
      ).toEqual([...beat.focus].sort());

      const current = screen.getByLabelText('Story code').querySelectorAll('[aria-current="step"]');
      expect(current).toHaveLength(1);
      expect(current[0].querySelector('code')!.textContent).toBe(LINES[beat.line - 1]);
      if (i < COUNT - 1) next();
    });
  });

  it('writes signs only for four names, and says a match in a word', () => {
    render(<OnlyOneLoopStory />);
    stepTo('set-four');
    expect(cells('cmp-').map((cell) => cell.textContent)).toEqual(Array(6).fill('≠'));
    expect(cells('look-').map((cell) => cell.textContent)).toEqual(Array(4).fill('no'));
    next();
    next();
    expect([...cells('cmp-'), ...cells('look-')].some((cell) => cell.textContent)).toBe(false);
    for (let i = 0; i < 3; i++) next();
    expect(cells('cmp-').map((cell) => cell.textContent)).toEqual(['=']);
    expect(cells('look-').map((cell) => cell.textContent)).toEqual(['no', 'yes']);
  });

  it('makes only the boxes of the other function paler, never a text', () => {
    render(<OnlyOneLoopStory />);
    stepTo('set-four');
    const pale = all('[data-pale="true"]');
    expect(pale.map((cell) => cell.dataset.cell)).toEqual(
      cells('cmp-').map((cell) => cell.dataset.cell)
    );
    for (const cell of pale) {
      expect(cell.querySelector('rect')).toHaveAttribute('opacity');
      expect(cell.querySelector('text')).not.toHaveAttribute('opacity');
      expect(cell).not.toHaveAttribute('opacity');
    }
  });

  it('says in words what the drawing shows', () => {
    render(<OnlyOneLoopStory />);
    const label = () => drawing().getAttribute('aria-label')!;
    expect(label()).toContain('No code is running. Names: Ana, Ben, Cleo, Dan.');
    expect(label()).toContain('Comparisons: not run on this list yet.');
    stepTo('dan');
    expect(label()).toContain('Running: hasRepeatArray. Current name: Dan, number 4 of 4.');
    expect(label()).toContain('seen is a list: Ana, Ben, Cleo. Comparisons: 6.');
    for (let i = 4; i < 9; i++) next();
    expect(label()).toContain('Comparisons: 28. Lookups: 8.');
    for (const { cells: row } of tableRows(STORY_BEATS[9]))
      for (const cell of row) expect(label()).toContain(cell);
  });

  it('has the code and the caption before the drawing, as the shared split puts them', () => {
    render(<OnlyOneLoopStory />);
    const order = [
      screen.getByLabelText('Story code'),
      screen.getByTestId('story-caption'),
      drawing(),
      screen.getByRole('button', { name: 'Next beat' }),
    ];
    order.slice(1).forEach((element, i) => {
      const follows = order[i].compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING;
      expect(follows, `${i}`).toBeTruthy();
    });
    expect(drawing().closest('[data-viz-viewer]')!.parentElement!.className).toBe(
      STORY_SPLIT.viewer
    );
  });

  it('ends with the takeaway, the Playground and the exercise', () => {
    render(<OnlyOneLoopStory />);
    expect(screen.getByText(/^Count the work, not the/)).toHaveTextContent(
      'Count the work, not the for loops. includes goes through the list, so one loop with includes inside is O(n²) in the worst case. The same loop with a Set is O(n) on average.'
    );
    expect(screen.getByText(/^A lookup in a Set is fast on average, not always\./)).toBeVisible();
    const playground = screen.getByTestId('try-in-playground');
    expect(playground).toHaveTextContent('It works with up to 34 names.');
    expect(within(playground).getByRole('link')).toHaveAttribute(
      'href',
      '/playground?example=only-one-loop-story&lens=stack-heap'
    );
    const exercise = exerciseCards().find((card) => card.id === 'contains-duplicate')!;
    expect(
      screen.getByRole('link', { name: /Practice in the Playground: Contains Duplicate/ })
    ).toHaveAttribute('href', exercise.href);
  });

  it('fades new boxes in row by row, and not with reduced motion', () => {
    motion.reduced = false;
    const { unmount } = render(<OnlyOneLoopStory />);
    stepTo('eight-names');
    const delays = cells('cmp-').map((cell) => parseInt(cell.style.animationDelay));
    expect(delays).toEqual([...delays].sort((a, b) => a - b));
    expect(Math.max(...delays)).toBeLessThanOrEqual(500);
    unmount();
    motion.reduced = true;
    render(<OnlyOneLoopStory />);
    stepTo('eight-names');
    expect(all('.ool-enter')).toHaveLength(0);
  });
});

describe('OnlyOneLoopStory on a phone', () => {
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
    render(<OnlyOneLoopStory />);
    expect(screen.getByLabelText(/story\. Use the left and right/).className).toContain(
      STORY_PHONE_BLEED
    );
    for (let i = 0; i < COUNT; i++) {
      expect(drawing()).toHaveAttribute('viewBox', '0 0 410 460');
      for (const text of all('text'))
        expect(Number(text.getAttribute('font-size'))).toBeGreaterThanOrEqual(12);
      if (i < COUNT - 1) next();
    }
  });
});
