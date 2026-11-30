import { useEffect, useRef } from 'react';
import { CurrencyFormatter } from '../utils/currencyFormatter';

export interface LineChartPoint {
  label: string;
  value: number;
}

interface LineChartProps {
  points: LineChartPoint[];
  yAxisLabel?: string;
  height?: number;
}

const GOLD = '#E8A020';

/** 3-5 evenly spaced round values covering [lo, hi], e.g. 28.4..33.1 -> 28, 30, 32, 34. */
function niceTicks(lo: number, hi: number): number[] {
  if (lo === hi) { lo -= 1; hi += 1; }
  const raw = (hi - lo) / 3;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= raw) ?? 10 * mag;
  const start = Math.floor(lo / step) * step;
  const out: number[] = [];
  for (let v = start; v <= hi + step * 0.999; v += step) out.push(Math.round(v * 100) / 100);
  return out.length >= 2 ? out : [start, start + step];
}
// Phones like the S24 Ultra report ~3.5x pixel density; above 2x the extra canvas pixels
// cost a lot of drawing time for no visible gain on a small chart.
const MAX_DPR = 2;

/**
 * Small line chart drawn on a canvas.
 * Performance notes: the canvas is sized once (and again only if its size changes), frames
 * are drawn directly without React re-renders, and the reveal animation runs once per data
 * change, is cancelled on unmount, and is skipped when the phone asks for reduced motion.
 */
export function LineChart({ points, yAxisLabel = `${CurrencyFormatter.symbol()}/L`, height = 120 }: LineChartProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animatedFor = useRef<string | null>(null);
  // Stable identity for the data, so a parent re-render with equal points does nothing.
  const dataKey = points.map(p => `${p.label}:${p.value}`).join('|');

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || points.length < 2) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    let w = 0;
    let h = 0;
    let raf = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      w = rect.width;
      h = rect.height;
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const pad = 12;
    const values = points.map(p => p.value);
    // Round axis values (e.g. 28 / 30 / 32) so the chart can be read at a glance.
    const ticks = niceTicks(Math.min(...values), Math.max(...values));
    const min = ticks[0];
    const max = ticks[ticks.length - 1];
    const range = max === min ? 1 : max - min;
    const labelColor = getComputedStyle(canvas).getPropertyValue('--text-tertiary').trim() || '#9499AE';
    const labelW = 30; // space on the left for the Y-axis values

    const draw = (progress: number) => {
      ctx.clearRect(0, 0, w, h);
      const left = labelW + 6;
      const chartW = w - left - pad;
      const chartH = h - pad * 2;
      const stepX = chartW / (points.length - 1);
      const yOf = (v: number) => pad + chartH * (1 - (v - min) / range);
      const xy = points.map((p, i) => ({ x: left + i * stepX, y: yOf(p.value) }));

      // grid lines + Y-axis values
      ctx.strokeStyle = 'rgba(140, 146, 170, 0.22)';
      ctx.lineWidth = 1;
      ctx.fillStyle = labelColor;
      ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.beginPath();
      for (const t of ticks) {
        const y = Math.round(yOf(t)) + 0.5;
        ctx.moveTo(left, y);
        ctx.lineTo(w - pad, y);
        ctx.fillText(Number.isInteger(t) ? String(t) : t.toFixed(1), labelW, y);
      }
      ctx.stroke();

      // reveal left-to-right by clipping (smooth, unlike adding points one at a time)
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, left + chartW * progress + 6, h);
      ctx.clip();

      const fill = ctx.createLinearGradient(0, pad, 0, h);
      fill.addColorStop(0, 'rgba(232, 160, 32, 0.35)');
      fill.addColorStop(1, 'rgba(232, 160, 32, 0.02)');
      ctx.beginPath();
      ctx.moveTo(xy[0].x, yOf(min));
      xy.forEach(p => ctx.lineTo(p.x, p.y));
      ctx.lineTo(xy[xy.length - 1].x, yOf(min));
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();

      ctx.beginPath();
      xy.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();

      ctx.fillStyle = GOLD;
      for (const p of xy) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    resize();
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const animate = !reduceMotion && animatedFor.current !== dataKey;
    animatedFor.current = dataKey;

    if (animate) {
      const start = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / 600);
        draw(1 - Math.pow(1 - t, 3));
        if (t < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    } else {
      draw(1);
    }

    // Redraw only when the chart's size really changes (rotation, window resize).
    const ro = new ResizeObserver(() => {
      const rect = canvas.getBoundingClientRect();
      if (Math.abs(rect.width - w) < 0.5 && Math.abs(rect.height - h) < 0.5) return;
      cancelAnimationFrame(raf);
      resize();
      draw(1);
    });
    ro.observe(canvas);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
    // dataKey captures everything about `points` that matters
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataKey]);

  if (points.length < 2) return null;

  const step = Math.max(1, Math.ceil(points.length / 5));
  return (
    <div style={{ width: '100%' }}>
      <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{yAxisLabel}</span>
      <canvas ref={canvasRef} style={{ display: 'block', width: '100%', height: `${height}px`, marginTop: '4px' }} />
      <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0 12px 0 36px', marginTop: '6px' }}>
        {points.filter((_, i) => i % step === 0 || i === points.length - 1).map((p, i) => (
          <span key={i} style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>{p.label}</span>
        ))}
      </div>
    </div>
  );
}
