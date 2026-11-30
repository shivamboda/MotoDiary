import { createPortal } from 'react-dom';
import { Plus } from 'lucide-react';
import { tapHaptic } from '../utils/haptics';

/**
 * The main "add" action, always in the same spot above the bottom menu.
 * Rendered straight into <body> so no animated/transformed page wrapper can
 * capture its fixed positioning (which pinned it to the bottom of the page).
 */
export function Fab({ label, onClick }: { label: string; onClick: () => void }) {
  return createPortal(
    <button
      className="fab"
      aria-label={label}
      onClick={() => {
        tapHaptic();
        onClick();
      }}
    >
      <Plus size={22} strokeWidth={2.5} />
      {label}
    </button>,
    document.body,
  );
}
