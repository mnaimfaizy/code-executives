import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';

const motion = vi.hoisted(() => ({ reduced: false }));
vi.mock('../../../../shared/hooks/useReducedMotion', () => ({
  useReducedMotion: () => motion.reduced,
  default: () => motion.reduced,
}));

import WhichLinksChangeStory from './WhichLinksChangeStory';
import { IN_BETWEEN_MS } from '../visualizations/2d/shared/useInBetween';
import { STORY_BEATS, STORY_CODE, changeText, excerptFor } from '../../utils/whichLinksChangeStory';
import { STORY_PHONE_BLEED } from '../../../../shared/components/viz/storyLayout';
import { PHONE_QUERY } from '../../../../shared/hooks/usePhoneScreen';

const LINES = STORY_CODE.split('\n');
const COUNT = STORY_BEATS.length;
const plain = (text: string) => text.replaceAll('`', '');
const next = () => fireEvent.click(screen.getByRole('button', { name: 'Next beat' }));
const previous = () => fireEvent.click(screen.getByRole('button', { name: 'Previous beat' }));
const at = (id: string) => STORY_BEATS.findIndex((beat) => beat.id === id);
const stepTo = (id: string) => {
  for (let i = 0; i < at(id); i++) next();
};
const drawing = () => screen.getByRole('img', { name: /^Binary search tree: / });
const all = (selector: string) => [...drawing().querySelectorAll<SVGElement>(selector)];
const rowOf = (key: number) => all(`[data-node="${key}"]`)[0]?.dataset.row;

beforeEach(() => {
  motion.reduced = true;
});

describe('WhichLinksChangeStory', () => {
  it('draws every beat as the model has it', () => {
    render(<WhichLinksChangeStory />);
    STORY_BEATS.forEach((beat, i) => {
      expect(screen.getByText(`Beat ${i + 1} / ${COUNT}`)).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 4 })).toHaveTextContent(plain(beat.title));
      expect(screen.getByTestId('story-caption')).toHaveTextContent(plain(beat.caption));

      expect(all('[data-node]').map((n) => [n.dataset.node, n.dataset.row])).toEqual(
        beat.nodes.map((n) => [`${n.key}`, `${n.row}`])
      );
      const inPlace = beat.nodes.filter((n) => n.row !== 'aside');
      const slots = inPlace.flatMap((n) => [
        [`${n.key}.left`, n.left] as const,
        [`${n.key}.right`, n.right] as const,
      ]);
      expect(
        all('[data-link]')
          .map((l) => l.dataset.link)
          .sort()
      ).toEqual(['root', ...slots.filter(([, to]) => to !== null).map(([id]) => id)].sort());
      for (const [id, to] of slots)
        if (to === null) expect(all(`[data-slot="${id}"]`)[0]).toHaveTextContent('null');

      const change = changeText(i);
      expect(all('[data-text="change"]').map((t) => t.textContent)).toEqual(change ? [change] : []);
      expect(all('[data-text="call"]').map((t) => t.textContent)).toEqual(
        beat.call ? [beat.call] : []
      );
      expect(all('[data-variable]').map((v) => [v.dataset.variable, v.dataset.on])).toEqual(
        Object.entries(beat.variables)
          .filter(([, key]) => key !== null)
          .map(([name, key]) => [name, `${key}`])
      );
      if (i < COUNT - 1) next();
    });
  });

  it('shows the part of the program that is running, with the program’s line numbers', () => {
    render(<WhichLinksChangeStory />);
    STORY_BEATS.forEach((beat, i) => {
      const { from, to } = excerptFor(beat);
      const panel = screen.getByLabelText('Story code');
      expect([...panel.children]).toHaveLength(to - from + 1);
      const current = panel.querySelectorAll('[aria-current="step"]');
      expect(current).toHaveLength(1);
      expect(current[0]).toHaveTextContent(String(beat.line));
      expect(current[0].querySelector('code')!.textContent).toBe(LINES[beat.line - 1]);
      expect(screen.getByTestId('excerpt')).toHaveTextContent(`lines ${from} to ${to} of 49`);
      if (beat.call) expect(screen.getByTestId('excerpt')).toHaveTextContent(beat.call);
      if (i < COUNT - 1) next();
    });
  });

  it('marks a changed link with a thicker arrow and the change line, not by colour alone', () => {
    render(<WhichLinksChangeStory />);
    stepTo('successor-leaves');
    const widths = Object.fromEntries(
      all('[data-link]').map((l) => [l.dataset.link, Number(l.dataset.width)])
    );
    const { '60.left': changed, ...others } = widths;
    for (const width of Object.values(others)) expect(changed).toBeGreaterThan(width);
    expect(screen.getByText('60.left: 50 → 55')).toBeInTheDocument();
    expect(screen.getByText('not linked for now')).toBeInTheDocument();
    expect(screen.getByText('Nodes move after the last link has changed.')).toBeInTheDocument();
  });

  it('shows the deleted node’s old links as text, in a dashed box', () => {
    render(<WhichLinksChangeStory />);
    stepTo('root-to-successor');
    const [deleted] = all('[data-row="aside"]');
    expect(deleted.dataset.node).toBe('40');
    expect(deleted).toHaveTextContent('→ 30');
    expect(deleted).toHaveTextContent('→ 60');
    expect(deleted.querySelector('rect[stroke-dasharray]')).not.toBeNull();
    expect(screen.getByText('not in the tree')).toBeInTheDocument();
  });

  it('says in words what the drawing shows', () => {
    render(<WhichLinksChangeStory />);
    stepTo('delete-one-child');
    const label = drawing().getAttribute('aria-label')!;
    expect(label).toContain('root links to 40.');
    expect(label).toContain('40: left 30, right 60.');
    expect(label).toContain('20: left null, right 30, not in the tree.');
    expect(label).toContain('Changed: 40.left: 20 to 30.');
  });

  it('is 2D only', () => {
    render(<WhichLinksChangeStory />);
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
  });

  it('ends with the takeaway, AVL Trees and the Playground', () => {
    const { container } = render(<WhichLinksChangeStory />);
    expect(screen.getByText(/changes one existing link\. Deleting a node with two/)).toBeVisible();
    expect(screen.getByRole('link', { name: 'AVL Trees' })).toHaveAttribute(
      'href',
      '/datastructures?section=AVL%20Trees'
    );
    expect(screen.getByRole('link', { name: /Try it in the Playground/ })).toHaveAttribute(
      'href',
      '/playground?example=which-links-change-story&lens=stack-heap'
    );
    expect(container.textContent).not.toContain('`');
  });
});

describe('the order of the motion', () => {
  beforeEach(() => {
    motion.reduced = false;
    vi.useFakeTimers();
  });
  afterEach(() => vi.useRealTimers());
  const wait = () => act(() => vi.advanceTimersByTime(IN_BETWEEN_MS));

  it('changes the link first, and moves the nodes after it', () => {
    render(<WhichLinksChangeStory />);
    stepTo('delete-one-child');
    expect(rowOf(30)).toBe('2');
    expect(rowOf(20)).toBe('1');
    expect(screen.getByText('40.left: 20 → 30')).toBeInTheDocument();
    wait();
    expect(rowOf(30)).toBe('1');
    expect(rowOf(20)).toBe('aside');
  });

  it('shows the end state at once on a step back, and when a quick step cuts the motion short', () => {
    render(<WhichLinksChangeStory />);
    stepTo('delete-one-child');
    next();
    expect(rowOf(30)).toBe('1');
    previous();
    expect(rowOf(30)).toBe('1');
    expect(rowOf(20)).toBe('aside');
  });

  it('has no motion at all with reduced motion', () => {
    motion.reduced = true;
    render(<WhichLinksChangeStory />);
    stepTo('delete-one-child');
    expect(rowOf(30)).toBe('1');
    expect(all('.wlc-move, .wlc-enter')).toHaveLength(0);
  });
});

describe('WhichLinksChangeStory on a phone', () => {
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
    render(<WhichLinksChangeStory />);
    expect(screen.getByLabelText(/story\. Use the left and right/).className).toContain(
      STORY_PHONE_BLEED
    );
    for (let i = 0; i < COUNT; i++) {
      expect(drawing()).toHaveAttribute('viewBox', '0 0 410 374');
      for (const text of all('text'))
        expect(Number(text.getAttribute('font-size'))).toBeGreaterThanOrEqual(12);
      if (i < COUNT - 1) next();
    }
  });
});
