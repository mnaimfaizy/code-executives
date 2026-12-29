import { describe, expect, it } from 'vitest';
import { SPLIT_FROM, storyContentWidth } from '../../../../shared/components/viz/storyLayout';
import { LAYOUTS } from '../visualizations/2d/doesEveryRequestReachTheDatabaseGeometry';
import { STORY_CODE } from '../../utils/doesEveryRequestReachTheDatabaseStory';
import {
  DRAWING_MAX,
  DRAWING_MAX_PX,
  SPLIT,
  VIEWER_SHARE,
} from './doesEveryRequestReachTheDatabaseSplit';

/** `gap-3`, and the viewer box's border. */
const GAP = 12;
const BORDER = 2;
/** From `sm` to `lg` the page has no sidebar and takes this much from the width. */
const CHROME_NO_SIDEBAR = 146;

const contentWidth = (page: number) =>
  page < 1024 ? page - CHROME_NO_SIDEBAR : storyContentWidth(page);
const columnWidth = (page: number, share: number) =>
  page >= SPLIT_FROM ? share * (contentWidth(page) - GAP) : contentWidth(page);
const drawingWidth = (page: number) =>
  Math.min(DRAWING_MAX_PX, columnWidth(page, VIEWER_SHARE) - BORDER);

describe('the drawing beside its code', () => {
  it.each([640, 768, 1023, 1024, 1280, 1440, 1535, 1536, 1920])(
    'has labels of 10px or more at %i px',
    (page) => {
      expect((12 * drawingWidth(page)) / LAYOUTS.landscape.view.width).toBeGreaterThanOrEqual(10);
    }
  );

  it('leaves the longest line of code room without scrolling, from 640px up', () => {
    const longest = Math.max(...STORY_CODE.split('\n').map((line) => line.length));
    expect(longest).toBe(57);
    // 12.5px code font, the 36px line number, `pr-4` and the panel's border
    const needs = longest * 0.6021 * 12.5 + 36 + 16 + 2;
    for (const page of [640, 768, 1024, 1280, 1536, 1920])
      expect(columnWidth(page, 1 - VIEWER_SHARE), `${page}`).toBeGreaterThan(needs);
  });

  it('has the classes that these numbers describe', () => {
    expect(SPLIT.viewer).toContain(`2xl:w-[${Math.round(VIEWER_SHARE * 100)}%]`);
    expect(SPLIT.code).toContain('2xl:w-[45%]');
    expect(DRAWING_MAX).toContain(`max-w-[${DRAWING_MAX_PX}px]`);
  });
});
