import React from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import MemoryHeap2D from './MemoryHeap2D';

/** WCAG contrast of a hex colour on white, the panel the heap's text sits on. */
function contrastOnWhite(hex: string | null): number {
  const channels = /^#(..)(..)(..)$/.exec(hex ?? '')?.slice(1);
  if (!channels) throw new Error(`Not an opaque hex colour: ${hex}`);
  const [r, g, b] = channels.map((channel) => {
    const value = parseInt(channel, 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05);
}

describe('MemoryHeap2D', () => {
  it.each(['Heap Memory Empty', 'Objects will be allocated here', /^Available: /, /% used$/])(
    'shows %s in a colour that can be read on the white panel',
    (text) => {
      render(<MemoryHeap2D />);
      expect(contrastOnWhite(screen.getByText(text).getAttribute('fill'))).toBeGreaterThan(4.5);
    }
  );
});
