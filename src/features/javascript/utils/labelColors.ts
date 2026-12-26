/**
 * One colour per label, given out in order of first use, so a function in the Memory Heap
 * editor, its lines in the output and its objects in the drawing are told apart.
 */

/** Visually distinct colours with good contrast on a light background. */
const PALETTE = [
  '#60a5fa', // blue
  '#f59e0b', // amber
  '#34d399', // emerald
  '#f472b6', // pink
  '#f87171', // red
  '#a78bfa', // violet
  '#22d3ee', // cyan
  '#fb923c', // orange
  '#4ade80', // green
  '#93c5fd', // light blue
  '#facc15', // yellow
  '#c084fc', // purple
];

const colors = new Map<string, string>();

export function colorForLabel(label: string): string {
  let color = colors.get(label);
  if (color === undefined) {
    color = PALETTE[colors.size % PALETTE.length];
    colors.set(label, color);
  }
  return color;
}

export function resetLabelColors(): void {
  colors.clear();
}
