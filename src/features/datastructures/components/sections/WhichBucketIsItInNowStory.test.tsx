import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';

const motion = vi.hoisted(() => ({ reduced: false }));
vi.mock('../../../../shared/hooks/useReducedMotion', () => ({
  useReducedMotion: () => motion.reduced,
  default: () => motion.reduced,
}));

import WhichBucketIsItInNowStory from './WhichBucketIsItInNowStory';
import { IN_BETWEEN_MS } from '../visualizations/2d/shared/useInBetween';
import {
  STORY_BEATS,
  STORY_CODE,
  calculationText,
  excerptFor,
  keysOf,
} from '../../utils/whichBucketIsItInNowStory';
import { STORY_PHONE_BLEED } from '../../../../shared/components/viz/storyLayout';
import { PHONE_QUERY } from '../../../../shared/hooks/usePhoneScreen';

const LINES = STORY_CODE.split('\n');
const COUNT = STORY_BEATS.length;
const plain = (text: string) => text.replaceAll('`', '');
const next = () => fireEvent.click(screen.getByRole('button', { name: 'Next beat' }));
const previous = () => fireEvent.click(screen.getByRole('button', { name: 'Previous beat' }));
const stepTo = (id: string) => {
  const at = STORY_BEATS.findIndex((beat) => beat.id === id);
  for (let i = 0; i < at; i++) next();
};
const drawing = () => screen.getByRole('img', { name: /^Hash table: / });
const all = (selector: string) => [...drawing().querySelectorAll<SVGElement>(selector)];
const links = () =>
  all('[data-link]')
    .map((l) => l.dataset.link)
    .sort();
const placeOfEntry = (key: string) => all(`[data-entry="${key}"]`)[0].style.transform;

beforeEach(() => {
  motion.reduced = true;
});

describe('WhichBucketIsItInNowStory', () => {
  it('draws every beat as the model has it', () => {
    render(<WhichBucketIsItInNowStory />);
    STORY_BEATS.forEach((beat, i) => {
      expect(screen.getByText(`Beat ${i + 1} / ${COUNT}`)).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 4 })).toHaveTextContent(beat.title);
      expect(screen.getByTestId('story-caption')).toHaveTextContent(plain(beat.caption));
      expect(all('[data-entry]').map((e) => e.dataset.entry)).toEqual(keysOf(beat));
      expect(all('[data-text="calculation"]').map((t) => t.textContent)).toEqual(
        calculationText(beat)
      );
      if (i < COUNT - 1) next();
    });
  });

  it('shows the part of the program that is running, with the program’s line numbers', () => {
    render(<WhichBucketIsItInNowStory />);
    STORY_BEATS.forEach((beat, i) => {
      const { from, to } = excerptFor(beat);
      const panel = screen.getByLabelText('Story code');
      expect([...panel.children]).toHaveLength(to - from + 1);
      const current = panel.querySelectorAll('[aria-current="step"]');
      expect(current).toHaveLength(1);
      expect(current[0].querySelector('code')!.textContent).toBe(LINES[beat.line - 1]);
      expect(screen.getByTestId('excerpt')).toHaveTextContent(`lines ${from} to ${to} of 67`);
      expect(screen.getByTestId('excerpt')).toHaveTextContent(beat.call ?? 'The empty table');
      if (i < COUNT - 1) next();
    });
  });

  it('marks what a beat is about with a thicker outline and arrow, not by colour alone', () => {
    render(<WhichBucketIsItInNowStory />);
    stepTo('collision');
    const width = (selector: string, shape: string) =>
      Number(
        all(`${selector} > ${shape}, ${selector} > g > ${shape}`)[0].getAttribute('stroke-width')
      );
    expect(width('[data-entry="egg"]', 'rect')).toBeGreaterThan(
      width('[data-entry="tea"]', 'rect')
    );
    expect(width('[data-place="first.1"]', 'rect')).toBeGreaterThan(
      width('[data-place="first.0"]', 'rect')
    );
    expect(width('[data-link="rice.next"]', 'line')).toBeGreaterThan(
      width('[data-link="first.0"]', 'line')
    );
  });

  it('shows why rice and egg separate, on that beat', () => {
    render(<WhichBucketIsItInNowStory />);
    stepTo('separate');
    expect(all('[data-text="digits"]').map((t) => t.textContent)).toEqual([
      'last binary digits',
      '& 3',
      '& 7',
      'rice',
      '01 = 1',
      '001 = 1',
      'egg',
      '01 = 1',
      '101 = 5',
    ]);
    next();
    expect(all('[data-text="digits"]')).toHaveLength(0);
  });

  it('dashes the old array once nothing links to it, and then lets it go', () => {
    render(<WhichBucketIsItInNowStory />);
    stepTo('same-hash-codes');
    expect(all('[data-array="first"]')[0].dataset.unused).toBe('true');
    expect(all('[data-array="first"] rect[stroke-dasharray]')).toHaveLength(4);
    expect(screen.getByText('old array, not used')).toBeInTheDocument();
    next();
    expect(all('[data-array]').map((a) => a.dataset.array)).toEqual(['second']);
  });

  it('says in words what the drawing shows', () => {
    render(<WhichBucketIsItInNowStory />);
    stepTo('stay-together');
    const label = drawing().getAttribute('aria-label')!;
    expect(label).toContain(
      'old, 4 buckets: bucket 0: leads to tea, which has moved, bucket 1: rice to egg,'
    );
    expect(label).toContain('buckets, 8 buckets: bucket 0: tea to cake, bucket 1: null,');
    expect(label).toContain('egg has hash code 100357.');
    expect(label).toContain('Calculation: tea: 114704 & 7 = 0, cake: 3045944 & 7 = 0.');
  });

  it('is 2D only', () => {
    render(<WhichBucketIsItInNowStory />);
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
  });

  it('ends with the takeaway, the text on probing and the Playground', () => {
    const { container } = render(<WhichBucketIsItInNowStory />);
    expect(screen.getByText(/^The hash code belongs to the key\./)).toBeVisible();
    expect(screen.getByText(/This is called open addressing, or probing\./)).toBeVisible();
    expect(screen.getByRole('link', { name: /Try it in the Playground/ })).toHaveAttribute(
      'href',
      '/playground?example=which-bucket-is-it-in-now-story&lens=stack-heap'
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

  it('moves the first entry, then the second, which nothing links to in between', () => {
    render(<WhichBucketIsItInNowStory />);
    stepTo('new-array');
    const [tea, cake] = ['tea', 'cake'].map(placeOfEntry);
    next();
    expect(placeOfEntry('tea')).not.toBe(tea);
    expect(placeOfEntry('cake')).toBe(cake);
    expect(links()).toEqual(['first.1', 'rice.next', 'second.0']);
    wait();
    expect(placeOfEntry('cake')).not.toBe(cake);
    expect(links()).toEqual(['first.1', 'rice.next', 'second.0', 'tea.next']);
  });

  it('shows the end state at once on a step back, and when a quick step cuts the motion short', () => {
    render(<WhichBucketIsItInNowStory />);
    stepTo('separate');
    next();
    const end = ['second.0', 'second.1', 'second.5', 'tea.next'];
    expect(links()).toEqual(end);
    previous();
    expect(links()).toEqual(end);
  });

  it('has no motion at all with reduced motion', () => {
    motion.reduced = true;
    render(<WhichBucketIsItInNowStory />);
    stepTo('separate');
    expect(links()).toContain('second.5');
    expect(all('.wbi-move, .wbi-enter, .wbi-link')).toHaveLength(0);
  });
});

describe('WhichBucketIsItInNowStory on a phone', () => {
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
    render(<WhichBucketIsItInNowStory />);
    expect(screen.getByLabelText(/story\. Use the left and right/).className).toContain(
      STORY_PHONE_BLEED
    );
    for (let i = 0; i < COUNT; i++) {
      expect(drawing()).toHaveAttribute('viewBox', '0 0 410 360');
      for (const text of all('text'))
        expect(Number(text.getAttribute('font-size'))).toBeGreaterThanOrEqual(12);
      if (i < COUNT - 1) next();
    }
  });
});
