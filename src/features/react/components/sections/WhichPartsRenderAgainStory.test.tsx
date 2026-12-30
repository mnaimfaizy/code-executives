import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

const motion = vi.hoisted(() => ({ reduced: false }));
vi.mock('../../../../shared/hooks/useReducedMotion', () => ({
  useReducedMotion: () => motion.reduced,
  default: () => motion.reduced,
}));

import WhichPartsRenderAgainStory from './WhichPartsRenderAgainStory';
import { FONT, LAYOUTS } from '../visualizations/2d/whichPartsRenderAgainGeometry';
import { STORY_BEATS, STORY_CODE } from '../../utils/whichPartsRenderAgainStory';
import { STORY_PHONE_BLEED, labelPx } from '../../../../shared/components/viz/storyLayout';
import { PHONE_QUERY } from '../../../../shared/hooks/usePhoneScreen';

const COUNT = STORY_BEATS.length;
const plain = (text: string) => text.replaceAll('`', '');
const next = () => fireEvent.click(screen.getByRole('button', { name: 'Next beat' }));
const previous = () => fireEvent.click(screen.getByRole('button', { name: 'Previous beat' }));
const stepTo = (id: string) => {
  const at = STORY_BEATS.findIndex((beat) => beat.id === id);
  for (let i = 0; i < at; i++) next();
};
const drawing = () => screen.getByRole('img', { name: /^Part [12]: / });
const all = (selector: string) => [...drawing().querySelectorAll<SVGElement>(selector)];
const text = (name: string) => all(`[data-text="${name}"]`).map((el) => el.textContent);
const label = () => drawing().getAttribute('aria-label')!;

beforeEach(() => {
  motion.reduced = true;
});

describe('WhichPartsRenderAgainStory', () => {
  it('draws every beat as the model has it, beside the same code in both parts', () => {
    render(<WhichPartsRenderAgainStory />);
    STORY_BEATS.forEach((beat, i) => {
      expect(screen.getByText(`Beat ${i + 1} / ${COUNT}`)).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 4 })).toHaveTextContent(plain(beat.title));
      expect(screen.getByTestId('story-caption')).toHaveTextContent(plain(beat.caption));

      expect(all('[data-thing]').map((t) => [t.dataset.thing, t.dataset.memory])).toEqual(
        beat.things.map(({ id, memory }) => [id, memory])
      );
      expect(text('counter.1')).toEqual([`count ${beat.counter.count}`]);
      expect(text('counter.2')).toEqual([
        beat.counter.calls === 1 ? 'called 1 time' : 'called 2 times',
      ]);
      expect(text('tips.1')).toEqual([beat.tips.calls === 1 ? 'called 1 time' : 'called 2 times']);
      expect(text('clicks')).toEqual([`Clicks: ${beat.page.count}`]);
      expect(text('page-tips')).toEqual(['Tips']);

      const lines = STORY_CODE.split('\n');
      const panel = screen.getByLabelText('Story code');
      expect([...panel.querySelectorAll('code')].map((line) => line.textContent)).toEqual(lines);
      const current = panel.querySelectorAll('[aria-current="step"]');
      expect(current).toHaveLength(1);
      expect(current[0].querySelector('code')!.textContent).toBe(lines[beat.line - 1]);
      expect(screen.getByTestId('code-label')).toHaveTextContent(
        i < 5 ? 'Part 1: without the compiler' : 'Part 2: with the compiler'
      );
      if (i < COUNT - 1) next();
    });
  });

  it('steps back to the drawing before', () => {
    render(<WhichPartsRenderAgainStory />);
    stepTo('tips-called-again');
    expect(text('tips.2')).toEqual(['called again']);
    previous();
    expect(text('tips.2')).toEqual([]);
    expect(screen.getByText(`Beat 3 / ${COUNT}`)).toBeInTheDocument();
  });

  it('marks what the beat is about', () => {
    render(<WhichPartsRenderAgainStory />);
    const marked = () => all('[data-focused="true"]').map((el) => el.dataset.text);
    expect(marked()).toEqual([]);
    stepTo('tips-called-again');
    expect(marked()).toEqual(['tips.1']);
    next();
    expect(marked()).toEqual(['clicks']);
    for (let i = 0; i < 4; i++) next();
    expect(marked()).toEqual(['tips.1', 'answer']);
  });

  it('tells replaced from remembered by word and outline, not only by colour', () => {
    render(<WhichPartsRenderAgainStory />);
    expect(text('memory')).toEqual([]);
    stepTo('tips-kept');
    for (const thing of all('[data-thing]')) {
      const { memory } = thing.dataset;
      expect(thing.querySelector('[data-text="memory"]')).toHaveTextContent(memory!);
      expect(thing.querySelector('[stroke-dasharray]') !== null).toBe(memory === 'replaced');
    }
  });

  it('says in words what the drawing shows', () => {
    render(<WhichPartsRenderAgainStory />);
    expect(label()).toContain('Part 1: without the compiler. The first render.');
    expect(label()).toContain('Change to the page: everything is new.');
    stepTo('tips-called-again');
    expect(label()).toContain(
      'Counter has count 1 and was called 2 times. Tips was called 2 times.'
    );
    expect(label()).toContain('Is <Tips /> the same element as last time? no, a new one.');
    expect(label()).not.toContain('remembers');
    for (let i = 0; i < 6; i++) next();
    expect(label()).toContain('Part 2: with the compiler.');
    expect(label()).toContain(
      'Counter has count 1 and was called 2 times. Tips was called 1 time.'
    );
    expect(label()).toContain(
      'Counter remembers: <Tips /> element of call 1, click function of call 2, button element of call 2, div element of call 2.'
    );
    expect(label()).toContain('yes, the same one.');
    expect(label()).toContain('Change to the page: 0 becomes 1 in the button.');
    expect(label()).not.toContain('`');
  });

  it('ends with the takeaway and its four notes', () => {
    const { container } = render(<WhichPartsRenderAgainStory />);
    expect(
      screen.getByText(
        'When a component renders again, its children do too, by default. With the React Compiler, a component remembers its elements. If it returns the same element as last time, React can skip that child.'
      )
    ).toBeVisible();
    for (const note of [
      /^To render a component means that React calls it\./,
      /^React also calls a child when the child's own state changes/,
      /^Recorded on 30 December 2026 with React 19\.3\.0 and React Compiler 1\.0\.0/,
      /^In development, Strict Mode calls each component twice\./,
    ])
      expect(screen.getByText(note)).toBeInTheDocument();
    expect(container.textContent).not.toContain('`');
  });
});

describe('the motion', () => {
  const leaving = () => all('[data-leaving]').map((g) => g.dataset.leaving);

  it('fades part 1 out while part 2 comes in, and then removes it', () => {
    motion.reduced = false;
    render(<WhichPartsRenderAgainStory />);
    stepTo('one-number');
    expect(leaving()).toEqual([]);
    next();
    expect(leaving()).toEqual(['plain']);
    expect(all('[data-part]').map((g) => g.dataset.part)).toEqual(['compiled']);
    // jsdom has no AnimationEvent, so React listens for the prefixed name
    fireEvent(all('[data-leaving]')[0], new Event('webkitAnimationEnd', { bubbles: true }));
    expect(leaving()).toEqual([]);
  });

  it('is not there with reduced motion', () => {
    render(<WhichPartsRenderAgainStory />);
    stepTo('start-again');
    expect(leaving()).toEqual([]);
    expect(all('.wpr-enter, .wpr-part-in, .wpr-part-out')).toHaveLength(0);
  });
});

describe('the size of a label', () => {
  // The table of the spec, which cuts some sizes off after one decimal
  it.each([
    [360, 'portrait', 10.0],
    [375, 'portrait', 10.4],
    [390, 'portrait', 10.8],
    [1024, 'landscape', 12.2],
    [1280, 'landscape', 17.4],
    [1440, 'landscape', 20.7],
    [1536, 'landscape', 13.9],
    [1920, 'landscape', 13.9],
  ] as const)('is as in the spec at %i px', (page, orientation, size) => {
    const px = labelPx(page, { view: LAYOUTS[orientation].view, inset: 2 }, FONT);
    expect(px).toBeGreaterThanOrEqual(10);
    expect(Math.abs(px - size)).toBeLessThan(0.1);
  });

  // `labelPx` has no formula between a phone and the sidebar: there the page takes 146px
  it.each([
    [640, 10.0],
    [768, 12.6],
    [1023, 17.8],
  ])('is as in the spec at %i px, on a page without a sidebar', (page, size) => {
    const px = (FONT * (page - 146 - 2)) / LAYOUTS.landscape.view.width;
    expect(px).toBeGreaterThanOrEqual(10);
    expect(Math.abs(px - size)).toBeLessThan(0.1);
  });
});

describe('WhichPartsRenderAgainStory on a phone', () => {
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
    render(<WhichPartsRenderAgainStory />);
    expect(screen.getByLabelText(/story\. Use the left and right/).className).toContain(
      STORY_PHONE_BLEED
    );
    for (let i = 0; i < COUNT; i++) {
      expect(drawing()).toHaveAttribute('viewBox', '0 0 410 440');
      for (const line of all('text'))
        expect(Number(line.getAttribute('font-size'))).toBeGreaterThanOrEqual(12);
      if (i < COUNT - 1) next();
    }
  });
});
