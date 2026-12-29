/** Room left between the entries and the panel's edge. */
const GAP = 8;

/**
 * Where a transcript panel scrolls to for the current beat's entries, taken as one block: its end
 * is in view, but a block higher than the panel shows from its start, so no first line is missed.
 */
export function transcriptScrollTop(block: { top: number; bottom: number }, panelHeight: number) {
  return Math.min(block.bottom - panelHeight + GAP, block.top - GAP);
}
