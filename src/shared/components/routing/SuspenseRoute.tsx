import { Suspense } from 'react';
import type { ReactElement } from 'react';
import { LoadingFallback } from '../feedback/LoadingFallback';

interface SuspenseRouteProps {
  children: ReactElement;
  fallback?: ReactElement;
  variant?: 'spinner' | 'skeleton-page' | 'skeleton-section';
}

/**
 * Suspense boundary for a lazy page, with a skeleton as the default fallback.
 *
 * The fallback shows only while the page's code loads. Do not show it again on a navigation inside
 * the page: the document gets short for a moment, and the browser then can't restore the scroll
 * position on Back and Forward.
 */
export const SuspenseRoute: React.FC<SuspenseRouteProps> = ({
  children,
  fallback,
  variant = 'skeleton-page',
}) => (
  <Suspense
    fallback={fallback ?? <LoadingFallback variant={variant} message="Loading content..." />}
  >
    {children}
  </Suspense>
);

export default SuspenseRoute;
