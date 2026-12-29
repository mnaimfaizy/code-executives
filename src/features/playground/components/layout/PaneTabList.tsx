import React, { useRef } from 'react';

export interface PaneTabItem<Id extends string> {
  id: Id;
  label: string;
  /** Marks the tab with a dot, and says why to a screen reader, such as "exercise open" */
  mark?: string;
  /** How many errors the pane holds, shown while another tab is in front */
  errors?: number;
}

interface PaneTabListProps<Id extends string> {
  label: string;
  tabs: ReadonlyArray<PaneTabItem<Id>>;
  active: Id;
  onChange: (tab: Id) => void;
  /** The tabs share the full width of the row */
  fill?: boolean;
}

/**
 * A row of tabs over panes. A tab with id `x` is `pg-tab-x` and controls `pg-tabpanel-x`.
 * Left and Right move between the tabs, round the ends, as in any tab list.
 */
function PaneTabList<Id extends string>({
  label,
  tabs,
  active,
  onChange,
  fill = false,
}: PaneTabListProps<Id>): React.ReactElement {
  const tabRefs = useRef<Partial<Record<Id, HTMLButtonElement | null>>>({});

  const handleKeyDown = (event: React.KeyboardEvent): void => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    // The page's own arrow keys step through the trace: not while a tab has the focus
    event.stopPropagation();
    const at = tabs.findIndex((tab) => tab.id === active);
    const by = event.key === 'ArrowRight' ? 1 : tabs.length - 1;
    const next = tabs[(at + by) % tabs.length].id;
    onChange(next);
    tabRefs.current[next]?.focus();
  };

  return (
    <div
      role="tablist"
      aria-label={label}
      className={`flex h-full ${fill ? 'w-full' : ''}`}
      onKeyDown={handleKeyDown}
    >
      {tabs.map((tab) => {
        const selected = tab.id === active;
        const errors = tab.errors ?? 0;
        return (
          <button
            key={tab.id}
            ref={(element) => {
              tabRefs.current[tab.id] = element;
            }}
            type="button"
            role="tab"
            id={`pg-tab-${tab.id}`}
            aria-selected={selected}
            aria-controls={`pg-tabpanel-${tab.id}`}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(tab.id)}
            className={`flex items-center gap-1.5 h-full text-xs font-medium ${
              fill ? 'flex-1 justify-center px-1' : 'px-3'
            }`}
            style={{
              fontFamily: 'var(--pg-font-mono)',
              color: selected ? 'var(--pg-text-primary)' : 'var(--pg-text-secondary)',
              borderBottom: `2px solid ${selected ? 'var(--pg-accent-blue)' : 'transparent'}`,
              background: selected ? 'var(--pg-bg-primary)' : 'transparent',
            }}
          >
            <span>{tab.label}</span>
            {tab.mark && (
              <>
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ background: 'var(--pg-accent-blue)' }}
                  aria-hidden="true"
                />
                <span className="sr-only">({tab.mark})</span>
              </>
            )}
            {!selected && errors > 0 && (
              <span
                className="px-1 rounded text-[10px]"
                style={{ background: 'var(--pg-accent-red)', color: 'var(--pg-bg-primary)' }}
              >
                {errors}
                <span className="sr-only">{errors === 1 ? ' error' : ' errors'}</span>
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export default PaneTabList;
