// Copies the receipt-scanner (Tesseract OCR) engine and English language data into
// public/tesseract so the app reads receipts offline, with no download on first scan.
// Runs automatically before `npm run dev` and `npm run build` (see package.json).

const fs = require('fs');
const zlib = require('zlib');
const path = require('path');

const root = path.resolve(__dirname, '..');
const nm = path.join(root, 'node_modules');
const out = path.join(root, 'public', 'tesseract');

const files = [
  // worker that runs OCR off the main thread
  ['tesseract.js/dist/worker.min.js', 'worker.min.js'],
  // engine: SIMD + LSTM-only build (fastest; supported by Android WebView since 2021)
  ['tesseract.js-core/tesseract-core-simd-lstm.js', 'tesseract-core-simd-lstm.js'],
  ['tesseract.js-core/tesseract-core-simd-lstm.wasm', 'tesseract-core-simd-lstm.wasm'],
  // plain (non-SIMD) build for old WebViews, so the scanner never downloads anything
  ['tesseract.js-core/tesseract-core-lstm.js', 'tesseract-core-lstm.js'],
  ['tesseract.js-core/tesseract-core-lstm.wasm', 'tesseract-core-lstm.wasm'],
  // compact, accurate English model ("best_int"), the same one the library downloads by default.
  // Stored UNCOMPRESSED: Android's build tool silently un-gzips *.gz assets and drops the
  // extension, so a .gz file would be missing on the phone. (The APK is zipped anyway.)
  ['@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz', 'eng.traineddata', 'gunzip'],
];

fs.mkdirSync(out, { recursive: true });
let copied = 0;
for (const [from, to, mode] of files) {
  const src = path.join(nm, from);
  const dst = path.join(out, to);
  if (!fs.existsSync(src)) {
    console.error(`[ocr-assets] missing ${from}. Run npm install.`);
    process.exit(1);
  }
  if (mode === 'gunzip') {
    if (fs.existsSync(dst) && fs.statSync(dst).mtimeMs >= fs.statSync(src).mtimeMs) continue;
    fs.writeFileSync(dst, zlib.gunzipSync(fs.readFileSync(src)));
  } else {
    if (fs.existsSync(dst) && fs.statSync(dst).size === fs.statSync(src).size) continue;
    fs.copyFileSync(src, dst);
  }
  copied++;
}
// remove the old compressed copy from earlier builds
const stale = path.join(out, 'eng.traineddata.gz');
if (fs.existsSync(stale)) fs.unlinkSync(stale);
console.log(`[ocr-assets] ${copied ? `copied ${copied} file(s)` : 'up to date'} in public/tesseract`);
