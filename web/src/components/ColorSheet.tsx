import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useBackClose } from '../utils/backButton';

// ---- colour maths (HSV <-> hex) ----
function hexToHsv(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  const n = m ? parseInt(m[1], 16) : 0xE8A020;
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  if (d) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return [h, max ? d / max : 0, max];
}

function hsvToHex(h: number, s: number, v: number): string {
  const f = (k: number) => {
    const x = (k + h / 60) % 6;
    return v - v * s * Math.max(0, Math.min(x, 4 - x, 1));
  };
  return '#' + [f(5), f(3), f(1)].map(c => Math.round(c * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
}

/** Drag handler that reports the pointer position as 0..1 fractions of the element. */
function useDrag(onMove: (fx: number, fy: number) => void) {
  const ref = useRef<HTMLDivElement>(null);
  const cb = useRef(onMove);
  cb.current = onMove;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      cb.current(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)));
    };
    const down = (e: PointerEvent) => {
      el.setPointerCapture(e.pointerId);
      move(e);
      el.addEventListener('pointermove', move);
    };
    const up = () => el.removeEventListener('pointermove', move);
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      el.removeEventListener('pointermove', move);
    };
  }, []);
  return ref;
}

/** Custom colour picker: saturation/brightness square + hue slider, in an in-app slide-up panel. */
export function ColorSheet({ initial, onDone, onClose }: { initial: string; onDone: (hex: string) => void; onClose: () => void }) {
  const [[h, s, v], setHsv] = useState(() => hexToHsv(initial));
  const hex = hsvToHex(h, s, v);
  useBackClose(true, onClose);

  const square = useDrag((fx, fy) => setHsv(([hh]) => [hh, fx, 1 - fy]));
  const hue = useDrag(fx => setHsv(([, ss, vv]) => [fx * 359.9, ss, vv]));

  return createPortal(
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Custom colour" onClick={e => e.stopPropagation()}>
        <div className="sheet-handle" />
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '18px' }}>
          <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: hex, boxShadow: '0 0 0 3px var(--surface-white), 0 0 0 4px var(--border-light)', flexShrink: 0 }} />
          <div>
            <div style={{ fontSize: '18px', fontWeight: 700, color: 'var(--text-primary)', fontFamily: 'Outfit, sans-serif' }}>Custom colour</div>
            <div style={{ fontSize: '13px', color: 'var(--text-tertiary)', fontFamily: 'monospace' }}>{hex}</div>
          </div>
        </div>

        {/* saturation (x) / brightness (y) */}
        <div
          ref={square}
          className="color-square"
          style={{ background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, hsl(${h}, 100%, 50%))` }}
        >
          <span className="color-thumb" style={{ left: `${s * 100}%`, top: `${(1 - v) * 100}%`, background: hex }} />
        </div>

        {/* hue */}
        <div ref={hue} className="hue-bar">
          <span className="color-thumb" style={{ left: `${(h / 360) * 100}%`, top: '50%', background: `hsl(${h}, 100%, 50%)` }} />
        </div>

        <div className="sheet-actions" style={{ marginTop: '20px' }}>
          <button className="btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn-primary" onClick={() => onDone(hex)}>Use colour</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
