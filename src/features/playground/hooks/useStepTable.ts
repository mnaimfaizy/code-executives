import { useCallback, useState } from 'react';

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
 */
export function useStepTable(): { open: boolean; toggle: () => void } {
  const [open, setOpen] = useState(readOpen);
  const toggle = useCallback((): void => {
    const next = !open;
    setOpen(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next ? 'open' : 'closed');
    } catch {
      // Storage unavailable (private mode): the choice just isn't remembered.
    }
  }, [open]);
  return { open, toggle };
}
