import type { ConsoleEntry } from '../types';

/** A Console entry as one text: everything the call was given, with spaces between */
export const entryText = (entry: ConsoleEntry): string =>
  entry.args.map((arg) => String(arg)).join(' ');
