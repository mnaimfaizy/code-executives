import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { mockScreen, restoreScreen } from '../../../test/mockScreen';
import { traceSync } from '../tracer';
import { useTrace } from './useTrace';

const trace = traceSync('let a = 1;\na = 2;\na = 3;\na = 4;\na = 5;');
const last = trace.steps.length - 1;

function open(gate: number | null) {
  const hook = renderHook(({ gate }) => useTrace(gate), { initialProps: { gate } });
  act(() => hook.result.current.loadTrace(trace));
  return hook;
}

describe('useTrace with a gate', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    mockScreen({});
  });
  afterEach(() => {
    vi.useRealTimers();
    restoreScreen();
  });

  it('lets no way of stepping past the gate', () => {
    const { result } = open(3);
    act(() => result.current.lastStep());
    expect(result.current.index).toBe(2);
    act(() => result.current.nextStep());
    expect(result.current.index).toBe(2);
    act(() => result.current.goToStep(last));
    expect(result.current.index).toBe(2);
    act(() => result.current.firstStep());
    expect(result.current.index).toBe(0);
  });

  it('stops playing as it arrives at the gate', () => {
    const { result } = open(3);
    act(() => result.current.play());
    act(() => vi.advanceTimersByTime(500));
    expect(result.current).toMatchObject({ index: 1, isPlaying: true });
    act(() => vi.advanceTimersByTime(500));
    expect(result.current).toMatchObject({ index: 2, isPlaying: false });
    act(() => vi.advanceTimersByTime(5000));
    expect(result.current.index).toBe(2);
  });

  it('opens at the gate’s step, and the rest is open once the gate is gone', () => {
    const { result, rerender } = open(3);
    act(() => result.current.lastStep());
    act(() => result.current.passGate());
    expect(result.current.index).toBe(3);
    rerender({ gate: null });
    act(() => result.current.lastStep());
    expect(result.current.index).toBe(last);
  });

  it('plays to the end without a gate', () => {
    const { result } = open(null);
    act(() => result.current.play());
    act(() => vi.advanceTimersByTime(500 * (last + 1)));
    expect(result.current).toMatchObject({ index: last, isPlaying: false });
  });
});
