import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { HowManyPagesDoesItRead3DProps } from '../visualizations/3d/HowManyPagesDoesItRead3D';

const motion = vi.hoisted(() => ({ reduced: false }));
const webgl = vi.hoisted(() => ({ available: true }));
vi.mock('../../../../shared/utils/webgl', () => ({ canUseWebGL: () => webgl.available }));
vi.mock('../visualizations/3d/HowManyPagesDoesItRead3D', () => ({
  default: ({ beat, camera, instant }: HowManyPagesDoesItRead3DProps) => (
    <div
      data-testid="scene-3d"
      data-beat={beat.id}
      data-preset={camera.preset}
      data-instant={String(Boolean(instant))}
    />
  ),
}));
vi.mock('../../../../shared/hooks/useReducedMotion', () => ({
  useReducedMotion: () => motion.reduced,
  default: () => motion.reduced,
}));

import HowManyPagesDoesItReadStory from './HowManyPagesDoesItReadStory';
import { STORY_BEATS, STORY_CODE, counterText } from '../../utils/howManyPagesDoesItReadStory';
import { STORY_PHONE_BLEED } from '../../../../shared/components/viz/storyLayout';
import { PHONE_QUERY } from '../../../../shared/hooks/usePhoneScreen';

const LINES = STORY_CODE.split('\n');
const COUNT = STORY_BEATS.length;
const plain = (text: string) => text.replaceAll('`', '');
const next = () => fireEvent.click(screen.getByRole('button', { name: 'Next beat' }));
const stepTo = (id: string) => {
  const at = STORY_BEATS.findIndex((beat) => beat.id === id);
  for (let i = 0; i < at; i++) next();
};
const drawing = () => screen.getByRole('img', { name: /^Pages read: / });
const all = (selector: string) => [...drawing().querySelectorAll<SVGElement>(selector)];

beforeEach(() => {
  motion.reduced = true;
  webgl.available = true;
  window.localStorage.clear();
});

describe('HowManyPagesDoesItReadStory', () => {
  it('draws every beat as the model has it, with the whole script beside it', () => {
    render(<HowManyPagesDoesItReadStory />);
    STORY_BEATS.forEach((beat, i) => {
      expect(screen.getByText(`Beat ${i + 1} / ${COUNT}`)).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 4 })).toHaveTextContent(plain(beat.title));
      expect(screen.getByTestId('story-caption')).toHaveTextContent(plain(beat.caption));
      expect(
        all('[data-page][data-read="true"]')
          .map((page) => page.dataset.page)
          .sort()
      ).toEqual([...beat.read].sort());
      expect(all('[data-text="counter"]').map((t) => t.textContent)).toEqual(
        beat.growth ? [] : counterText(beat)
      );

      const panel = screen.getByLabelText('Story code');
      expect([...panel.children]).toHaveLength(LINES.length);
      const current = panel.querySelectorAll('[aria-current="step"]');
      expect(current).toHaveLength(1);
      expect(current[0].querySelector('code')!.textContent).toBe(LINES[beat.line - 1]);
      if (i < COUNT - 1) next();
    });
    expect(screen.queryByTestId('excerpt')).not.toBeInTheDocument();
  });

  it('marks a page that has been read with a thick outline and a filled heading', () => {
    render(<HowManyPagesDoesItReadStory />);
    stepTo('scan-wins');
    const [read] = all('[data-page="table.10"]');
    const [unread] = all('[data-page="table.2"]');
    expect(read.querySelector('[data-outline]')).toHaveAttribute('stroke-width', '3');
    expect(unread.querySelector('[data-outline]')).toBeNull();
    expect(read.querySelector('[data-text="page-name-read"]')).toHaveTextContent('page 10');
    expect(all('[data-page="table.10"] [data-framed="true"]').map((n) => n.textContent)).toEqual([
      '118',
    ]);
  });

  it('dashes the arrow to a page that has not been read yet', () => {
    render(<HowManyPagesDoesItReadStory />);
    stepTo('location');
    const row = () => all('[data-link="bottom.5.125"]')[0];
    expect(row().dataset.arrived).toBe('false');
    expect(row().querySelector('[stroke-dasharray]')).not.toBeNull();
    next();
    expect(row().dataset.arrived).toBe('true');
    expect(row().querySelector('[stroke-dasharray]')).toBeNull();
  });

  it('keeps the place of the index until there is one, and ends with bars', () => {
    render(<HowManyPagesDoesItReadStory />);
    expect(screen.getByText('no index yet')).toBeInTheDocument();
    stepTo('create-index');
    expect(screen.queryByText('no index yet')).not.toBeInTheDocument();
    expect(screen.getByText('index: 9 pages')).toBeInTheDocument();
    for (let i = 0; i < 7; i++) next();
    expect(all('[data-page]')).toHaveLength(0);
    expect(all('[data-text="growth-count"]').map((t) => t.textContent)).toEqual([
      'full scan: 12',
      'lookup: 4',
      'full scan: 36',
      'lookup: 5',
      'full scan: 108',
      'lookup: 6',
    ]);
  });

  it('says in words what the drawing shows', () => {
    render(<HowManyPagesDoesItReadStory />);
    stepTo('location');
    const label = drawing().getAttribute('aria-label')!;
    expect(label).toContain('Lookup for order 125.');
    expect(label).toContain(
      'Read in this order: the top index page, middle index page 2, bottom index page 5.'
    );
    expect(label).toContain('This leads to table page 1.');
    expect(label).toContain('pages read: 3, full scan: 12.');
  });

  it('ends with the takeaway, the limits of the model and both links', () => {
    const { container } = render(<HowManyPagesDoesItReadStory />);
    expect(screen.getByText(/^An index leads to a row’s location in a few pages/)).toBeVisible();
    for (const text of [
      /^This is a tiny model\./,
      /^MySQL’s InnoDB stores its tables differently/,
      /^Measured in SQLite, which also has a different layout/,
      /^A page that is read may already be in memory/,
      /a scan can stop at the first match/,
    ])
      expect(screen.getByText(text)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'B-Trees in Data Structures' })).toHaveAttribute(
      'href',
      '/datastructures?section=B-Trees'
    );
    expect(screen.getByRole('link', { name: 'Query Processor' })).toHaveAttribute(
      'href',
      '/database?section=Query%20Processor'
    );
    expect(container.textContent).not.toContain('`');
  });
});

describe('the 3D view', () => {
  const choose = (name: string) => fireEvent.click(screen.getByRole('radio', { name }));

  it('keeps the beat when the view changes, and shows the counter over the scene', async () => {
    render(<HowManyPagesDoesItReadStory />);
    stepTo('fetch-row');
    choose('3D');
    const scene = await screen.findByTestId('scene-3d');
    expect(scene).toHaveAttribute('data-beat', 'fetch-row');
    expect(scene).toHaveAttribute('data-instant', 'true');
    expect(screen.getByTestId('page-counter')).toHaveTextContent('pages read: 4full scan: 12');
    expect(screen.getByRole('toolbar', { name: 'Viewer controls' })).toBeInTheDocument();
    next();
    expect(scene).toHaveAttribute('data-beat', 'range');
    choose('2D');
    expect(screen.getByText(`Beat 9 / ${COUNT}`)).toBeInTheDocument();
    expect(drawing()).toBeInTheDocument();
    expect(screen.queryByTestId('page-counter')).not.toBeInTheDocument();
  });

  it('has no counter on the last beat, which has no pages', async () => {
    render(<HowManyPagesDoesItReadStory />);
    choose('3D');
    await screen.findByTestId('scene-3d');
    stepTo('growth');
    expect(screen.queryByTestId('page-counter')).not.toBeInTheDocument();
  });

  it('is off without WebGL, and 2D shows', () => {
    webgl.available = false;
    window.localStorage.setItem('code-executives.how-many-pages-does-it-read-story.view', '3d');
    render(<HowManyPagesDoesItReadStory />);
    expect(screen.getByRole('radio', { name: '3D' })).toBeDisabled();
    expect(drawing()).toBeInTheDocument();
  });
});

describe('the motion', () => {
  const delays = () => all('[data-page] g.hmp-mark').map((g) => g.style.animationDelay || '0ms');

  it('marks the pages of a scan one after the other', () => {
    motion.reduced = false;
    render(<HowManyPagesDoesItReadStory />);
    stepTo('full-scan');
    const ms = delays().map((delay) => parseInt(delay));
    expect(ms).toHaveLength(12);
    // Page 1 was read on the beat before
    expect(ms.slice(0, 2)).toEqual([0, 0]);
    ms.slice(2).forEach((delay, i) => expect(delay).toBeGreaterThan(ms[i + 1]));
  });

  it('starts a new query with new marks, so no page stays marked from the last one', () => {
    motion.reduced = false;
    render(<HowManyPagesDoesItReadStory />);
    const marks = () =>
      new Map(
        all('[data-page]').map((page) => [page.dataset.page!, page.querySelector('g.hmp-mark')])
      );
    stepTo('fetch-row');
    const lookup = marks();
    next();
    const range = marks();
    // Both queries read these pages. A mark that stays in the document would not appear again
    for (const id of ['top', 'bottom.5']) {
      expect(lookup.get(id), id).not.toBeNull();
      expect(range.get(id), id).not.toBeNull();
      expect(range.get(id), id).not.toBe(lookup.get(id));
    }
    next();
    // The same query goes on: what it has read stays marked
    for (const id of ['top', 'middle.1', 'bottom.3', 'bottom.4', 'bottom.5'])
      expect(marks().get(id), id).toBe(range.get(id));
  });

  it('is not there with reduced motion', () => {
    render(<HowManyPagesDoesItReadStory />);
    stepTo('scan-wins');
    expect(all('.hmp-mark')).toHaveLength(0);
  });
});

describe('HowManyPagesDoesItReadStory on a phone', () => {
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
    render(<HowManyPagesDoesItReadStory />);
    expect(screen.getByLabelText(/story\. Use the left and right/).className).toContain(
      STORY_PHONE_BLEED
    );
    for (let i = 0; i < COUNT; i++) {
      expect(drawing()).toHaveAttribute('viewBox', '0 0 410 416');
      for (const text of all('text'))
        expect(Number(text.getAttribute('font-size'))).toBeGreaterThanOrEqual(12);
      if (i < COUNT - 1) next();
    }
  });
});
