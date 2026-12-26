import { useSyncExternalStore } from 'react';

/** Below Tailwind's `sm` (640px): the same screens the `max-sm:` classes apply to. */
export const PHONE_QUERY = '(max-width: 639px)';

const subscribe = (onChange: () => void) => {
  const query = window.matchMedia(PHONE_QUERY);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
};

const isPhone = () => window.matchMedia(PHONE_QUERY).matches;

/**
 * True while the page is narrower than Tailwind's `sm`. Follows rotation and resizing, and is
 * right on the first render, so a phone never sees the wide layout first.
 */
export const usePhoneScreen = (): boolean => useSyncExternalStore(subscribe, isPhone, () => false);

export default usePhoneScreen;
