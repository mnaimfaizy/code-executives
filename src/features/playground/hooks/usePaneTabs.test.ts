import { afterEach, describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { mockScreen, restoreScreen } from '../../../test/mockScreen';
import { TABBED_QUERY, usePaneTabs } from './usePaneTabs';

const FREE_PLAY = { front: 'editor', side: 'console' } as const;
const EXERCISE = { front: 'task', side: 'task' } as const;

const renderTabs = (tabbed: boolean, start: Parameters<typeof usePaneTabs>[0]) => {
  mockScreen({ [TABBED_QUERY]: tabbed });
  return renderHook(() => usePaneTabs(start)).result;
};

describe('usePaneTabs', () => {
  afterEach(restoreScreen);

  it('is tabbed below 768px, the screens Tailwind’s max-md: applies to', () => {
    expect(TABBED_QUERY).toBe('(max-width: 767px)');
    expect(renderTabs(true, FREE_PLAY).current.tabbed).toBe(true);
    expect(renderTabs(false, FREE_PLAY).current.tabbed).toBe(false);
  });

  it('brings the Task and the Console in front in the right pane too, and only those', () => {
    const tabs = renderTabs(true, FREE_PLAY);
    act(() => tabs.current.show('task'));
    expect(tabs.current).toMatchObject({ front: 'task', side: 'task' });
    act(() => tabs.current.show('trace'));
    expect(tabs.current).toMatchObject({ front: 'trace', side: 'task' });
  });

  it('shows the Trace for a traced run and the Console for another', () => {
    const tabs = renderTabs(true, FREE_PLAY);
    act(() => tabs.current.showRun(true));
    expect(tabs.current.front).toBe('trace');
    act(() => tabs.current.showRun(false));
    expect(tabs.current.front).toBe('console');
  });

  it('leaves a learner who reads the Console there', () => {
    const tabs = renderTabs(true, FREE_PLAY);
    act(() => tabs.current.show('console'));
    act(() => tabs.current.showRun(true));
    expect(tabs.current.front).toBe('console');
  });

  it('replaces an empty Trace with the Console, but takes nobody out of the Editor', () => {
    const tabs = renderTabs(true, FREE_PLAY);
    act(() => tabs.current.showRun(true));
    act(() => tabs.current.showNoSteps());
    expect(tabs.current.front).toBe('console');
    act(() => tabs.current.show('editor'));
    act(() => tabs.current.showNoSteps());
    expect(tabs.current.front).toBe('editor');
  });

  it('never moves the right pane of a wide window when code runs', () => {
    const tabs = renderTabs(false, EXERCISE);
    act(() => tabs.current.showRun(false));
    act(() => tabs.current.showNoSteps());
    expect(tabs.current).toMatchObject(EXERCISE);
  });
});
