import Tesseract from 'tesseract.js';
import { simd } from 'wasm-feature-detect';
import { parseReceiptText } from './receiptParser';
import type { ParsedReceipt } from './receiptParser';
import { getCurrency } from './preferences';

export type ReceiptField = 'amount' | 'unitPrice' | 'volume' | 'date';
export type ExtractedReceiptData = ParsedReceipt & {
  /** Fields worth double-checking: low OCR confidence, auto-corrected, or not cross-checked. */
  uncertain: ReceiptField[];
};

type Img = CanvasImageSource & { width: number; height: number };
// Tesseract's auto-rotate cost ~25% of each scan and wasn't needed: tilts up to 5 degrees read
// correctly without it (measured on realistic 12 MP receipt photos).
const ROTATE_AUTO = false;

// ---------- image preprocessing ----------

async function loadImage(url: string): Promise<Img> {
  try {
    const blob = await (await fetch(url)).blob();
    // Respects EXIF rotation from phone cameras.
    return await createImageBitmap(blob, { imageOrientation: 'from-image' });
  } catch {
    return await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = url;
    });
  }
}

function canvasOf(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = 'high';
  return { c, ctx };
}

/**
 * Finds the receipt in a photo: the paper is the largest bright region.
 * Works on a small preview (fast), returns a crop rectangle as fractions of the image,
 * or null when the receipt already fills the frame / can't be told apart from the background.
 */
function findReceipt(img: Img): { x: number; y: number; w: number; h: number } | null {
  const PW = 480;
  const scale = PW / Math.max(img.width, img.height);
  const w = Math.max(8, Math.round(img.width * scale));
  const h = Math.max(8, Math.round(img.height * scale));
  const { ctx } = canvasOf(w, h);
  ctx.drawImage(img, 0, 0, w, h);
  const px = ctx.getImageData(0, 0, w, h).data;

  // Otsu threshold on brightness separates paper from table.
  const lum = new Uint8Array(w * h);
  const hist = new Uint32Array(256);
  for (let i = 0, j = 0; j < lum.length; i += 4, j++) {
    lum[j] = (px[i] * 299 + px[i + 1] * 587 + px[i + 2] * 114) / 1000;
    hist[lum[j]]++;
  }
  let sum = 0;
  for (let t = 0; t < 256; t++) sum += t * hist[t];
  let sumB = 0, wB = 0, best = 0, thr = 160;
  for (let t = 0; t < 256; t++) {
    wB += hist[t];
    if (!wB) continue;
    const wF = lum.length - wB;
    if (!wF) break;
    sumB += t * hist[t];
    const between = wB * wF * ((sumB / wB) - ((sum - sumB) / wF)) ** 2;
    if (between > best) { best = between; thr = t; }
  }

  // Largest connected bright region (4-neighbour flood fill). Text pixels inside the
  // paper are dark, so they're holes in the region; the bounding box still covers them.
  const seen = new Uint8Array(w * h);
  const stack = new Int32Array(w * h);
  let bestBox: [number, number, number, number] | null = null;
  let bestArea = 0;
  for (let start = 0; start < lum.length; start++) {
    if (seen[start] || lum[start] <= thr) continue;
    let top = 0, area = 0;
    let x0 = w, y0 = h, x1 = 0, y1 = 0;
    stack[top++] = start;
    seen[start] = 1;
    while (top) {
      const p = stack[--top];
      area++;
      const x = p % w, y = (p / w) | 0;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      const n = [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, y > 0 ? p - w : -1, y < h - 1 ? p + w : -1];
      for (const q of n) if (q >= 0 && !seen[q] && lum[q] > thr) { seen[q] = 1; stack[top++] = q; }
    }
    if (area > bestArea) { bestArea = area; bestBox = [x0, y0, x1, y1]; }
  }
  if (!bestBox) return null;
  const [x0, y0, x1, y1] = bestBox;
  const boxFrac = ((x1 - x0 + 1) * (y1 - y0 + 1)) / (w * h);
  // Receipt already fills the photo, or nothing receipt-like found: use the whole image.
  // (A receipt shot from arm's length can be under 2% of a 12 MP photo, so the floor is low.)
  if (boxFrac > 0.85 || boxFrac < 0.005) return null;
  const pad = 0.02;
  const fx = Math.max(0, x0 / w - pad), fy = Math.max(0, y0 / h - pad);
  return { x: fx, y: fy, w: Math.min(1, (x1 + 1) / w + pad) - fx, h: Math.min(1, (y1 + 1) / h + pad) - fy };
}

/**
 * Crops to the receipt and scales it so a typical receipt line (~32-42 characters) is about
 * 1,300px wide: text ends up ~30-40px tall, the size Tesseract reads best. Previously the whole
 * photo was shrunk, which left receipt text 3-4px tall when the receipt didn't fill the frame.
 */
type Crop = { x: number; y: number; w: number; h: number };
type Rotation = 0 | 90 | 180 | 270;

/**
 * Does the text run sideways? Lines of text make a striped pattern of ink rows and blank gaps
 * along the reading direction, so the ink profile varies far more across the lines than along
 * them. Compares that "stripiness" for rows vs columns on a small preview of the receipt.
 */
function textIsSideways(img: Img, crop: Crop): boolean {
  const sx = crop.x * img.width, sy = crop.y * img.height, sw = crop.w * img.width, sh = crop.h * img.height;
  const k = 360 / Math.max(sw, sh);
  const w = Math.max(16, Math.round(sw * k)), h = Math.max(16, Math.round(sh * k));
  const { ctx } = canvasOf(w, h);
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
  const px = ctx.getImageData(0, 0, w, h).data;
  const lum = new Float32Array(w * h);
  for (let i = 0, j = 0; j < lum.length; i += 4, j++) lum[j] = px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11;
  // Local (shadow-proof) ink test: a pixel is print if it's clearly darker than its surroundings.
  // A single global threshold mistook soft shadows across the paper for ink.
  const integral = new Float64Array((w + 1) * (h + 1));
  for (let y = 1; y <= h; y++) {
    let rowSum = 0;
    for (let x = 1; x <= w; x++) { rowSum += lum[(y - 1) * w + (x - 1)]; integral[y * (w + 1) + x] = integral[(y - 1) * (w + 1) + x] + rowSum; }
  }
  const R = 7;
  const ink = (j: number) => {
    const x = j % w, y = (j / w) | 0;
    const xa = Math.max(0, x - R), xb = Math.min(w, x + R + 1), ya = Math.max(0, y - R), yb = Math.min(h, y + R + 1);
    const area = (xb - xa) * (yb - ya);
    const local = (integral[yb * (w + 1) + xb] - integral[ya * (w + 1) + xb] - integral[yb * (w + 1) + xa] + integral[ya * (w + 1) + xa]) / area;
    return lum[j] < local * 0.82 ? 1 : 0;
  };
  // Judge from the middle of the crop: in real photos the crop can include bits of background
  // (cloth, a bag, the bike), but the centre is reliably receipt text.
  const x0 = Math.round(w * 0.2), x1 = w - x0, y0 = Math.round(h * 0.2), y1 = h - y0;
  const rows: number[] = [], cols: number[] = [];
  for (let y = y0; y < y1; y++) { let c = 0; for (let x = x0; x < x1; x++) c += ink(y * w + x); rows.push(c / (x1 - x0)); }
  for (let x = x0; x < x1; x++) { let c = 0; for (let y = y0; y < y1; y++) c += ink(y * w + x); cols.push(c / (y1 - y0)); }
  // Across text lines the ink profile swings between "line" and "gap"; along the lines it stays
  // fairly even. Compare how much each profile varies (coefficient of variation).
  const cv = (a: number[]) => {
    const m = a.reduce((t, v) => t + v, 0) / a.length;
    if (m <= 0) return 0;
    return Math.sqrt(a.reduce((t, v) => t + (v - m) ** 2, 0) / a.length) / m;
  };
  return cv(cols) > cv(rows) * 1.15;
}

function prepare(img: Img, crop: Crop, rotation: Rotation = 0) {
  const sx = crop.x * img.width, sy = crop.y * img.height;
  const sw = crop.w * img.width, sh = crop.h * img.height;
  const turned = rotation === 90 || rotation === 270;
  const outW0 = turned ? sh : sw, outH0 = turned ? sw : sh; // size once upright
  const TARGET_W = 1100; // receipt width to read at: ~25-35px text, accurate and ~2x faster than 1300
  let scale = Math.min(Math.max(TARGET_W / outW0, 0.3), 3);
  const MAX_PIXELS = 6_000_000; // memory/speed guard for very long receipts
  if (sw * sh * scale * scale > MAX_PIXELS) scale = Math.sqrt(MAX_PIXELS / (sw * sh));
  const { c, ctx } = canvasOf(outW0 * scale, outH0 * scale);
  // rotate around the centre so the text reads left-to-right, top-to-bottom
  ctx.translate(c.width / 2, c.height / 2);
  ctx.rotate((rotation * Math.PI) / 180);
  ctx.drawImage(img, sx, sy, sw, sh, (-sw * scale) / 2, (-sh * scale) / 2, sw * scale, sh * scale);
  ctx.setTransform(1, 0, 0, 1, 0, 0);

  // Grayscale + 2nd..98th percentile contrast stretch (grey thermal paper, dim photos).
  const data = ctx.getImageData(0, 0, c.width, c.height);
  const px = data.data;
  const gray = new Uint8ClampedArray(c.width * c.height);
  const hist = new Uint32Array(256);
  for (let i = 0, j = 0; i < px.length; i += 4, j++) {
    gray[j] = (px[i] * 299 + px[i + 1] * 587 + px[i + 2] * 114) / 1000;
    hist[gray[j]]++;
  }
  const total = gray.length;
  let lo = 0, hi = 255, acc = 0;
  for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= total * 0.02) { lo = v; break; } }
  acc = 0;
  for (let v = 255; v >= 0; v--) { acc += hist[v]; if (acc >= total * 0.02) { hi = v; break; } }
  const range = Math.max(hi - lo, 1);
  for (let j = 0; j < gray.length; j++) gray[j] = ((gray[j] - lo) * 255) / range;
  return { canvas: c, ctx, gray, width: c.width, height: c.height, data };
}

function writeGray(ctx: CanvasRenderingContext2D, data: ImageData, gray: Uint8ClampedArray) {
  const px = data.data;
  for (let i = 0, j = 0; i < px.length; i += 4, j++) {
    px[i] = px[i + 1] = px[i + 2] = gray[j];
    px[i + 3] = 255;
  }
  ctx.putImageData(data, 0, 0);
}

/** Local (Bradley) adaptive threshold: removes shadows and uneven lighting. */
function adaptiveThreshold(gray: Uint8ClampedArray, width: number, height: number): Uint8ClampedArray {
  const integral = new Float64Array((width + 1) * (height + 1));
  for (let y = 1; y <= height; y++) {
    let rowSum = 0;
    for (let x = 1; x <= width; x++) {
      rowSum += gray[(y - 1) * width + (x - 1)];
      integral[y * (width + 1) + x] = integral[(y - 1) * (width + 1) + x] + rowSum;
    }
  }
  const out = new Uint8ClampedArray(gray.length);
  const half = Math.max(8, Math.round(Math.min(width, height) / 16));
  const T = 0.15;
  for (let y = 0; y < height; y++) {
    const y1 = Math.max(0, y - half), y2 = Math.min(height, y + half + 1);
    for (let x = 0; x < width; x++) {
      const x1 = Math.max(0, x - half), x2 = Math.min(width, x + half + 1);
      const count = (x2 - x1) * (y2 - y1);
      const sum = integral[y2 * (width + 1) + x2] - integral[y1 * (width + 1) + x2] - integral[y2 * (width + 1) + x1] + integral[y1 * (width + 1) + x1];
      out[y * width + x] = gray[y * width + x] * count < sum * (1 - T) ? 0 : 255;
    }
  }
  return out;
}

// ---------- Tesseract workers: bundled with the app, kept warm, two in parallel ----------
//
// One Tesseract job uses one CPU core. Long receipts are split at a blank row (never through a
// line of text) and both halves are read at the same time on two workers, which roughly halves
// the wait on multi-core phones.

const POOL_SIZE = (navigator.hardwareConcurrency || 2) >= 4 ? 2 : 1;
let poolPromise: Promise<Tesseract.Worker[]> | null = null;
let idleTimer: ReturnType<typeof setTimeout> | undefined;
const IDLE_MS = 5 * 60_000;

async function createWorker() {
  // Files copied into public/tesseract by scripts/copy-ocr-assets.cjs (no download, works offline).
  const base = new URL('tesseract/', document.baseURI).href;
  const hasSimd = await simd().catch(() => false);
  return Tesseract.createWorker('eng', Tesseract.OEM.LSTM_ONLY, {
    workerPath: `${base}worker.min.js`,
    // Both engine builds ship with the app (never downloaded): SIMD where supported, plain otherwise.
    corePath: `${base}${hasSimd ? 'tesseract-core-simd-lstm.js' : 'tesseract-core-lstm.js'}`,
    langPath: base.replace(/\/$/, ''),
    cacheMethod: 'none', // the model is already local; skip copying it into IndexedDB
    gzip: false, // model ships uncompressed (Android un-gzips .gz assets at build time)
    workerBlobURL: false, // run the worker from its real URL so the engine finds its .wasm file
  });
}

function getWorkers(): Promise<Tesseract.Worker[]> {
  if (!poolPromise) {
    poolPromise = Promise.all(Array.from({ length: POOL_SIZE }, createWorker)).catch(err => {
      poolPromise = null;
      throw err;
    });
  }
  clearTimeout(idleTimer);
  // Free the workers' memory if no scan happens for a while.
  idleTimer = setTimeout(async () => {
    const p = poolPromise;
    poolPromise = null;
    (await p)?.forEach(w => w.terminate());
  }, IDLE_MS);
  return poolPromise;
}

interface OcrResult { text: string; lowConfidence: string[]; confidence: number }

async function recognizeOn(worker: Tesseract.Worker, canvas: HTMLCanvasElement, psm: Tesseract.PSM): Promise<OcrResult> {
  await worker.setParameters({
    tessedit_pageseg_mode: psm,
    preserve_interword_spaces: '1',
    user_defined_dpi: '300',
  });
  // blocks gives per-word confidence. (Auto-rotate is off: it cost ~25% of the time; small tilts
  // are handled by Tesseract's line finding, and the receipt crop removes most of the tilt anyway.)
  const { data } = await worker.recognize(canvas, { rotateAuto: ROTATE_AUTO }, { text: true, blocks: true });
  const lowConfidence: string[] = [];
  for (const b of data.blocks ?? []) for (const p of b.paragraphs) for (const l of p.lines) for (const w of l.words) {
    if (/\d/.test(w.text) && w.confidence < 80) lowConfidence.push(w.text);
  }
  return { text: data.text, lowConfidence, confidence: data.confidence };
}

/** The blank-most row near the middle of the image, so a split never cuts through text. */
function quietRow(gray: Uint8ClampedArray, width: number, height: number): number {
  const from = Math.round(height * 0.4), to = Math.round(height * 0.6);
  let best = Math.round(height / 2), bestInk = Infinity;
  for (let y = from; y < to; y++) {
    let ink = 0;
    const row = y * width;
    for (let x = 0; x < width; x += 2) ink += 255 - gray[row + x];
    if (ink < bestInk) { bestInk = ink; best = y; }
  }
  return best;
}

function slice(canvas: HTMLCanvasElement, y0: number, y1: number) {
  const { c, ctx } = canvasOf(canvas.width, y1 - y0);
  ctx.drawImage(canvas, 0, y0, canvas.width, y1 - y0, 0, 0, canvas.width, y1 - y0);
  return c;
}

/** Reads the canvas, splitting tall receipts across the worker pool. */
async function recognize(canvas: HTMLCanvasElement, gray: Uint8ClampedArray, psm: Tesseract.PSM): Promise<OcrResult> {
  const workers = await getWorkers();
  const { width, height } = canvas;
  if (workers.length < 2 || height < width * 1.2) return recognizeOn(workers[0], canvas, psm);
  const cut = quietRow(gray, width, height);
  const [top, bottom] = await Promise.all([
    recognizeOn(workers[0], slice(canvas, 0, cut), psm),
    recognizeOn(workers[1], slice(canvas, cut, height), psm),
  ]);
  return {
    text: `${top.text}\n${bottom.text}`,
    lowConfidence: [...top.lowConfidence, ...bottom.lowConfidence],
    confidence: (top.confidence + bottom.confidence) / 2,
  };
}

/** Confidence first, then how many fields were filled in. */
function score(r: ParsedReceipt) {
  return r.confidence * 10 + [r.amount, r.unitPrice, r.volume, r.date, r.stationName].filter(Boolean).length * 0.1;
}

/** Which fields the user should double-check. */
function uncertainFields(r: ParsedReceipt, lowConfidence: string[]): ReceiptField[] {
  const digitsOf = (s: string) => s.replace(/\D/g, '');
  const lowDigits = lowConfidence.map(digitsOf).filter(d => d.length >= 2);
  const out = new Set<ReceiptField>();
  for (const f of ['amount', 'unitPrice', 'volume'] as const) {
    const v = r[f];
    if (!v) continue;
    if (!r.consistent || r.corrected.includes(f)) out.add(f);
    // matches a word the OCR engine wasn't sure about (compare digits only, e.g. "1000" vs "1000.00")
    const d = digitsOf(parseFloat(v).toFixed(2)).replace(/0+$/, '');
    if (d && lowDigits.some(w => w.replace(/0+$/, '').includes(d) || d.includes(w.replace(/0+$/, '')))) out.add(f);
  }
  return [...out];
}

export const OcrScanner = {
  /** Raw OCR text from the most recent scan (for debugging). */
  lastText: '',
  /** Milliseconds per stage of the most recent scan (for tuning). */
  lastTimings: {} as Record<string, number>,

  /** Start the OCR engine in the background (e.g. when the fuel form opens). */
  preload() {
    getWorkers().catch(() => { /* will retry on scan */ });
  },

  async scanImage(imageUrl: string): Promise<ExtractedReceiptData> {
    try {
      const opts = { monthFirst: getCurrency() === 'USD' };
      const t = this.lastTimings = {} as Record<string, number>;
      let mark = performance.now();
      const lap = (name: string) => { const now = performance.now(); t[name] = Math.round(now - mark); mark = now; };
      const workersReady = getWorkers(); // start (or reuse) the engines while the photo is decoded
      const img = await loadImage(imageUrl);
      lap('decode');
      const crop = findReceipt(img) ?? { x: 0, y: 0, w: 1, h: 1 };
      const sideways = textIsSideways(img, crop);
      t.sideways = sideways ? 1 : 0;
      lap('findReceipt');
      const workers = await workersReady;
      lap('engineWait');

      // Orientation. Sideways photos: we can't tell left from right cheaply, so read both turns at
      // once (one per engine) and keep the one that makes sense. Upright photos: read normally,
      // and only if that's unreadable (e.g. upside down) try 180 degrees.
      type Attempt = ReturnType<typeof prepare> & { ocr: OcrResult; parsed: ParsedReceipt };
      const attempt = async (rotation: Rotation, worker?: Tesseract.Worker): Promise<Attempt> => {
        const prep = prepare(img, crop, rotation);
        writeGray(prep.ctx, prep.data, prep.gray);
        const ocr = worker
          ? await recognizeOn(worker, prep.canvas, Tesseract.PSM.SINGLE_COLUMN)
          : await recognize(prep.canvas, prep.gray, Tesseract.PSM.SINGLE_COLUMN);
        return { ...prep, ocr, parsed: parseReceiptText(ocr.text, opts) };
      };
      const better = (a: Attempt, b: Attempt) =>
        score(a.parsed) !== score(b.parsed) ? (score(a.parsed) > score(b.parsed) ? a : b) : (a.ocr.confidence >= b.ocr.confidence ? a : b);

      let chosen: Attempt;
      if (sideways) {
        const tries = workers.length >= 2
          ? await Promise.all([attempt(90, workers[0]), attempt(270, workers[1])])
          : [await attempt(90), await attempt(270)];
        chosen = better(tries[0], tries[1]);
      } else {
        chosen = await attempt(0);
        if (!chosen.parsed.consistent && chosen.ocr.confidence < 50) chosen = better(chosen, await attempt(180));
      }
      lap('pass1');
      const { canvas, ctx, gray, width, height, data } = chosen;
      t.pixels = width * height;

      // Pass 1 (done above): contrast-stretched grayscale, receipt read as one column of text.
      const r1 = chosen.ocr;
      this.lastText = r1.text;
      let best = chosen.parsed;
      // Amount = price x litres already checks out: no need for a second (slow) pass just to
      // look for a missing date or station.
      if (best.consistent) return { ...best, uncertain: uncertainFields(best, r1.lowConfidence) };

      // Pass 2 (only when pass 1 didn't cross-check): shadow removal + sparse layout.
      const binary = adaptiveThreshold(gray, width, height);
      writeGray(ctx, data, binary);
      const r2 = await recognize(canvas, binary, Tesseract.PSM.SPARSE_TEXT);
      lap('pass2');
      this.lastText = `${r1.text}\n----- pass 2 -----\n${r2.text}`;
      const combined = parseReceiptText(`${r1.text}\n${r2.text}`, opts);
      for (const r of [parseReceiptText(r2.text, opts), combined]) {
        if (score(r) > score(best)) best = r;
      }
      const merged = {
        ...best,
        date: best.date || combined.date,
        stationName: best.stationName || combined.stationName,
        odometer: best.odometer || combined.odometer,
      };
      return { ...merged, uncertain: uncertainFields(merged, [...r1.lowConfidence, ...r2.lowConfidence]) };
    } catch (error) {
      console.error('OCR Error:', error);
      throw new Error('Failed to scan receipt');
    }
  },
};
