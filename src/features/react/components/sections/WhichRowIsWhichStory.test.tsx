import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { WhichRowIsWhich3DProps } from '../visualizations/3d/WhichRowIsWhich3D';

const motion = vi.hoisted(() => ({ reduced: false }));
const webgl = vi.hoisted(() => ({ available: true }));
vi.mock('../../../../shared/utils/webgl', () => ({ canUseWebGL: () => webgl.available }));
vi.mock('../visualizations/3d/WhichRowIsWhich3D', () => ({
  default: ({ beat, instant }: WhichRowIsWhich3DProps) => (
    <div data-testid="scene-3d" data-beat={beat.id} data-instant={String(Boolean(instant))} />
  ),
}));
vi.mock('../../../../shared/hooks/useReducedMotion', () => ({
  useReducedMotion: () => motion.reduced,
  default: () => motion.reduced,
}));

import WhichRowIsWhichStory from './WhichRowIsWhichStory';
import { MOMENT_MS } from '../visualizations/whichRowIsWhichMotion';
import { STORY_BEATS, codeFor, matches, pageOrder } from '../../utils/whichRowIsWhichStory';
import { STORY_PHONE_BLEED } from '../../../../shared/components/viz/storyLayout';
import { PHONE_QUERY } from '../../../../shared/hooks/usePhoneScreen';

const COUNT = STORY_BEATS.length;
const plain = (text: string) => text.replaceAll('`', '');
const next = () => fireEvent.click(screen.getByRole('button', { name: 'Next beat' }));
const previous = () => fireEvent.click(screen.getByRole('button', { name: 'Previous beat' }));
const stepTo = (id: string) => {
  const at = STORY_BEATS.findIndex((beat) => beat.id === id);
  for (let i = 0; i < at; i++) next();
};
const drawing = () => screen.getByRole('img', { name: /^List with / });
const all = (selector: string) => [...drawing().querySelectorAll<SVGElement>(selector)];
const topOf = (el: SVGElement) => Number(/ (\S+)\)$/.exec(el.getAttribute('transform')!)![1]);
/** Name and likes of the rows, from the top. */
const page = () =>
  all('[data-li]')
    .sort((a, b) => topOf(a) - topOf(b))
    .map((li) => li.textContent);

beforeEach(() => {
  motion.reduced = true;
  webgl.available = true;
  window.localStorage.clear();
});

describe('WhichRowIsWhichStory', () => {
  it('draws every beat as the model has it, beside the code of its part', () => {
    render(<WhichRowIsWhichStory />);
    STORY_BEATS.forEach((beat, i) => {
      expect(screen.getByText(`Beat ${i + 1} / ${COUNT}`)).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 4 })).toHaveTextContent(plain(beat.title));
      expect(screen.getByTestId('story-caption')).toHaveTextContent(plain(beat.caption));

      expect(all('[data-element]').map((e) => e.dataset.element)).toEqual(
        beat.elements.map(({ id }) => id)
      );
      expect(all('[data-match]').map((m) => m.dataset.match)).toEqual(
        matches(beat).map(({ element, fiber }) => `${element.id}>${fiber.id}`)
      );
      expect(all('[data-fiber]').map((f) => f.textContent)).toEqual(
        beat.fibers.map(({ key, likes }) => expect.stringContaining(`key ${key}likes ${likes}`))
      );
      expect(page()).toEqual(
        pageOrder(beat).map((name) => {
          const { likes } = beat.page.find((row) => row.name === name)!;
          return `${name}${likes}`;
        })
      );

      const lines = codeFor(beat).split('\n');
      const panel = screen.getByLabelText('Story code');
      expect([...panel.querySelectorAll('code')].map((line) => line.textContent)).toEqual(lines);
      const current = panel.querySelectorAll('[aria-current="step"]');
      expect(current).toHaveLength(1);
      expect(current[0].querySelector('code')!.textContent).toBe(lines[beat.line - 1]);
      expect(screen.getByTestId('code-label')).toHaveTextContent(
        beat.part === 'index' ? 'Part 1: key={index}' : 'Part 2: key={row.id}'
      );
      if (i < COUNT - 1) next();
    });
  });

  it('draws the two kinds of links in different styles, not only colours', () => {
    render(<WhichRowIsWhichStory />);
    stepTo('own-fiber');
    for (const link of all('[data-match]'))
      expect(link.querySelector('[stroke-dasharray]')).toBeNull();
    for (const link of all('[data-owns]'))
      expect(link.querySelector('[stroke-dasharray]')).not.toBeNull();
  });

  it('shows the marks, then what each fiber renders, and the changes in order', () => {
    render(<WhichRowIsWhichStory />);
    stepTo('mark-moves');
    const notes = () => all('[data-text="note"]').map((note) => note.textContent);
    const changes = () => all('[data-text="change"]').map((change) => change.textContent);
    expect(notes()).toEqual(['move', 'move', 'stays']);
    expect(changes()).toEqual(['none yet']);
    next();
    expect(notes()).toEqual(['renders A', 'renders B', 'renders C']);
    expect(changes()).toEqual(['1. move <li> A to the end', '2. move <li> B to the end']);
  });

  it('says in words what the drawing shows', () => {
    render(<WhichRowIsWhichStory />);
    stepTo('three-texts');
    const label = () => drawing().getAttribute('aria-label')!;
    expect(label()).toContain('List with the index as key');
    expect(label()).toContain('Matches: C to key 0, A to key 1, B to key 2.');
    expect(label()).toContain(
      'Page, from the top: C with likes 0, A with likes 0, B with likes 1.'
    );
    expect(label()).toContain('Changes to the page: text A becomes C, then text B becomes A');
    for (let i = 0; i < 6; i++) next();
    expect(label()).toContain('List with an id as key');
    expect(label()).toContain('move row A to the end, then move row B to the end.');
    expect(label()).toContain('C has not moved.');
  });

  it('ends with the takeaway and its four notes', () => {
    const { container } = render(<WhichRowIsWhichStory />);
    expect(screen.getByText(/^A key tells React which row is which\./)).toBeVisible();
    for (const text of [
      /^An index is fine for a list/,
      /^React matches elements and calls your components in the same render/,
      /^The moves were recorded with React 19\.3\./,
    ])
      expect(screen.getByText(text)).toBeInTheDocument();
    expect(container.textContent).toContain('Without a key, React uses the index.');
    expect(container.textContent).not.toContain('`');
  });
});

describe('the 3D view', () => {
  const choose = (name: string) => fireEvent.click(screen.getByRole('radio', { name }));

  it('keeps the beat when the view changes, and lists the changes only when there are some', async () => {
    render(<WhichRowIsWhichStory />);
    expect(drawing()).toBeInTheDocument();
    stepTo('mark-moves');
    choose('3D');
    const scene = await screen.findByTestId('scene-3d');
    expect(scene).toHaveAttribute('data-beat', 'mark-moves');
    expect(scene).toHaveAttribute('data-instant', 'true');
    expect(screen.queryByTestId('page-changes')).not.toBeInTheDocument();
    next();
    expect(scene).toHaveAttribute('data-beat', 'two-moves');
    expect(screen.getByTestId('page-changes')).toHaveTextContent(
      'changes to the page1. move <li> A to the end2. move <li> B to the end'
    );
    choose('2D');
    expect(screen.getByText(`Beat 10 / ${COUNT}`)).toBeInTheDocument();
    expect(drawing()).toBeInTheDocument();
  });

  it('is off without WebGL, and 2D shows', () => {
    webgl.available = false;
    window.localStorage.setItem('code-executives.which-row-is-which-story.view', '3d');
    render(<WhichRowIsWhichStory />);
    expect(screen.getByRole('radio', { name: '3D' })).toBeDisabled();
    expect(drawing()).toBeInTheDocument();
  });
});

describe('the motion', () => {
  beforeEach(() => {
    motion.reduced = false;
    vi.useFakeTimers();
  });
  afterEach(() => vi.useRealTimers());
  const wait = (moments: number) => act(() => vi.advanceTimersByTime(moments * MOMENT_MS + 40));
  const moving = () => all('[data-moving="true"]').map((li) => li.dataset.li);

  it('moves A to the end, and then B', () => {
    render(<WhichRowIsWhichStory />);
    stepTo('two-moves');
    expect(page()).toEqual(['A0', 'B0', 'C1']);
    wait(0.5);
    expect(moving()).toEqual(['id.li.1']);
    wait(0.5);
    expect(page()).toEqual(['B0', 'C1', 'A0']);
    wait(1);
    expect(page()).toEqual(['C1', 'A0', 'B0']);
    expect(moving()).toEqual([]);
  });

  it('writes the three names one after the other', () => {
    render(<WhichRowIsWhichStory />);
    stepTo('three-texts');
    expect(page()).toEqual(['A0', 'B0', 'C1']);
    wait(1);
    expect(page()).toEqual(['C0', 'B0', 'C1']);
    wait(2);
    expect(page()).toEqual(['C0', 'A0', 'B1']);
  });

  it('fades the first list out before the second one, so that nothing travels back', () => {
    render(<WhichRowIsWhichStory />);
    stepTo('start-again');
    const part = () => all('[data-part]').map((g) => g.dataset.part);
    expect(part()).toEqual(['index']);
    wait(0.6);
    expect(part()).toEqual(['id']);
    expect(page()).toEqual(['A0', 'B0', 'C1']);
  });

  it('shows the end state at once on a step back, and when a quick step cuts the motion short', () => {
    render(<WhichRowIsWhichStory />);
    stepTo('two-moves');
    next();
    expect(page()).toEqual(['C1', 'A0', 'B0']);
    previous();
    expect(page()).toEqual(['C1', 'A0', 'B0']);
  });

  it('is not there with reduced motion', () => {
    motion.reduced = true;
    render(<WhichRowIsWhichStory />);
    stepTo('two-moves');
    expect(page()).toEqual(['C1', 'A0', 'B0']);
    expect(all('.wrw-enter')).toHaveLength(0);
  });
});

describe('WhichRowIsWhichStory on a phone', () => {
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
    render(<WhichRowIsWhichStory />);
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
