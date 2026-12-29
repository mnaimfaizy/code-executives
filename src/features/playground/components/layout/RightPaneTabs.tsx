import React from 'react';
import { Trash2 } from 'lucide-react';
import PaneTabList, { type PaneTabItem } from './PaneTabList';

export type SidePaneTab = 'task' | 'console';

interface RightPaneTabsProps {
  active: SidePaneTab;
  onChange: (tab: SidePaneTab) => void;
  /** The Task and Console tabs. In a narrow window they are in the row of all the panes. */
  tabs: ReadonlyArray<PaneTabItem<SidePaneTab>>;
  /** False when that row is above the panes, so this one is left out */
  showTabs?: boolean;
  onClearConsole: () => void;
  task: React.ReactNode;
  console: React.ReactNode;
}

/**
 * The right pane: the Task of an exercise and the Console, as two tabs, so neither takes
 * room from the lens.
 */
const RightPaneTabs: React.FC<RightPaneTabsProps> = ({
  active,
  onChange,
  tabs,
  showTabs = true,
  onClearConsole,
  task,
  console: consolePanel,
}) => (
  <div className="flex flex-col h-full">
    {showTabs && (
      <div
        className="flex items-center justify-between shrink-0"
        style={{
          height: '32px',
          borderBottom: '1px solid var(--pg-border)',
          background: 'var(--pg-bg-surface)',
        }}
      >
        <PaneTabList label="Task and Console" tabs={tabs} active={active} onChange={onChange} />
        {active === 'console' && (
          <button
            type="button"
            onClick={onClearConsole}
            className="p-1 mr-2 rounded hover:bg-white/10"
            style={{ color: 'var(--pg-text-muted)' }}
            aria-label="Clear console"
            title="Clear console (Ctrl+L)"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    )}

    <div
      role="tabpanel"
      id="pg-tabpanel-task"
      aria-labelledby="pg-tab-task"
      hidden={active !== 'task'}
      className="flex-1 min-h-0"
    >
      {active === 'task' && task}
    </div>
    <div
      role="tabpanel"
      id="pg-tabpanel-console"
      aria-labelledby="pg-tab-console"
      hidden={active !== 'console'}
      className="flex-1 min-h-0"
    >
      {active === 'console' && consolePanel}
    </div>
  </div>
);

export default RightPaneTabs;
