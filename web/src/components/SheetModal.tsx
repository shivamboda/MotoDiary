import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useBackClose } from '../utils/backButton';

/**
 * Tall slide-up panel for forms (e.g. Edit bike). Scrolls on its own, closes with the X,
 * Cancel or the Android back button. Tapping outside does NOT close it, so edits aren't lost.
 */
export function SheetModal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useBackClose(true, onClose);
  return createPortal(
    <div className="sheet-backdrop">
      <div className="sheet sheet-tall" role="dialog" aria-modal="true" aria-label={title}>
        <div className="sheet-tall-header">
          <h3 style={{ fontSize: '20px', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>{title}</h3>
          <button className="icon-btn" onClick={onClose} aria-label="Close" style={{ width: '38px', height: '38px', boxShadow: 'none' }}>
            <X size={18} />
          </button>
        </div>
        <div className="sheet-tall-body">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
