import { useEffect, useRef } from 'react';
import { CurrencyFormatter } from '../utils/currencyFormatter';

interface Segment {
  label: string;
  value: number;
  color: string;
}

interface DonutChartProps {
  segments: Segment[];
  totalLabel?: string;
}

const SIZE = 180;
const MAX_DPR = 2;

/** Donut chart on a canvas. Same performance rules as LineChart: no React re-render per frame,
 *  one animation per data change, cancelled on unmount, reduced-motion respected. */
export function DonutChart({ segments, totalLabel = 'Total' }: DonutChartProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animatedFor = useRef<string | null>(null);
  const totalValue = segments.reduce((acc, s) => acc + s.value, 0);
  const dataKey = segments.map(s => `${s.label}:${s.value}:${s.color}`).join('|');

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || totalValue === 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    canvas.width = SIZE * dpr;
    canvas.height = SIZE * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const stroke = 28;
    const c = SIZE / 2;
    const radius = c - stroke / 2;

    const draw = (progress: number) => {
      ctx.clearRect(0, 0, SIZE, SIZE);
      let start = -Math.PI / 2;
      for (const s of segments) {
        const sweep = (s.value / totalValue) * Math.PI * 2 * progress;
        ctx.beginPath();
        ctx.arc(c, c, radius, start, start + sweep);
        ctx.lineWidth = stroke;
        ctx.strokeStyle = s.color;
        ctx.lineCap = 'round';
        ctx.stroke();
        start += sweep;
      }
    };

    let raf = 0;
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!reduceMotion && animatedFor.current !== dataKey) {
      const t0 = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, (now - t0) / 800);
        draw(1 - Math.pow(1 - t, 3));
        if (t < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    } else {
      draw(1);
    }
    animatedFor.current = dataKey;
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataKey]);

  if (totalValue === 0) return null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <div style={{ position: 'relative', width: `${SIZE}px`, height: `${SIZE}px` }}>
        <canvas ref={canvasRef} style={{ width: `${SIZE}px`, height: `${SIZE}px` }} />
        <div style={{
          position: 'absolute',
          top: 0, left: 0, right: 0, bottom: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center'
        }}>
          <span style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>{totalLabel}</span>
          <span style={{ fontSize: '18px', fontWeight: 600, color: 'var(--text-primary)' }}>
            {CurrencyFormatter.format(totalValue)}
          </span>
        </div>
      </div>

      <div style={{ width: '100%', marginTop: '24px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {segments.map((s, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: s.color }} />
            <span style={{ fontSize: '14px', flex: 1 }}>{s.label}</span>
            <span style={{ fontSize: '14px', fontWeight: 500 }}>{CurrencyFormatter.format(s.value)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
