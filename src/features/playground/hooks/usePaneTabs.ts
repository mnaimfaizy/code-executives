import { useCallback, useState } from 'react';
import { useMediaQuery } from '../../../shared/hooks/useMediaQuery';
import type { SidePaneTab } from '../components/layout/RightPaneTabs';

/** Below Tailwind's `md` (768px): the same screens the `max-md:` classes apply to. */
export const TABBED_QUERY = '(max-width: 767px)';

/** True while the window is too narrow for three panes, so they are shown one at a time. */
export const useTabbedLayout = (): boolean => useMediaQuery(TABBED_QUERY);

/** What can be in front in a narrow window. The right pane's two tabs join the other panes. */
export type PaneTab = 'editor' | 'trace' | SidePaneTab;

interface PaneTabsState {
  /** The pane in front in a narrow window */
  front: PaneTab;
  /** The right pane's tab in a wide one */
  side: SidePaneTab;
}

const isSide = (tab: PaneTab): tab is SidePaneTab => tab === 'task' || tab === 'console';

const withFront = (state: PaneTabsState, front: PaneTab): PaneTabsState => ({
  front,
  side: isSide(front) ? front : state.side,
});

export interface PaneTabs extends PaneTabsState {
  /** True while the panes are tabs */
  tabbed: boolean;
  /** Put a tab in front. The Task and the Console also come in front in the right pane. */
  show: (tab: PaneTab) => void;
  /**
   * A run starts. In a narrow window its result would be behind the pane the learner is in, so
   * the Trace comes in front, or the Console for a run that records no steps. A learner who
   * is reading the Console stays there.
   */
  showRun: (traced: boolean) => void;
  /** A run ended without steps: the Console says why, so it replaces an empty Trace. */
  showNoSteps: () => void;
}

/** Which pane is in front in a narrow window, and which tab the right pane shows in a wide one. */
export function usePaneTabs(start: { front: PaneTab; side: SidePaneTab }): PaneTabs {
  const tabbed = useTabbedLayout();
  const [state, setState] = useState<PaneTabsState>(start);

  const show = useCallback((tab: PaneTab) => setState((prev) => withFront(prev, tab)), []);

  const showRun = useCallback(
    (traced: boolean) => {
      if (!tabbed) return;
      setState((prev) =>
        prev.front === 'console' ? prev : withFront(prev, traced ? 'trace' : 'console')
      );
    },
    [tabbed]
  );

  const showNoSteps = useCallback(() => {
    if (!tabbed) return;
    setState((prev) => (prev.front === 'trace' ? withFront(prev, 'console') : prev));
  }, [tabbed]);

  return { ...state, tabbed, show, showRun, showNoSteps };
}
