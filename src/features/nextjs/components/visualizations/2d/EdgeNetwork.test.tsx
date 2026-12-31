import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import EdgeNetwork from './EdgeNetwork';

const label = (name: string) => screen.getByText(name, { selector: 'text' });

describe('EdgeNetwork', () => {
  it('colours a dot by its status and a ring by its load, with classes that work on SVG', () => {
    const { container } = render(<EdgeNetwork region="global" />);

    for (const shape of container.querySelectorAll('svg circle')) {
      expect(shape.getAttribute('fill') ?? '').not.toMatch(/^bg-/);
      expect(shape.getAttribute('stroke') ?? '').not.toMatch(/^bg-/);
    }
    const [dot, ring] = label('São Paulo').parentElement!.querySelectorAll('circle');
    expect(dot).toHaveClass('fill-yellow-500');
    expect(ring).toHaveClass('stroke-green-500');
    expect(label('London').parentElement!.querySelector('circle')).toHaveClass('fill-green-500');
  });

  it('keeps the names of close neighbours apart', () => {
    render(<EdgeNetwork region="global" />);

    expect(label('London')).toHaveAttribute('text-anchor', 'end');
    expect(label('Frankfurt')).toHaveAttribute('text-anchor', 'start');
    expect(Number(label('You').getAttribute('y'))).toBeGreaterThan(
      Number(label('New York').getAttribute('y')) + 12
    );
  });
});
