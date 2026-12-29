import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import StoryCodePanel from './StoryCodePanel';

const LINES = [
  'function showPanel() {',
  "    button.addEventListener('click', () => console.log(rows.length));",
  '',
  '}',
];
const rows = () => [...screen.getByLabelText('Story code').children] as HTMLElement[];
const codeOf = (row: HTMLElement) => row.querySelector('code')!;

describe('StoryCodePanel', () => {
  it('wraps a long line instead of cutting it off, and keeps its text as it is', () => {
    const { container } = render(<StoryCodePanel lines={LINES} activeLine={2} />);
    expect(container.innerHTML).not.toContain('overflow-x-auto');
    rows().forEach((row, i) => {
      expect(codeOf(row).className).toContain('whitespace-pre-wrap');
      expect(codeOf(row).className).toContain('min-w-0');
      expect(codeOf(row).textContent).toBe(LINES[i] || ' ');
    });
  });

  it('starts the next row four characters further in than the line itself', () => {
    render(<StoryCodePanel lines={LINES} />);
    // The first row takes the indent back; its own spaces are in the text
    expect(codeOf(rows()[0]).style.paddingLeft).toBe('4ch');
    expect(codeOf(rows()[0]).style.textIndent).toBe('-4ch');
    expect(codeOf(rows()[1]).style.paddingLeft).toBe('8ch');
    expect(codeOf(rows()[1]).style.textIndent).toBe('-8ch');
  });

  it('has the number and the code in one row, so the highlight covers all of a wrapped line', () => {
    render(<StoryCodePanel lines={LINES} activeLine={8} firstLine={7} />);
    const active = rows()[1];
    expect(active).toHaveAttribute('aria-current', 'step');
    expect(active.className).toContain('bg-amber-400/20');
    expect([...active.children].map((e) => e.tagName)).toEqual(['SPAN', 'CODE']);
    expect(active.firstElementChild).toHaveTextContent('8');
    expect(rows().filter((row) => row.hasAttribute('aria-current'))).toHaveLength(1);
  });

  it('keeps room for the other parts, hidden from everyone', () => {
    const { container } = render(<StoryCodePanel lines={['a();']} otherParts={[LINES]} />);
    const hidden = container.querySelector('pre[aria-hidden="true"]')!;
    expect(hidden.className).toContain('invisible');
    expect(hidden.children).toHaveLength(LINES.length);
    // Both stand in the same grid cell, so the taller one gives the height
    for (const pre of container.querySelectorAll('pre'))
      expect(pre.className).toContain('col-start-1 row-start-1');
    expect(rows()).toHaveLength(1);
  });
});
