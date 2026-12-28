import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { DoesEveryRequestReachTheDatabase3DProps } from '../visualizations/3d/DoesEveryRequestReachTheDatabase3D';

const motion = vi.hoisted(() => ({ reduced: false }));
const webgl = vi.hoisted(() => ({ available: true }));
vi.mock('../../../../shared/utils/webgl', () => ({ canUseWebGL: () => webgl.available }));
vi.mock('../visualizations/3d/DoesEveryRequestReachTheDatabase3D', () => ({
  default: ({ beat, instant }: DoesEveryRequestReachTheDatabase3DProps) => (
    <div data-testid="scene-3d" data-beat={beat.id} data-instant={String(Boolean(instant))} />
  ),
}));
vi.mock('../../../../shared/hooks/useReducedMotion', () => ({
  useReducedMotion: () => motion.reduced,
  default: () => motion.reduced,
}));

import DoesEveryRequestReachTheDatabaseStory from './DoesEveryRequestReachTheDatabaseStory';
import {
  STORY_BEATS,
  STORY_CODE,
  TIERS,
  tierText,
} from '../../utils/doesEveryRequestReachTheDatabaseStory';
import { stepMs } from '../visualizations/doesEveryRequestReachTheDatabaseMotion';
import { STORY_PHONE_BLEED } from '../../../../shared/components/viz/storyLayout';
import { PHONE_QUERY } from '../../../../shared/hooks/usePhoneScreen';

const COUNT = STORY_BEATS.length;
const LINES = STORY_CODE.split('\n');
const plain = (text: string) => text.replaceAll('`', '');
const next = () => fireEvent.click(screen.getByRole('button', { name: 'Next beat' }));
const previous = () => fireEvent.click(screen.getByRole('button', { name: 'Previous beat' }));
const stepTo = (id: string) => {
  const at = STORY_BEATS.findIndex((beat) => beat.id === id);
  for (let i = 0; i < at; i++) next();
};
const drawing = () => screen.getByRole('img', { name: /^Request through the tiers: / });
const all = (selector: string) => [...drawing().querySelectorAll<SVGElement>(selector)];
const box = (tier: string) =>
  [...all(`[data-tier="${tier}"] text`)].map((text) => text.textContent);
const hops = () =>
  all('[data-hop]')
    .sort((a, b) => Number(a.dataset.hop) - Number(b.dataset.hop))
    .map((hop) => hop.textContent);

beforeEach(() => {
  motion.reduced = true;
  webgl.available = true;
  window.localStorage.clear();
});

describe('DoesEveryRequestReachTheDatabaseStory', () => {
  it('draws every beat as the model has it, with the code and what ran of it', () => {
    render(<DoesEveryRequestReachTheDatabaseStory />);
    STORY_BEATS.forEach((beat, i) => {
      expect(screen.getByText(`Beat ${i + 1} / ${COUNT}`)).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent(beat.title);
      // Without the backticks: they mark code
      expect(screen.getByTestId('story-caption').textContent).toBe(plain(beat.caption));
      expect(screen.getByTestId('line-note')).toHaveTextContent(beat.lineNote);

      for (const tier of TIERS)
        expect(box(tier), `${beat.id}, ${tier}`).toEqual(
          tierText(beat, tier).map(({ text }) => text)
        );
      expect(hops()).toEqual(
        beat.hops.map(({ kind, text }, n) => `${n + 1} ${kind === 'request' ? '↓' : '↑'} ${text}`)
      );
      expect(all('[data-text="time"]')[0]).toHaveTextContent(`time: ${beat.time} s`);

      const panel = screen.getByLabelText('Story code');
      const current = panel.querySelectorAll('[aria-current="step"]');
      expect(current).toHaveLength(beat.line === 0 ? 0 : 1);
      if (beat.line > 0)
        expect(current[0].querySelector('code')!.textContent).toBe(LINES[beat.line - 1]);
      if (i < COUNT - 1) next();
    });
  });

  it('says that an entry is old in a word, and not only with a red outline', () => {
    render(<DoesEveryRequestReachTheDatabaseStory />);
    stepTo('price-change');
    expect(all('[data-old="true"]')).toHaveLength(1);
    expect(screen.getByText('product:42 (old)')).toBeInTheDocument();
    next();
    expect(all('[data-old="true"]')).toHaveLength(0);
  });

  it('keeps the links of an open request thick, without a label', () => {
    render(<DoesEveryRequestReachTheDatabaseStory />);
    stepTo('store');
    const states = Object.fromEntries(
      all('[data-link]').map((l) => [l.dataset.link, l.dataset.state])
    );
    expect(states).toEqual({
      'client-balancer': 'waiting',
      'balancer-serverA': 'waiting',
      'serverA-cache': 'used',
      'balancer-serverB': 'idle',
      'serverA-database': 'idle',
      'serverB-cache': 'idle',
      'serverB-database': 'idle',
    });
    expect(all('[data-label]').map((label) => label.dataset.label)).toEqual(['serverA-cache']);
  });

  it('says in words what the drawing shows', () => {
    render(<DoesEveryRequestReachTheDatabaseStory />);
    const label = () => drawing().getAttribute('aria-label')!;
    expect(label()).toContain('No messages yet. Shared cache: empty.');
    stepTo('price-change');
    expect(label()).toContain('Time: 20 seconds.');
    expect(label()).toContain('3, server A to database: set price 900.');
    expect(label()).toContain('Shared cache: price 1000, 40 seconds left, old.');
    expect(label()).toContain('Database: price 900, reads so far: 1.');
  });

  it('has the drawing first, then the controls, the caption and the code', () => {
    render(<DoesEveryRequestReachTheDatabaseStory />);
    const order = [
      drawing(),
      screen.getByRole('button', { name: 'Next beat' }),
      screen.getByTestId('story-caption'),
      screen.getByLabelText('Story code'),
      screen.getByTestId('line-note'),
    ];
    order.slice(1).forEach((element, i) => {
      const follows = order[i].compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING;
      expect(follows, `${i}`).toBeTruthy();
    });
  });

  it('ends with the takeaway and its seven sentences', () => {
    render(<DoesEveryRequestReachTheDatabaseStory />);
    expect(screen.getByText(/^No\. The server asks the shared cache first\./)).toBeVisible();
    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      expect.stringMatching(/^A hit is not a shorter way into the system\./),
      expect.stringMatching(/^Here, the load balancer takes turns\./),
      expect.stringMatching(/^If the app forgets to delete the entry,/),
      expect.stringMatching(/^Even with the delete, a slow reader/),
      expect.stringMatching(/^The app could also overwrite the entry/),
      expect.stringMatching(/^Letting the entry expire,/),
      expect.stringMatching(/^This way of using a cache is called cache-aside\./),
    ]);
  });
});

describe('the 3D view', () => {
  const choose = (name: string) => fireEvent.click(screen.getByRole('radio', { name }));

  it('keeps the beat when the view changes', async () => {
    render(<DoesEveryRequestReachTheDatabaseStory />);
    expect(drawing()).toBeInTheDocument();
    stepTo('hit');
    choose('3D');
    const scene = await screen.findByTestId('scene-3d');
    expect(scene).toHaveAttribute('data-beat', 'hit');
    expect(scene).toHaveAttribute('data-instant', 'true');
    expect(screen.getByRole('toolbar', { name: 'Viewer controls' })).toBeInTheDocument();
    next();
    expect(scene).toHaveAttribute('data-beat', 'price-change');
    choose('2D');
    expect(screen.getByText(`Beat 9 / ${COUNT}`)).toBeInTheDocument();
    expect(drawing()).toBeInTheDocument();
  });

  it('is off without WebGL, and 2D shows', () => {
    webgl.available = false;
    window.localStorage.setItem(
      'code-executives.does-every-request-reach-the-database-story.view',
      '3d'
    );
    render(<DoesEveryRequestReachTheDatabaseStory />);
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
  const wait = (steps: number) => {
    for (let i = 0; i < steps; i++) act(() => vi.advanceTimersByTime(stepMs(9) + 1));
  };

  it('shows the nine hops of the last beat in order, each with the box that it changes', () => {
    render(<DoesEveryRequestReachTheDatabaseStory />);
    stepTo('refill');
    expect(hops()).toHaveLength(1);
    expect(box('client')).toEqual(['client: visitor 1', 'waits']);
    wait(3);
    expect(hops()).toHaveLength(4);
    expect(box('database')).toContain('reads so far: 1');
    wait(1);
    expect(box('database')).toContain('reads so far: 2');
    expect(box('cache')).toContain('empty');
    wait(2);
    expect(box('cache')).toContain('900, 60 s left');
    wait(2);
    expect(hops()).toHaveLength(9);
    expect(box('client')).toEqual(['client: visitor 1', 'sees 900']);
  });

  it('takes at most 2 seconds for a beat', () => {
    for (const {
      hops: { length },
    } of STORY_BEATS)
      expect(stepMs(length) * Math.max(0, length - 1)).toBeLessThanOrEqual(2000);
  });

  it('shows everything at once on a step back, and when the next step comes early', () => {
    render(<DoesEveryRequestReachTheDatabaseStory />);
    stepTo('delete');
    expect(hops()).toHaveLength(1);
    next();
    previous();
    expect(hops()).toHaveLength(3);
    expect(box('client')).toEqual(['client: the shop', 'change confirmed']);
  });

  it('is not there with reduced motion', () => {
    motion.reduced = true;
    render(<DoesEveryRequestReachTheDatabaseStory />);
    stepTo('refill');
    expect(hops()).toHaveLength(9);
    expect(all('.drd-enter')).toHaveLength(0);
  });
});

describe('DoesEveryRequestReachTheDatabaseStory on a phone', () => {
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
    render(<DoesEveryRequestReachTheDatabaseStory />);
    expect(screen.getByLabelText(/story\. Use the left and right/).className).toContain(
      STORY_PHONE_BLEED
    );
    for (let i = 0; i < COUNT; i++) {
      expect(drawing()).toHaveAttribute('viewBox', '0 0 410 362');
      for (const text of all('text'))
        expect(Number(text.getAttribute('font-size'))).toBeGreaterThanOrEqual(12);
      if (i < COUNT - 1) next();
    }
  });
});
