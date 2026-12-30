import { useMediaQuery } from './useMediaQuery';

/** Below Tailwind's `sm` (640px): the same screens the `max-sm:` classes apply to. */
export const PHONE_QUERY = '(max-width: 639px)';

/**
 * True while the page is narrower than Tailwind's `sm`. Follows rotation and resizing, and is
 * right on the first render, so a phone never sees the wide layout first.
 */
export const usePhoneScreen = (): boolean => useMediaQuery(PHONE_QUERY);

export default usePhoneScreen;
