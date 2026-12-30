import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { traceSync } from '../../tracer';
import StepNarration, { NARRATION_DELAY_MS } from './StepNarration';

const { steps } = traceSync('let a = 1;\nlet b = 2;\nlet c = 3;');

const region = () => screen.getByTestId('step-narration');
const wait = (ms = NARRATION_DELAY_MS) => act(() => vi.advanceTimersByTime(ms));

function enterFullscreen(element: Element | null): void {
  Object.defineProperty(document, 'fullscreenElement', { configurable: true, value: element });
  act(() => {
    document.dispatchEvent(new Event('fullscreenchange'));
  });
}

describe('StepNarration', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    Reflect.deleteProperty(document, 'fullscreenElement');
  });

  it('is a polite live region that is there before anything is said', () => {
    render(<StepNarration steps={[]} index={0} isPlaying={false} />);
    expect(region()).toHaveAttribute('aria-live', 'polite');
    expect(region()).toHaveAttribute('aria-atomic', 'true');
    expect(region()).toHaveClass('sr-only');
    expect(region()).toBeEmptyDOMElement();
  });

  it('says a note after the step', () => {
    render(<StepNarration steps={steps} index={2} isPlaying={false} note="A question." />);
    wait();
    expect(region()).toHaveTextContent('Step 3 of 4, line 2: b in global is 2. A question.');
  });

  it('says the step in the same region, and clears it with the trace', () => {
    const { rerender } = render(<StepNarration steps={[]} index={0} isPlaying={false} />);
    const before = region();
    rerender(<StepNarration steps={steps} index={2} isPlaying={false} />);
    wait();
    expect(region()).toBe(before);
    expect(region()).toHaveTextContent('Step 3 of 4, line 2: b in global is 2.');
    rerender(<StepNarration steps={[]} index={0} isPlaying={false} />);
    wait();
    expect(region()).toBeEmptyDOMElement();
  });

  it('skips the steps a held key passes', () => {
    const { rerender } = render(<StepNarration steps={steps} index={0} isPlaying={false} />);
    wait();
    for (const index of [1, 2, 3]) {
      rerender(<StepNarration steps={steps} index={index} isPlaying={false} />);
      wait(NARRATION_DELAY_MS - 50);
      expect(region()).toHaveTextContent('the run starts');
    }
    wait();
    expect(region()).toHaveTextContent('c in global is 3');
  });

  it('is quiet while the steps play, and says the one they stop on', () => {
    const { rerender } = render(<StepNarration steps={steps} index={0} isPlaying={false} />);
    wait();
    rerender(<StepNarration steps={steps} index={0} isPlaying />);
    rerender(<StepNarration steps={steps} index={1} isPlaying />);
    wait(5_000);
    expect(region()).toHaveTextContent('the run starts');
    rerender(<StepNarration steps={steps} index={1} isPlaying={false} />);
    wait();
    expect(region()).toHaveTextContent('a in global is 1');
  });

  it('moves into a lens in full screen, where the rest of the page is hidden, and back', () => {
    render(
      <div data-theme="playground">
        <div data-testid="lens" />
        <StepNarration steps={steps} index={1} isPlaying={false} />
      </div>
    );
    wait();
    const lens = screen.getByTestId('lens');
    enterFullscreen(lens);
    expect(lens).toContainElement(region());
    expect(region()).toHaveTextContent('a in global is 1');
    enterFullscreen(null);
    expect(lens).not.toContainElement(region());
  });
});
