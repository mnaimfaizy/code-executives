import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const motion = vi.hoisted(() => ({ reduced: false }));
vi.mock('../../../../shared/hooks/useReducedMotion', () => ({
  useReducedMotion: () => motion.reduced,
  default: () => motion.reduced,
}));

import TokensToTreeStory from './TokensToTreeStory';
import {
  STORY_BEATS,
  STORY_CODE,
  getLinks,
  isFaded,
  looseNodes,
  plainText,
} from '../../utils/tokensToTreeStory';
import { STORY_SPLIT } from '../../../../shared/components/viz/storyLayout';
import { PHONE_QUERY } from '../../../../shared/hooks/usePhoneScreen';

const COUNT = STORY_BEATS.length;
const next = () => screen.getByRole('button', { name: 'Next beat' });
const previous = () => screen.getByRole('button', { name: 'Previous beat' });
const drawing = () => screen.getByRole('img', { name: /^Tokens and trees: / });
const all = (selector: string) => [...drawing().querySelectorAll<SVGElement>(selector)];
const at = (id: string) => STORY_BEATS.findIndex((b) => b.id === id) + 1;
const stepTo = async (user: ReturnType<typeof userEvent.setup>, id: string) => {
  for (let i = 1; i < at(id); i++) await user.click(next());
};

describe('TokensToTreeStory', () => {
  beforeEach(() => {
    motion.reduced = false;
  });

  it('starts on beat 1 and steps forward and back', async () => {
    const user = userEvent.setup();
    render(<TokensToTreeStory />);
    expect(screen.getByText(`Beat 1 / ${COUNT}`)).toBeInTheDocument();
    expect(previous()).toBeDisabled();

    await user.click(next());
    expect(screen.getByText(`Beat 2 / ${COUNT}`)).toBeInTheDocument();
    await user.click(previous());
    expect(screen.getByText(`Beat 1 / ${COUNT}`)).toBeInTheDocument();
  });

  it('is 2D only, and says that the code is only parsed', () => {
    render(<TokensToTreeStory />);
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
    expect(screen.getByText(/This code is only parsed, not run\./)).toBeVisible();
    expect(screen.queryByTestId('try-in-playground')).not.toBeInTheDocument();
  });

  it('draws every beat as the model has it', async () => {
    const user = userEvent.setup();
    render(<TokensToTreeStory />);
    const lines = STORY_CODE.split('\n');

    for (const [i, beat] of STORY_BEATS.entries()) {
      expect(screen.getByText(`Beat ${i + 1} / ${COUNT}`)).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 4 })).toHaveTextContent(plainText(beat.title));
      expect(screen.getByTestId('story-caption')).toHaveTextContent(plainText(beat.caption));
      expect(drawing()).toHaveAttribute('aria-label', `Tokens and trees: ${plainText(beat.title)}`);
      const current = screen.getByLabelText('Story code').querySelectorAll('[aria-current="step"]');
      expect(current).toHaveLength(1);
      expect(current[0].querySelector('code')!.textContent).toBe(lines[beat.line - 1]);

      // Both headings always; tokens with the word for their state; nodes; links
      expect(all('[data-heading]').map((h) => h.textContent)).toEqual([
        `Line 1${lines[0]}`,
        `Line 2${lines[1]}`,
      ]);
      const word = { read: '', unread: '', next: 'next', waiting: 'waiting' };
      expect(all('[data-token]').map((t) => [t.dataset.token, t.textContent])).toEqual(
        beat.tokens.map((t) => [t.id, t.text + word[t.state]])
      );
      const loose = looseNodes(beat);
      expect(all('[data-node]').map((n) => [n.dataset.node, n.textContent])).toEqual(
        beat.nodes.map((n) => [n.id, (loose.includes(n.id) ? 'loose' : '') + n.type + n.text])
      );
      expect(all('[data-link]').map((l) => l.dataset.link)).toEqual(
        getLinks(beat).map((l) => l.id)
      );
      expect(all('[data-focused="true"]')).toHaveLength(
        beat.focus.filter((key) => !key.startsWith('line-')).length
      );
      expect(all('[data-panel]').map((p) => p.dataset.faded)).toEqual([
        String(isFaded(beat, 1)),
        String(isFaded(beat, 2)),
      ]);
      if (i < COUNT - 1) await user.click(next());
    }
    expect(next()).toBeDisabled();
  });

  it('sets the code in titles and captions in monospace, without backticks', async () => {
    const user = userEvent.setup();
    const { container } = render(<TokensToTreeStory />);
    await stepTo(user, 'plus-first');
    const codes = [...screen.getByRole('heading', { level: 4 }).querySelectorAll('code')];
    expect(codes.map((c) => c.textContent)).toEqual([')', '+']);
    expect(container.textContent).not.toContain('`');
    for (const el of container.querySelectorAll('[title]'))
      expect(el.getAttribute('title')).not.toContain('`');
  });

  it('marks unfinished tokens and loose nodes with a dashed outline', async () => {
    const user = userEvent.setup();
    render(<TokensToTreeStory />);
    await stepTo(user, 'times-joins');
    const dashed = all('[data-token], [data-node]').filter((g) =>
      g.querySelector('rect[stroke-dasharray]')
    );
    expect(dashed.map((g) => g.dataset.token ?? g.dataset.node)).toEqual([
      't1-plus',
      'n1-price',
      'n1-times',
    ]);
  });

  it('keeps the first tree in place while the second is built', async () => {
    const user = userEvent.setup();
    render(<TokensToTreeStory />);
    await stepTo(user, 'plus-on-top');
    const places = () =>
      all('[data-panel="1"] [data-token] rect, [data-panel="1"] [data-node] rect').map((r) =>
        ['x', 'y', 'width', 'height'].map((a) => r.getAttribute(a))
      );
    const before = places();
    expect(before).toHaveLength(10);
    for (let i = at('plus-on-top'); i < COUNT; i++) {
      await user.click(next());
      expect(places()).toEqual(before);
    }
  });

  it('jumps from the beat strip and steps with the arrow keys', async () => {
    const user = userEvent.setup();
    const { container } = render(<TokensToTreeStory />);
    const dots = [
      ...container.querySelectorAll<HTMLButtonElement>('[aria-hidden] > button[title]'),
    ];
    expect(dots.map((d) => d.title)).toEqual(STORY_BEATS.map((b) => plainText(b.title)));
    await user.click(dots[5]);
    expect(screen.getByText(`Beat 6 / ${COUNT}`)).toBeInTheDocument();

    screen.getByLabelText(/From tokens to a tree story/).focus();
    await user.keyboard('{ArrowRight}{ArrowRight}');
    expect(screen.getByText(`Beat 8 / ${COUNT}`)).toBeInTheDocument();
    await user.keyboard('{ArrowLeft}');
    expect(screen.getByText(`Beat 7 / ${COUNT}`)).toBeInTheDocument();
  });

  it('draws without animation or transition under reduced motion', async () => {
    motion.reduced = true;
    const user = userEvent.setup();
    render(<TokensToTreeStory />);
    await stepTo(user, 'plus-on-top');
    expect(all('.tt-enter, .tt-shape')).toHaveLength(0);
  });

  it('puts the code beside the picture only where the page is wide enough', () => {
    const { container } = render(<TokensToTreeStory />);
    const column = container.querySelector('[data-viz-viewer]')!.parentElement!;
    expect(column.className).toBe(STORY_SPLIT.viewer);
    expect(column.parentElement!.className).toBe(STORY_SPLIT.row);
  });
});

describe('TokensToTreeStory on a phone', () => {
  const original = window.matchMedia;
  afterEach(() => {
    window.matchMedia = original;
  });

  it('stacks the panels in one drawing whose size never changes, with no text under 12 units', async () => {
    window.matchMedia = vi.fn(
      (query: string) =>
        ({
          matches: query === PHONE_QUERY,
          addEventListener: () => undefined,
          removeEventListener: () => undefined,
        }) as unknown as MediaQueryList
    );
    const user = userEvent.setup();
    render(<TokensToTreeStory />);
    const viewBox = drawing().getAttribute('viewBox')!;
    expect(viewBox.split(' ')[2]).toBe('444');
    for (let i = 1; i <= COUNT; i++) {
      expect(drawing()).toHaveAttribute('viewBox', viewBox);
      for (const text of all('text'))
        expect(Number(text.getAttribute('font-size'))).toBeGreaterThanOrEqual(12);
      if (i < COUNT) await user.click(next());
    }
    const [one, two] = all('[data-panel] > rect:first-of-type');
    expect(two.getAttribute('x')).toBe(one.getAttribute('x'));
    expect(Number(two.getAttribute('y'))).toBeGreaterThan(
      Number(one.getAttribute('y')) + Number(one.getAttribute('height'))
    );
  });
});
