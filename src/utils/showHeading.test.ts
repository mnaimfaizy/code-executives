import { afterEach, describe, expect, it, vi } from 'vitest';
import { showHeading } from './showHeading';

describe('showHeading', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('scrolls to the heading and moves the focus to it', () => {
    document.body.innerHTML = '<h2 id="caching">Caching</h2>';
    const heading = document.getElementById('caching') as HTMLElement;
    heading.scrollIntoView = vi.fn();

    showHeading('caching');

    expect(heading.scrollIntoView).toHaveBeenCalledOnce();
    expect(heading).toHaveFocus();
  });

  it('does nothing when the heading is not there', () => {
    expect(() => showHeading('missing')).not.toThrow();
  });
});
