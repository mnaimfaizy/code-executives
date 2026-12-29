import { describe, expect, it } from 'vitest';
import { transcriptScrollTop } from './transcriptScroll';

describe('transcriptScrollTop', () => {
  it('shows the end of a beat that fits the panel', () => {
    expect(transcriptScrollTop({ top: 500, bottom: 600 }, 288)).toBe(320);
  });

  it('shows a beat higher than the panel from its start', () => {
    expect(transcriptScrollTop({ top: 500, bottom: 900 }, 288)).toBe(492);
  });
});
