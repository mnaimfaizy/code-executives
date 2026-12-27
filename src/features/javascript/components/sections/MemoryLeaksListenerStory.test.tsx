import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MemoryLeaksListenerStory from './MemoryLeaksListenerStory';
import {
  PLAYGROUND_CODE,
  STORY_BEATS,
  STORY_CODE,
  getReferences,
  withState,
} from '../../utils/memoryLeaksListenerStory';
import { resolvePlaygroundStart } from '../../../playground/utils/playgroundStart';
import { storyContentWidth } from '../../../../shared/components/viz/storyLayout';

const COUNT = STORY_BEATS.length;

const next = () => screen.getByRole('button', { name: 'Next beat' });
const previous = () => screen.getByRole('button', { name: 'Previous beat' });
const drawing = () => screen.getByRole('img', { name: /^Stack and heap: / });
const drawn = (selector: string) => [...drawing().querySelectorAll(selector)];
/** The ids of the heap objects carrying a tag; a frame, which shows no id, is `frame`. */
const tagged = (tag: string) =>
  drawn('[data-viz-label]')
    .filter((g) => [...g.querySelectorAll('text')].some((t) => t.textContent === tag))
    .map((g) => g.querySelector('tspan')?.textContent?.trim().slice(1) ?? 'frame');

describe('MemoryLeaksListenerStory', () => {
  it('starts on beat 1 and steps forward and back', async () => {
    const user = userEvent.setup();
    render(<MemoryLeaksListenerStory />);
    expect(screen.getByText(new RegExp(`^An ${COUNT}-beat story\\.`))).toBeInTheDocument();
    expect(screen.getByText(`Beat 1 / ${COUNT}`)).toBeInTheDocument();
    expect(previous()).toBeDisabled();

    await user.click(next());
    expect(screen.getByRole('heading', { name: STORY_BEATS[1].title })).toBeInTheDocument();
    expect(screen.getByText(`Beat 2 / ${COUNT}`)).toBeInTheDocument();

    await user.click(previous());
    expect(screen.getByRole('heading', { name: STORY_BEATS[0].title })).toBeInTheDocument();
  });

  it("shows every beat's title, caption, line and drawing, in order, at one drawing size", async () => {
    const user = userEvent.setup();
    render(<MemoryLeaksListenerStory />);
    const lines = STORY_CODE.split('\n');

    for (const [i, beat] of STORY_BEATS.entries()) {
      expect(screen.getByText(`Beat ${i + 1} / ${COUNT}`)).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: beat.title })).toBeInTheDocument();
      expect(screen.getByText(beat.caption)).toBeInTheDocument();
      expect(drawing()).toHaveAttribute('aria-label', `Stack and heap: ${beat.title}`);
      const current = screen.getByLabelText('Story code').querySelectorAll('[aria-current="step"]');
      expect(current).toHaveLength(1);
      expect(current[0].querySelector('code')!.textContent).toBe(lines[beat.line - 1]);

      expect(drawing()).toHaveAttribute('viewBox', '0 0 1030 480');
      expect(drawn('[data-viz-entity="frame"]'), beat.id).toHaveLength(beat.frames.length);
      // Every reference has its arrow, and no label is cut short
      expect(
        drawn('[data-viz-ref]').map((path) => path.getAttribute('data-viz-ref')),
        beat.id
      ).toEqual(getReferences(beat).map((reference) => reference.id));
      expect(drawing().textContent, beat.id).not.toContain('…');
      // The collector's work, read off the drawing
      expect(tagged('MARKED'), beat.id).toEqual(beat.gcPhase ? withState(beat, 'marked') : []);
      expect(tagged('UNMARKED'), beat.id).toEqual(withState(beat, 'unmarked'));
      expect(tagged('RECLAIMED'), beat.id).toEqual(withState(beat, 'collected'));
      expect(tagged('ROOT'), beat.id).toEqual(beat.gcPhase === 'mark' ? ['frame'] : []);
      // Beat 9 asks whether the panel is kept: the drawing must not answer first
      expect(drawn('[data-viz-unreachable]'), beat.id).toHaveLength(0);
      if (i < COUNT - 1) await user.click(next());
    }
    expect(next()).toBeDisabled();
  });

  it('steps with the arrow keys', async () => {
    const user = userEvent.setup();
    render(<MemoryLeaksListenerStory />);
    screen.getByLabelText(/Memory leaks story/).focus();
    await user.keyboard('{ArrowRight}{ArrowRight}');
    expect(screen.getByText(`Beat 3 / ${COUNT}`)).toBeInTheDocument();
    await user.keyboard('{ArrowLeft}');
    expect(screen.getByText(`Beat 2 / ${COUNT}`)).toBeInTheDocument();
  });

  it('is 2D only: no view toggle, no camera toolbar, no canvas', () => {
    const { container } = render(<MemoryLeaksListenerStory />);
    expect(screen.queryAllByRole('radio')).toHaveLength(0);
    expect(screen.queryByRole('toolbar')).toBeNull();
    expect(container.querySelector('canvas')).toBeNull();
    expect(container).not.toHaveTextContent(/\b3D\b/i);
  });

  it('keeps the code above the picture, and draws 12-unit labels at 10px or more from 1280 up', () => {
    const { container } = render(<MemoryLeaksListenerStory />);
    const viewer = container.querySelector<HTMLElement>('[data-viz-viewer]')!;
    const column = viewer.parentElement!;
    // Never split, and no fixed height: the width alone sets the size of the drawing.
    expect(column.parentElement!.className).toBe('flex min-w-0 flex-col gap-3');
    expect(column.className).not.toMatch(/w-\[/);
    expect(viewer.className).not.toMatch(/h-\[/);
    for (const page of [1280, 1440, 1536, 1920]) {
      expect(12 * ((storyContentWidth(page) - 2) / 1030), `${page}`).toBeGreaterThanOrEqual(10);
    }
  });

  it('opens the Set version in the Playground, with the Stack & Heap lens, in a new tab', async () => {
    const user = userEvent.setup();
    render(<MemoryLeaksListenerStory />);
    const link = screen.getByRole('link', { name: /Try it in the Playground/ });
    expect(link).toHaveAttribute('target', '_blank');
    const opens = () =>
      resolvePlaygroundStart(new URL(link.getAttribute('href')!, 'http://x').search);
    const start = opens();
    expect(start.example?.id).toBe('memory-leaks-listener-story');
    expect(start.code).toBe(PLAYGROUND_CODE);
    expect(start.lens).toBe('stack-heap');
    expect(link.closest('p')).toHaveTextContent(
      'a small version of this program opens there, with a Set in place of the window’s list, because the Playground cannot see a real one. It is already run, at the step that matches this beat, and at the last step the panel is unreachable. Then delete line 6, run it again and see it stay.'
    );
    for (const [i, beat] of STORY_BEATS.entries()) {
      if (i > 0) await user.click(next());
      expect(opens().step, beat.id).toBe(beat.playgroundStep);
      if (beat.playgroundStep) continue;
      // A beat this version has no moment for: the program opens as it is, not yet run
      expect(link.closest('p')).toHaveTextContent(
        /Run it and watch the panel become unreachable at the end\. Then delete line 6 and see it stay\.$/
      );
    }
    // The line the text says to delete is the one that removes the listener
    expect(PLAYGROUND_CODE.split('\n')[5]).toContain('listeners.delete(fit)');
  });
});
