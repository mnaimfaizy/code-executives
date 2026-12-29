import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import CallStackRecursionStory from './CallStackRecursionStory';
import { PLAYGROUND_CODE, STORY_BEATS, STORY_CODE } from '../../utils/callStackRecursionStory';
import { resolvePlaygroundStart } from '../../../playground/utils/playgroundStart';
import { SPLIT_FROM, STORY_SPLIT, labelPx } from '../../../../shared/components/viz/storyLayout';

const COUNT = STORY_BEATS.length;

const next = () => screen.getByRole('button', { name: 'Next beat' });
const previous = () => screen.getByRole('button', { name: 'Previous beat' });
const drawing = () => screen.getByRole('img', { name: /^Stack and heap: / });
/** The drawn frames' text, bottom of the stack first: the name, then one line per slot. */
const drawnFrames = () =>
  [...drawing().querySelectorAll('[data-viz-entity="frame"]')].map((g) =>
    [...g.querySelectorAll('text')].map((t) => t.textContent)
  );

describe('CallStackRecursionStory', () => {
  it('starts on beat 1 and steps forward and back', async () => {
    const user = userEvent.setup();
    render(<CallStackRecursionStory />);
    expect(screen.getByText(`Beat 1 / ${COUNT}`)).toBeInTheDocument();
    expect(previous()).toBeDisabled();

    await user.click(next());
    expect(screen.getByRole('heading', { name: STORY_BEATS[1].title })).toBeInTheDocument();
    expect(screen.getByText(`Beat 2 / ${COUNT}`)).toBeInTheDocument();
    expect(drawnFrames()).toHaveLength(2);

    await user.click(previous());
    expect(screen.getByRole('heading', { name: STORY_BEATS[0].title })).toBeInTheDocument();
    expect(drawnFrames()).toHaveLength(1);
  });

  it("shows every beat's title, caption, line and frames, in order, at one drawing size", async () => {
    const user = userEvent.setup();
    render(<CallStackRecursionStory />);
    const lines = STORY_CODE.split('\n');

    for (const [i, beat] of STORY_BEATS.entries()) {
      expect(screen.getByText(`Beat ${i + 1} / ${COUNT}`)).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: beat.title })).toBeInTheDocument();
      expect(screen.getByText(beat.caption)).toBeInTheDocument();
      expect(drawing()).toHaveAttribute('aria-label', `Stack and heap: ${beat.title}`);
      const current = screen.getByLabelText('Story code').querySelectorAll('[aria-current="step"]');
      expect(current).toHaveLength(1);
      expect(current[0].querySelector('code')!.textContent).toBe(lines[beat.line - 1]);
      // Nothing is clipped: every name and slot is drawn whole
      expect(drawnFrames(), beat.id).toEqual(
        beat.frames.map((f) => [f.name, ...f.slots.map((s) => `${s.name} = ${s.value}`)])
      );
      expect(drawing()).toHaveAttribute('viewBox', '0 0 800 480');
      if (i < COUNT - 1) await user.click(next());
    }
    expect(next()).toBeDisabled();
  });

  it('steps with the arrow keys', async () => {
    const user = userEvent.setup();
    render(<CallStackRecursionStory />);
    screen.getByLabelText(/Call stack recursion story/).focus();
    await user.keyboard('{ArrowRight}{ArrowRight}');
    expect(screen.getByText(`Beat 3 / ${COUNT}`)).toBeInTheDocument();
    await user.keyboard('{ArrowLeft}');
    expect(screen.getByText(`Beat 2 / ${COUNT}`)).toBeInTheDocument();
  });

  it('is 2D only: no view toggle, no camera toolbar, no canvas', () => {
    const { container } = render(<CallStackRecursionStory />);
    expect(screen.queryAllByRole('radio')).toHaveLength(0);
    expect(screen.queryByRole('toolbar')).toBeNull();
    expect(screen.queryByRole('button', { name: /3d/i })).toBeNull();
    expect(container.querySelector('canvas')).toBeNull();
    expect(container).not.toHaveTextContent(/\b3D\b/i);
  });

  it('keeps the heap region on screen, empty', () => {
    render(<CallStackRecursionStory />);
    expect(drawing()).toHaveTextContent('HEAP');
    expect(drawing().querySelectorAll('[data-viz-label]')).toHaveLength(drawnFrames().length);
  });

  it('draws 12-unit labels at 10px or more from 1280 up', () => {
    const { container } = render(<CallStackRecursionStory />);
    const viewer = container.querySelector<HTMLElement>('[data-viz-viewer]')!;
    expect(viewer.parentElement!.className).toBe(STORY_SPLIT.viewer);
    expect(viewer.className).toContain('xl:h-[500px]');
    const box = { view: { width: 800, height: 480 }, inset: 2, height: 498 };
    for (const page of [1280, 1440, SPLIT_FROM]) {
      expect(labelPx(page, box), `${page}`).toBeGreaterThanOrEqual(10);
    }
  });

  it('opens the bounded program in the Playground, with the Stack & Heap lens, in a new tab', async () => {
    const user = userEvent.setup();
    render(<CallStackRecursionStory />);
    const link = screen.getByRole('link', { name: /Try it in the Playground/ });
    expect(link).toHaveAttribute('target', '_blank');
    const opens = () =>
      resolvePlaygroundStart(new URL(link.getAttribute('href')!, 'http://x').search);
    const start = opens();
    expect(start.example?.id).toBe('call-stack-recursion-story');
    expect(start.code).toBe(PLAYGROUND_CODE);
    expect(start.lens).toBe('stack-heap');
    expect(link.closest('p')).toHaveTextContent(
      'the first half of this program opens there with the Stack & Heap lens, already run, at the step that matches this beat. Step through it and watch rest fill in as the frames pop. Then change factorial(3) to factorial(0): with Trace on, the run stops at its step limit; with Trace off, it runs until the engine reports the overflow.'
    );
    for (const [i, beat] of STORY_BEATS.entries()) {
      if (i > 0) await user.click(next());
      expect(opens().step, beat.id).toBe(beat.playgroundStep);
    }
    // The overflow is not in that program: the link opens it as it is, not yet run
    expect(opens().step).toBeUndefined();
    expect(link.closest('p')).toHaveTextContent(
      'opens there with the Stack & Heap lens. Run it and watch rest fill in as the frames pop.'
    );
  });
});
