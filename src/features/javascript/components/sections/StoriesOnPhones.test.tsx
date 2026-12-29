import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import StackHeapStory from './StackHeapStory';
import CallStackRecursionStory from './CallStackRecursionStory';
import GarbageCollectionStory from './GarbageCollectionStory';
import GenerationalCollectionStory from './GenerationalCollectionStory';
import MemoryLeaksListenerStory from './MemoryLeaksListenerStory';
import EventLoopStory from './EventLoopStory';
import WhereACallbackWaitsStory from './WhereACallbackWaitsStory';
import TokensToTreeStory from './TokensToTreeStory';
import FrozenPageScenario from './FrozenPageScenario';
import { STORY_PHONE_BLEED } from '../../../../shared/components/viz/storyLayout';

const original = window.matchMedia;

/** A screen the test can turn: only the phone query follows it. */
function mockScreen(phone: boolean) {
  let matches = phone;
  const listeners = new Set<() => void>();
  window.matchMedia = vi.fn((query: string) => {
    const isPhoneQuery = query === '(max-width: 639px)';
    return {
      get matches() {
        return isPhoneQuery && matches;
      },
      addEventListener: (_: string, listener: () => void) => {
        if (isPhoneQuery) listeners.add(listener);
      },
      removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
    } as unknown as MediaQueryList;
  });
  return (next: boolean) =>
    act(() => {
      matches = next;
      listeners.forEach((listener) => listener());
    });
}

const viewBox = () =>
  screen
    .getByRole('img', { name: /^(Stack and heap|Event loop|Tokens and trees): / })
    .getAttribute('viewBox')!
    .split(' ')
    .map(Number);

describe.each([
  ['StackHeapStory', StackHeapStory, 800],
  ['CallStackRecursionStory', CallStackRecursionStory, 800],
  ['GarbageCollectionStory', GarbageCollectionStory, 800],
  ['GenerationalCollectionStory', GenerationalCollectionStory, 900],
  ['MemoryLeaksListenerStory', MemoryLeaksListenerStory, 1030],
  ['EventLoopStory', EventLoopStory, 818],
  ['WhereACallbackWaitsStory', WhereACallbackWaitsStory, 818],
  ['TokensToTreeStory', TokensToTreeStory, 720],
  ['FrozenPageScenario', FrozenPageScenario, 818],
])('%s on a phone', (_, Story, landscapeWidth) => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => {
    window.matchMedia = original;
  });

  it('draws in portrait below sm and in landscape above, and keeps the beat when the phone turns', async () => {
    const turn = mockScreen(true);
    const user = userEvent.setup();
    render(<Story />);
    const [, , width, height] = viewBox();
    expect(width).toBe(444);
    // Every landscape drawing is less than 0.7 as high as it is wide
    expect(height / width).toBeGreaterThan(0.8);

    await user.click(screen.getByRole('button', { name: 'Next beat' }));
    expect(viewBox()).toEqual([0, 0, width, height]);

    turn(false);
    expect(viewBox()[2]).toBe(landscapeWidth);
    expect(screen.getByText(/^Beat 2( \/|$)/)).toBeInTheDocument();
    turn(true);
    expect(viewBox()).toEqual([0, 0, width, height]);
  });

  it('takes the page’s full width', () => {
    mockScreen(true);
    render(<Story />);
    const section = screen.getByLabelText(/(story|scenario)\. Use the left and right arrow keys/);
    expect(section.className).toContain(STORY_PHONE_BLEED);
  });
});
