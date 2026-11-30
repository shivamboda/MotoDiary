import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, AlertTriangle, XCircle, Info, X } from 'lucide-react';
import { closeSheet, dismissToast, subscribe } from '../utils/feedback';
import type { Sheet, Toast, Tone } from '../utils/feedback';
import { useBackClose } from '../utils/backButton';

const TONE: Record<Tone, { color: string; Icon: typeof Info }> = {
  info: { color: 'var(--gold-accent)', Icon: Info },
  success: { color: '#20C997', Icon: CheckCircle2 },
  warning: { color: '#F59E0B', Icon: AlertTriangle },
  error: { color: '#F43F5E', Icon: XCircle },
};

function ToastView({ toast }: { toast: Toast }) {
  const { color, Icon } = TONE[toast.tone];
  useEffect(() => {
    const t = setTimeout(() => dismissToast(toast.id), toast.duration);
    return () => clearTimeout(t);
  }, [toast.id, toast.duration]);

  return (
    <div className="toast" role="status">
      <Icon size={20} color={color} style={{ flexShrink: 0, marginTop: '1px' }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        {toast.title && <div style={{ fontWeight: 700, marginBottom: '2px' }}>{toast.title}</div>}
        <div style={{ color: toast.title ? 'var(--toast-muted)' : undefined }}>{toast.message}</div>
      </div>
      {toast.action ? (
        <button
          className="toast-action"
          onClick={() => {
            toast.action!.onClick();
            dismissToast(toast.id);
          }}
        >
          {toast.action.label}
        </button>
      ) : (
        <button className="toast-close" aria-label="Dismiss" onClick={() => dismissToast(toast.id)}>
          <X size={16} />
        </button>
      )}
    </div>
  );
}

function SheetView({ sheet }: { sheet: Sheet }) {
  const [value, setValue] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const cancel = () => closeSheet(sheet.id, sheet.kind === 'number' ? null : false);
  const confirm = () => {
    if (sheet.kind === 'number') {
      const n = parseFloat(value);
      if (!(n > 0)) { inputRef.current?.focus(); return; }
      closeSheet(sheet.id, n);
    } else {
      closeSheet(sheet.id, true);
    }
  };

  useBackClose(true, cancel); // Android back button = Cancel
  useEffect(() => {
    if (sheet.kind === 'number') setTimeout(() => inputRef.current?.focus(), 250);
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') cancel(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sheet.id]);

  return (
    <div className="sheet-backdrop" onClick={cancel}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={sheet.title} onClick={e => e.stopPropagation()}>
        <div className="sheet-handle" />
        <h3 style={{ fontSize: '20px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: sheet.message ? '8px' : '20px' }}>{sheet.title}</h3>
        {sheet.message && (
          <p style={{ fontSize: '15px', color: 'var(--text-secondary)', lineHeight: 1.5, whiteSpace: 'pre-line', marginBottom: '20px' }}>{sheet.message}</p>
        )}
        {sheet.kind === 'number' && (
          <input
            ref={inputRef}
            type="number"
            inputMode="decimal"
            className="form-input"
            placeholder={sheet.placeholder}
            value={value}
            onChange={e => setValue(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') confirm(); }}
            style={{ marginBottom: '20px' }}
          />
        )}
        <div className="sheet-actions">
          <button className="btn-secondary" onClick={cancel}>{sheet.cancelLabel}</button>
          <button className={sheet.destructive ? 'btn-danger' : 'btn-primary'} onClick={confirm}>{sheet.confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}

/** Renders notices and slide-up panels requested through utils/feedback. Mount once. */
export function FeedbackHost() {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [sheets, setSheets] = useState<Sheet[]>([]);
  const stackRef = useRef<HTMLDivElement>(null);
  useEffect(() => subscribe(s => { setToasts(s.toasts); setSheets(s.sheets); }), []);

  // Lift the floating "+" button above any visible notice so it is never covered.
  useEffect(() => {
    const el = stackRef.current;
    if (!el) return;
    const update = () => {
      const h = toasts.length ? el.getBoundingClientRect().height + 12 : 0;
      document.documentElement.style.setProperty('--toast-offset', `${h}px`);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [toasts]);

  return (
    <>
      <div className="toast-stack" ref={stackRef}>
        {toasts.map(t => <ToastView key={t.id} toast={t} />)}
      </div>
      {sheets[0] && <SheetView key={sheets[0].id} sheet={sheets[0]} />}
    </>
  );
}
