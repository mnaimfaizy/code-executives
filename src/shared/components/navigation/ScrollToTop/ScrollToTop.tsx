import { useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

/**
 * Shows a newly opened page or section from its top. Rendered once, in `App`.
 *
 * It leaves the position alone on Back, Forward and a reload (the browser restores it), for a
 * link with a hash, and when only another search param changes, such as `scenario`.
 */
const ScrollToTop: React.FC = () => {
  const { pathname, search, hash } = useLocation();
  const navigation = useNavigationType();
  const view = `${pathname}?section=${new URLSearchParams(search).get('section') ?? ''}`;
  const shownView = useRef(view);

  // A layout effect, so that code that scrolls by itself in an effect (ScenarioGallery) comes later
  useLayoutEffect(() => {
    if (shownView.current === view) return;
    shownView.current = view;
    if (navigation === 'POP' || hash) return;
    // 'instant': a jump, never an animation, whatever the motion setting
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [view, navigation, hash]);

  return null;
};

export default ScrollToTop;
