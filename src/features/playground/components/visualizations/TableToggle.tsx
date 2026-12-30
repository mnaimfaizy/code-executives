import React from 'react';
import { Table2 } from 'lucide-react';

interface TableToggleProps {
  open: boolean;
  onToggle: () => void;
  /** The id of the table it opens */
  controls: string;
}

/** Opens the table under a lens's drawing. */
const TableToggle: React.FC<TableToggleProps> = ({ open, onToggle, controls }) => (
  <button
    type="button"
    aria-expanded={open}
    aria-controls={open ? controls : undefined}
    onClick={onToggle}
    onKeyDown={(e) => {
      // Space presses this button; it does not reach the Playground, where it plays the steps
      if (e.key === ' ') e.stopPropagation();
    }}
    className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors max-md:min-h-10 ${
      open
        ? 'border-indigo-600 bg-indigo-600 text-white'
        : 'border-[#2a2a4e] bg-[#12122a] text-[#b8b8e0] hover:bg-[#1e1e42]'
    }`}
  >
    <Table2 className="h-3.5 w-3.5" aria-hidden />
    Table
  </button>
);

export default TableToggle;
