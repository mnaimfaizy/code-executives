import { useCallback, useRef, useState } from 'react';

const STORAGE_KEY = 'code-executives.playground.step-table';

const readOpen = (): boolean => {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === 'open';
  } catch {
    return false;
  }
};

/**
 * Whether the table under the drawing is open: one choice for every lens, remembered, so a
 * learner who reads the table opens it once.
 *
 * In a small pane the table lies below the edge, so pressing the button would seem to do
 * nothing: `regionRef` scrolls it into view. A table that is open from before stays where it is.
 */
export function useStepTable(): {
  open: boolean;
  toggle: () => void;
  regionRef: (region: HTMLDivElement | null) => void;
} {
  const [open, setOpen] = useState(readOpen);
  const justOpened = useRef(false);
  const toggle = useCallback((): void => {
    const next = !open;
    setOpen(next);
    justOpened.current = next;
    try {
      window.localStorage.setItem(STORAGE_KEY, next ? 'open' : 'closed');
    } catch {
      // Storage unavailable (private mode): the choice just isn't remembered.
    }
  }, [open]);
  const regionRef = useCallback((region: HTMLDivElement | null): void => {
    if (!region || !justOpened.current) return;
    justOpened.current = false;
    region.scrollIntoView?.({ block: 'nearest' });
  }, []);
  return { open, toggle, regionRef };
}
