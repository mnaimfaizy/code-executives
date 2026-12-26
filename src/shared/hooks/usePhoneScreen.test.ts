import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { PHONE_QUERY, usePhoneScreen } from './usePhoneScreen';

const original = window.matchMedia;

/** A media query list whose answer the test can change, as a rotation would. */
function mockScreen(phone: boolean) {
  const listeners = new Set<() => void>();
  const query = {
    matches: phone,
    addEventListener: vi.fn((_: string, listener: () => void) => listeners.add(listener)),
    removeEventListener: vi.fn((_: string, listener: () => void) => listeners.delete(listener)),
  };
  const matchMedia = vi.fn(() => query as unknown as MediaQueryList);
  window.matchMedia = matchMedia;
  return {
    listeners,
    matchMedia,
    turn(next: boolean) {
      query.matches = next;
      listeners.forEach((listener) => listener());
    },
  };
}

describe('usePhoneScreen', () => {
  afterEach(() => {
    window.matchMedia = original;
  });

  it('is false with the test setup’s matchMedia', () => {
    expect(renderHook(() => usePhoneScreen()).result.current).toBe(false);
  });

  it('asks for the screens below Tailwind’s sm, and is right on the first render', () => {
    const { matchMedia } = mockScreen(true);
    const seen: boolean[] = [];
    renderHook(() => seen.push(usePhoneScreen()));
    expect(seen[0]).toBe(true);
    expect(PHONE_QUERY).toBe('(max-width: 639px)');
    expect(matchMedia).toHaveBeenCalledWith(PHONE_QUERY);
  });

  it('follows a rotation or a resize', () => {
    const screen = mockScreen(true);
    const { result } = renderHook(() => usePhoneScreen());
    act(() => screen.turn(false));
    expect(result.current).toBe(false);
    act(() => screen.turn(true));
    expect(result.current).toBe(true);
  });

  it('stops listening on unmount', () => {
    const { listeners } = mockScreen(false);
    const { unmount } = renderHook(() => usePhoneScreen());
    expect(listeners.size).toBe(1);
    unmount();
    expect(listeners.size).toBe(0);
  });
});
