import { vi } from 'vitest';

const original = window.matchMedia;

/**
 * Answers `matchMedia` from the given queries (any other one does not match), and lets a test
 * change an answer, as turning the device or resizing the window would. Undo it with
 * `restoreScreen`.
 */
export function mockScreen(matching: Record<string, boolean>): {
  set: (query: string, matches: boolean) => void;
} {
  const answers: Record<string, boolean> = { ...matching };
  const listeners = new Map<string, Set<() => void>>();
  const listenersOf = (query: string): Set<() => void> => {
    if (!listeners.has(query)) listeners.set(query, new Set());
    return listeners.get(query)!;
  };
  window.matchMedia = vi.fn(
    (query: string) =>
      ({
        media: query,
        get matches() {
          return answers[query] ?? false;
        },
        addEventListener: (_: string, listener: () => void) => listenersOf(query).add(listener),
        removeEventListener: (_: string, listener: () => void) =>
          listenersOf(query).delete(listener),
      }) as unknown as MediaQueryList
  );
  return {
    set(query, matches) {
      answers[query] = matches;
      listenersOf(query).forEach((listener) => listener());
    },
  };
}

export function restoreScreen(): void {
  window.matchMedia = original;
}
