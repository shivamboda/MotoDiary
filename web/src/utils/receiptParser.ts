// Pure text → fuel-receipt field parser. No DOM / OCR dependencies so it can be unit tested.
//
// Strategy:
// 1. Normalise OCR text line by line, only "fixing" letter/digit confusions inside numeric tokens.
// 2. Walk each line token by token: a label ("Rate", "Vol", "Total", ...) claims the numbers that
//    follow it until the next label; unit suffixes ("9.72 L", "1.789 EUR/L") also tag numbers.
//    A label with no value on its line takes the numbers on the next line.
// 3. Cross-check: on a pump receipt amount ≈ rate × volume. Pick the combination that agrees,
//    preferring labelled values; fall back to every number on the receipt.

export interface ParsedReceipt {
  amount: string;
  unitPrice: string;
  volume: string;
  date: string; // yyyy-mm-dd, or '' if not found
  odometer: string;
  stationName: string;
  /** true when amount, rate and volume were found and agree with each other */
  consistent: boolean;
  /** Fields whose digits were auto-corrected (e.g. a 7 misread as 1) because the fix made amount = price x litres. */
  corrected: ('amount' | 'unitPrice' | 'volume')[];
  /** 0..1, how much to trust the numbers (cross-checked and fully formatted values score higher) */
  confidence: number;
}

export interface ParseOptions {
  /** Prefer month-first dates (US style) when a date is ambiguous. */
  monthFirst?: boolean;
  /** "today" for rejecting future dates (injectable for tests). */
  now?: Date;
}

type Field = 'amount' | 'rate' | 'volume' | 'odometer';

// Matched against the start of a token's letters-only key, so "Rate(Rs/Ltr):" → "ratersltr".
const LABEL_PREFIXES: [Field | 'date' | 'ignore', string[]][] = [
  ['rate', ['unitprice', 'price', 'rate', 'ppl', 'perltr', 'perlitre', 'perliter', 'pergal']],
  ['volume', ['volume', 'vol', 'qty', 'quantity', 'litres', 'liters', 'litre', 'liter', 'ltrs', 'gallons', 'gals']],
  ['odometer', ['odometer', 'odo', 'kmreading', 'meterreading']],
  ['amount', ['grandtotal', 'nettotal', 'netamount', 'totalamount', 'total', 'amount', 'amt', 'sale', 'paid', 'value', 'net']],
  ['date', ['date', 'dt', 'time']],
  // Words whose numbers we must not attribute to the previous label.
  ['ignore', ['receipt', 'bill', 'invoice', 'txn', 'trans', 'tid', 'mid', 'batch', 'nozzle', 'pump', 'vehicle', 'veh', 'mobile', 'mob', 'tel', 'ph', 'phone', 'gst', 'tin', 'cst', 'vat', 'id', 'no', 'card', 'ref', 'rrn', 'appr', 'auth', 'stan', 'points', 'pts', 'density', 'dens', 'shift', 'du', 'fip']],
];

const VOLUME_UNITS = new Set(['l', 'lt', 'ltr', 'ltrs', 'lts', 'litre', 'litres', 'liter', 'liters', 'gal', 'gals', 'gallon', 'gallons', 'g']);
const RATE_UNITS = /^(rs|inr|eur|usd|aud|gbp|sgd|rm|rp|thb|php|\$|€|£|₹)?(l|ltr|lt|litre|liter|gal|g)$/; // "/L", "EUR/L", "Rs/Ltr"
const NEUTRAL_WORDS = new Set(['rs', 'inr', 'eur', 'usd', 'aud', 'gbp', 'sgd', 'rm', 'rp', 'thb', 'php', 'x', 'at', 'of', 'in', 'per', 'unit', 'rsl', 'rsltr', 'fuel', 'petrol', 'diesel', 'gas', 'regular', 'super', 'premium', 'unleaded', 'xp', 'power', 'speed', 'normal']);

// Fuel brands and their branded products. Order matters: specific names before short/generic
// ones ("Jio-bp" before "BP", "TotalEnergies" before nothing called just "Total").
const STATIONS: { name: string; re: RegExp }[] = [
  // India
  { name: 'Indian Oil', re: /indian\s*oil|\biocl?\b|xtra\s*(premium|power|green|mile)|\bxp\s?(95|100)\b|servo\b/i },
  { name: 'HP', re: /hindustan\s*petrol|\bhpcl\b|^\s*hp\b|\bhp\s*(petrol|pay|club|fuel|auto)|\bpower\s?(95|99|100)\b|\bturbojet\b/im },
  { name: 'Bharat Petroleum', re: /bharat\s*petrol|\bbpcl\b|\bspeed\s?97\b|hello\s*bpcl|\bufill\b|\bin\s*&\s*out\b|petro\s*card/i },
  { name: 'Jio-bp', re: /jio[\s-]*bp|reliance\s*(petro|bp|bp\s*mobility)|\bactive\s*technology\b/i },
  { name: 'Nayara', re: /nayara|essar\s*(oil|petrol)/i },
  { name: 'MRPL', re: /\bmrpl\b|mangalore\s*refinery/i },
  // Global / regional
  { name: 'Shell', re: /\bshell\b|v[\s-]?power/i },
  { name: 'TotalEnergies', re: /total\s*energies|\btotal\s*(excellium|quartz)\b/i },
  { name: 'Exxon', re: /exxon/i },
  { name: 'Mobil', re: /\bmobil\b/i },
  { name: 'Esso', re: /\besso\b/i },
  { name: 'Chevron', re: /chevron/i },
  { name: 'Texaco', re: /texaco/i },
  { name: 'Caltex', re: /caltex/i },
  { name: 'Ampol', re: /\bampol\b/i },
  { name: 'Z Energy', re: /\bz\s*energy\b/i },
  { name: 'Gull', re: /\bgull\b/i },
  { name: 'Petronas', re: /petronas/i },
  { name: 'Pertamina', re: /pertamina/i },
  { name: 'Petron', re: /\bpetron\b/i },
  { name: 'Petrolimex', re: /petrolimex/i },
  { name: 'PTT', re: /\bptt\b|\bpttor\b/i },
  { name: 'Bangchak', re: /bangchak/i },
  { name: 'Sinopec', re: /sinopec/i },
  { name: 'PetroChina', re: /petro\s*china/i },
  { name: 'SPC', re: /\bspc\b|singapore\s*petroleum/i },
  { name: 'ADNOC', re: /\badnoc\b/i },
  { name: 'ENOC', re: /\benoc\b/i },
  { name: 'Emarat', re: /\bemarat\b/i },
  { name: 'Aramco', re: /aramco|\bsasco\b/i },
  { name: 'Circle K', re: /circle\s*k\b/i },
  { name: '7-Eleven', re: /7[\s-]*eleven/i },
  { name: 'Speedway', re: /\bspeedway\b/i },
  { name: 'Marathon', re: /\bmarathon\b/i },
  { name: 'Sunoco', re: /\bsunoco\b/i },
  { name: 'Valero', re: /\bvalero\b/i },
  { name: 'Phillips 66', re: /phillips\s*66/i },
  { name: 'Conoco', re: /\bconoco\b/i },
  { name: 'Citgo', re: /\bcitgo\b/i },
  { name: 'Arco', re: /\barco\b/i },
  { name: 'Sheetz', re: /\bsheetz\b/i },
  { name: 'Wawa', re: /\bwawa\b/i },
  { name: 'QuikTrip', re: /quik\s*trip/i },
  { name: "Casey's", re: /casey'?s/i },
  { name: 'Murphy USA', re: /murphy\s*(usa|express)/i },
  { name: 'Costco', re: /costco/i },
  { name: "Sam's Club", re: /sam'?s\s*club/i },
  { name: 'Petro-Canada', re: /petro[\s-]*canada/i },
  { name: 'Ultramar', re: /ultramar/i },
  { name: 'Husky', re: /\bhusky\b/i },
  { name: 'Pemex', re: /\bpemex\b/i },
  { name: 'YPF', re: /\bypf\b/i },
  { name: 'Ipiranga', re: /ipiranga/i },
  { name: 'Vibra', re: /\bvibra\b|\bbr\s*distribuidora\b/i },
  { name: 'Engen', re: /\bengen\b/i },
  { name: 'Sasol', re: /\bsasol\b/i },
  { name: 'Puma Energy', re: /puma\s*energy/i },
  { name: 'Vivo Energy', re: /vivo\s*energy/i },
  { name: 'Tesco', re: /\btesco\b/i },
  { name: "Sainsbury's", re: /sainsbury/i },
  { name: 'Asda', re: /\basda\b/i },
  { name: 'Morrisons', re: /morrisons/i },
  { name: 'Aral', re: /\baral\b/i },
  { name: 'JET', re: /\bjet\s*(tankstelle|station)\b/i },
  { name: 'OMV', re: /\bomv\b/i },
  { name: 'Q8', re: /\bq8\b/i },
  { name: 'Repsol', re: /repsol/i },
  { name: 'Cepsa', re: /cepsa|moeve/i },
  { name: 'Galp', re: /\bgalp\b/i },
  { name: 'Eni', re: /\beni\b|\bagip\b|enilive/i },
  { name: 'Lukoil', re: /lukoil/i },
  { name: 'Orlen', re: /\borlen\b/i },
  { name: 'MOL', re: /\bmol\b/i },
  { name: 'Neste', re: /\bneste\b/i },
  { name: 'St1', re: /\bst1\b/i },
  { name: 'Preem', re: /\bpreem\b/i },
  { name: 'Applegreen', re: /applegreen/i },
  { name: 'Gulf', re: /\bgulf\b/i },
  { name: 'BP', re: /\bbp\b|british\s*petroleum|\bultimate\s*(95|98|unleaded)\b/i },
];

/**
 * Fuel brand mentioned in the text, or ''. The brand mentioned first wins: receipts print the
 * company at the top, and product names further down ("XTRA PREMIUM") can belong to another brand.
 */
export function detectStation(text: string): string {
  let best: { name: string; index: number } | undefined;
  for (const s of STATIONS) {
    const m = s.re.exec(text);
    if (m && (!best || m.index < best.index)) best = { name: s.name, index: m.index };
  }
  return best?.name ?? '';
}

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
};

interface Num {
  value: number;
  decimals: number;
  id: number; // tokens with alternative readings ("1,789") share an id
  raw?: string; // the token as read, used to try digit fixes
  fixed?: boolean; // this reading is a digit-corrected variant
}

const DATE_RE = /^\d{1,4}[/\-.]\d{1,2}[/\-.]\d{2,4}$/;
const TIME_RE = /^\d{1,2}:\d{2}(:\d{2})?$/;

/** Fix OCR letter↔digit confusions inside a token that is otherwise numeric ("5OO.OO", "4.8l"). */
function fixNumericToken(tok: string): string {
  const core = tok.replace(/^[^\w]+|[^\w]+$/g, '');
  const digits = (core.match(/\d/g) || []).length;
  const confusable = (core.match(/[OoIl|SB]/g) || []).length;
  const otherLetters = (core.match(/[A-Za-z]/g) || []).length - confusable;
  if (digits === 0 || otherLetters > 0 || confusable === 0) return tok;
  return tok.replace(/[Oo]/g, '0').replace(/[Il|]/g, '1').replace(/S/g, '5').replace(/B/g, '8');
}

export function normaliseLine(raw: string): string {
  let s = raw.replace(/[‘’`´]/g, "'").replace(/\t/g, ' ');
  s = s.replace(/(?<=[A-Za-z)\]])[:=](?=\S)/g, ': '); // "Amount:600" -> "Amount: 600", but keep "11:59"
  s = s.replace(/([$€£₹])(?=\d)/g, '$1 '); // "$12.53" -> "$ 12.53"
  s = s.split(/(\s+)/).map(fixNumericToken).join('');
  // "105. 41" / "105 .41" -> "105.41"
  // Only for "." — a comma followed by a space is a separator ("14/04/2026, 11:59").
  s = s.replace(/(\d)\s*\.\s+(\d)/g, '$1.$2').replace(/(\d)\s+\.(\d)/g, '$1.$2');
  return s;
}

/** All plausible readings of a numeric token. "1,789" → [1789, 1.789]. */
export function readNumber(tok: string): { value: number; decimals: number }[] {
  let t = tok.replace(/[^\d.,]/g, '').replace(/^[.,]+|[.,]+$/g, '');
  if (!/\d/.test(t)) return [];
  const read = (s: string) => {
    const v = parseFloat(s);
    const dot = s.indexOf('.');
    return Number.isFinite(v) ? [{ value: v, decimals: dot >= 0 ? s.length - dot - 1 : 0 }] : [];
  };
  const lastDot = t.lastIndexOf('.');
  const lastComma = t.lastIndexOf(',');
  if (lastDot >= 0 && lastComma >= 0) {
    const decSep = lastDot > lastComma ? '.' : ',';
    t = t.split(decSep === '.' ? ',' : '.').join('');
    return read(decSep === ',' ? t.replace(',', '.') : t);
  }
  if (lastComma >= 0) {
    const parts = t.split(',');
    const asDecimal = parts.slice(0, -1).join('') + '.' + parts[parts.length - 1];
    if (parts[parts.length - 1].length === 3 && parts.slice(1).every(p => p.length === 3)) {
      // Ambiguous: thousands separator or decimal comma. Keep both.
      return [...read(parts.join('')), ...read(asDecimal)];
    }
    return read(asDecimal);
  }
  if (t.split('.').length > 2) t = t.replace(/\.(?=.*\.)/g, '');
  return read(t);
}

function labelKey(tok: string): string {
  // Map digits that sit next to letters back to letters ("Tota1" -> "total", "V0lume" -> "volume").
  return tok
    .toLowerCase()
    .replace(/(?<=[a-z])[015]|[015](?=[a-z])/g, d => (d === '0' ? 'o' : d === '1' ? 'l' : 's'))
    .replace(/[^a-z]/g, '');
}

function classifyWord(key: string): Field | 'date' | 'ignore' | 'neutral' | null {
  if (!key) return 'neutral';
  if (NEUTRAL_WORDS.has(key)) return 'neutral';
  for (const [field, prefixes] of LABEL_PREFIXES) {
    for (const p of prefixes) {
      // short prefixes must match the whole word ("no", "id", "dt"), long ones may prefix ("volume(ltr)")
      if (p.length <= 3 ? key === p || (key.startsWith(p) && field !== 'ignore' && key.length <= p.length + 4) : key.startsWith(p)) return field;
    }
  }
  return null;
}

function toIso(y: number, m: number, d: number): string | null {
  if (y < 100) y += 2000;
  if (m < 1 || m > 12 || d < 1 || d > 31 || y < 2000 || y > 2100) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCMonth() !== m - 1) return null;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

const monthNum = (s: string) => MONTHS[s.slice(0, 3).toLowerCase()];

export function extractDates(line: string, monthFirst: boolean): string[] {
  const found: string[] = [];
  for (const m of line.matchAll(/\b(20\d{2})[/\-.](\d{1,2})[/\-.](\d{1,2})\b/g)) {
    const iso = toIso(+m[1], +m[2], +m[3]);
    if (iso) found.push(iso);
  }
  for (const m of line.matchAll(/(?<![\d.,])(\d{1,2})\s?[/\-.]\s?(\d{1,2})\s?[/\-.]\s?(\d{4}|\d{2})(?![\d.,]*\d)/g)) {
    const a = +m[1], b = +m[2], y = +m[3];
    let iso: string | null;
    if (a > 12) iso = toIso(y, b, a);
    else if (b > 12) iso = toIso(y, a, b);
    else iso = monthFirst ? toIso(y, a, b) : toIso(y, b, a);
    if (iso) found.push(iso);
  }
  for (const m of line.matchAll(/\b(\d{1,2})[\s\-.]?([A-Za-z]{3,9})[\s\-.,]*(\d{4}|\d{2})\b/g)) {
    const mon = monthNum(m[2]);
    if (mon) { const iso = toIso(+m[3], mon, +m[1]); if (iso) found.push(iso); }
  }
  for (const m of line.matchAll(/\b([A-Za-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})\b/g)) {
    const mon = monthNum(m[1]);
    if (mon) { const iso = toIso(+m[3], mon, +m[2]); if (iso) found.push(iso); }
  }
  return found;
}

// Digits that thin or faded receipt print commonly turns into each other.
const CONFUSABLE: Record<string, string[]> = { '1': ['7'], '7': ['1'], '3': ['8'], '8': ['3', '6', '0'], '6': ['8', '5'], '5': ['6'], '0': ['8'] };

/** Every reading of `n` with exactly one confusable digit swapped. */
function digitFixes(n: Num): Num[] {
  if (!n.raw || n.fixed) return [];
  const out: Num[] = [];
  const add = (raw: string) => {
    const reading = readNumber(raw)[0];
    if (reading && reading.value > 0) out.push({ ...reading, id: n.id, raw, fixed: true });
  };
  for (let i = 0; i < n.raw.length; i++) {
    for (const alt of CONFUSABLE[n.raw[i]] ?? []) add(n.raw.slice(0, i) + alt + n.raw.slice(i + 1));
    // A speck read as an extra digit ("107.77" -> "107.717"): try dropping one digit.
    if (/\d/.test(n.raw[i]) && n.raw.replace(/\D/g, '').length >= 4) add(n.raw.slice(0, i) + n.raw.slice(i + 1));
  }
  return out;
}

const fmt = (n: number, dp: number) => {
  const s = n.toFixed(dp);
  return dp > 0 && s.includes('.') ? s.replace(/\.?0+$/, '') : s;
};

export function parseReceiptText(text: string, opts: ParseOptions = {}): ParsedReceipt {
  const now = opts.now ?? new Date();
  const lines = text.split(/\r?\n/).map(normaliseLine).filter(l => l.trim().length > 0);

  const labelled: Record<Field, Num[]> = { amount: [], rate: [], volume: [], odometer: [] };
  const all: Num[] = [];
  const dates: { iso: string; labelled: boolean }[] = [];
  let nextId = 0;
  /** A label at the end of a line waiting for its value on the next line. */
  let pending: Field | null = null;

  for (const line of lines) {
    const lineDates = extractDates(line, !!opts.monthFirst);
    const hasDateLabel = /\b(date|dt)\b/i.test(line);
    lineDates.forEach(iso => dates.push({ iso, labelled: hasDateLabel }));

    const tokens = line.split(/\s+/).filter(Boolean);
    let current: Field | null = null;
    let sawLabel = false;
    let lineNums = 0;
    const carry = pending;
    pending = null;

    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      const bare = tok.replace(/^[^\w$€£₹]+|[^\w%]+$/g, '');

      if (/\d/.test(bare) && !/[A-Za-z]{2,}/.test(bare)) {
        if (DATE_RE.test(bare) || TIME_RE.test(bare)) continue;
        const readings = readNumber(bare);
        if (!readings.length) continue;
        const intDigits = Math.floor(readings[0].value).toString().length;
        if (intDigits > 7) continue; // phone numbers, transaction IDs
        lineNums++;
        const id = nextId++;
        const nums = readings.map(r => ({ ...r, id, raw: bare }));
        all.push(...nums);

        // Unit suffix on the next token ("9.72 L", "1.789 EUR/L") wins over the running label.
        const next = (tokens[i + 1] ?? '').toLowerCase();
        const nextKey = next.replace(/[^a-z$€£₹/]/g, '');
        let field: Field | null = current ?? carry;
        if (VOLUME_UNITS.has(nextKey.replace(/[^a-z]/g, '')) && !nextKey.includes('/')) field = 'volume';
        else if (nextKey.includes('/') && RATE_UNITS.test(nextKey.replace('/', ''))) field = 'rate';
        else if (/^[\d.,]+(l|ltr|ltrs|lts)$/i.test(bare)) field = 'volume';
        if (field) labelled[field].push(...nums);
        continue;
      }

      const kind = classifyWord(labelKey(tok));
      if (kind === 'neutral') continue;
      if (kind === 'rate' || kind === 'volume' || kind === 'amount' || kind === 'odometer') {
        current = kind;
        sawLabel = true;
      } else {
        // date / ignore / unknown word: stop attributing numbers to the previous label
        current = null;
      }
    }

    if (sawLabel && lineNums === 0 && current) pending = current;
  }

  // ----- amount / rate / volume -----
  let amount: Num | undefined, rate: Num | undefined, volume: Num | undefined;
  let consistent = false;

  const plausibleVolume = (v: number) => v >= 0.3 && v <= 250;
  const plausibleRate = (r: number) => r >= 0.2 && r <= 5000;

  // strict: the difference a pump's rounding can produce (volume and rate to 2dp, amount to 2dp).
  // loose: 1.2%, used only as an unconfirmed fallback when OCR dropped a digit.
  const tryTriples = (A: Num[], R: Num[], V: Num[], strict: boolean, maxFixed = 0, exact = false) => {
    let best: { a: Num; r: Num; v: Num; score: number } | undefined;
    for (const a of A) for (const r of R) for (const v of V) {
      if (a.id === r.id || a.id === v.id || r.id === v.id) continue;
      const nFixed = (a.fixed ? 1 : 0) + (r.fixed ? 1 : 0) + (v.fixed ? 1 : 0);
      if (nFixed > maxFixed) continue;
      if (!plausibleVolume(v.value) || !plausibleRate(r.value) || a.value <= r.value || a.value <= v.value) continue;
      // Pumps always print litres and price with decimals; whole numbers that happen to multiply
      // (OCR junk like 3 x 3 = 9) are not a real match.
      if (v.decimals < 1 || r.decimals < 1) continue;
      const diff = Math.abs(r.value * v.value - a.value);
      const err = diff / a.value;
      if (exact ? diff > 0.011 : strict ? diff > r.value * 0.0051 + v.value * 0.0051 + 0.011 : err > 0.012) continue;
      // Prefer small error and properly formatted money (2 decimals) for the amount.
      const score = err + (a.decimals === 2 ? 0 : 0.002) + (a.decimals === 0 ? 0.003 : 0) + nFixed * 0.05;
      if (!best || score < best.score) best = { a, r, v, score };
    }
    return best;
  };

  const candidates = all.filter(n => n.value > 0);
  const pick = (xs: Num[]) => (xs.length ? xs : candidates);
  const attempts: [Num[], Num[], Num[]][] = [
    [labelled.amount, labelled.rate, labelled.volume],
    [pick(labelled.amount), pick(labelled.rate), pick(labelled.volume)],
    [candidates, candidates, candidates],
  ];
  let found = false;
  const run = (sets: [Num[], Num[], Num[]][], strict: boolean, maxFixed = 0, exact = false) => {
    for (const [A, R, V] of sets) {
      if (!A.length || !R.length || !V.length) continue;
      const t = tryTriples(A, R, V, strict, maxFixed, exact);
      if (t) { amount = t.a; rate = t.r; volume = t.v; consistent = strict; found = true; return true; }
    }
    return false;
  };

  // Thin thermal print often loses a stroke (7 -> 1, 8 -> 3, ...) or gains a speck. Variants with
  // ONE digit changed in ONE number are only accepted when they make amount = price x litres.
  const withFixes = (xs: Num[]) => [...xs, ...xs.flatMap(digitFixes)];
  const fixSets = () => attempts
    .filter(([A]) => A.length <= 60) // keep the search quick on long statements
    .map(([A, R, V]) => [withFixes(A), withFixes(R), withFixes(V)] as [Num[], Num[], Num[]]);

  // 1) The numbers as read agree (within a pump's rounding).
  if (run(attempts, true)) {
    // 1b) ...but only loosely: if fixing one digit makes them agree to the paisa, that's the
    //     better reading (e.g. "107.717 x 7.17" vs the printed "107.77 x 7.17 = 772.71").
    const a = amount as Num | undefined, rt = rate as Num | undefined, v = volume as Num | undefined;
    if (a && rt && v && Math.abs(rt.value * v.value - a.value) > 0.05) {
      const keep = { amount, rate, volume };
      if (!run(fixSets(), true, 1, true)) ({ amount, rate, volume } = keep);
    }
  } else {
    // 2) One-digit fix within the pump's rounding; 3) otherwise the loose 1.2% match (unconfirmed).
    if (!run(fixSets(), true, 1)) run(attempts, false);
  }
  const corrected: ParsedReceipt['corrected'] = [];
  if (amount?.fixed) corrected.push('amount');
  if (rate?.fixed) corrected.push('unitPrice');
  if (volume?.fixed) corrected.push('volume');

  if (!found) {
    const money = (xs: Num[]) => [...xs].sort((a, b) => (b.decimals === 2 ? 1 : 0) - (a.decimals === 2 ? 1 : 0) || b.value - a.value)[0];
    amount = money(labelled.amount) ?? money(candidates.filter(n => n.decimals === 2));
    rate = labelled.rate.find(n => plausibleRate(n.value) && n.decimals > 0) ?? labelled.rate.find(n => plausibleRate(n.value));
    volume = labelled.volume.find(n => plausibleVolume(n.value) && n.decimals > 0) ?? labelled.volume.find(n => plausibleVolume(n.value));
    if (amount && rate && amount.id === rate.id) rate = undefined;
    if (amount && volume && amount.id === volume.id) volume = undefined;
  }

  let amountStr = amount ? fmt(amount.value, 2) : '';
  let rateStr = rate ? fmt(rate.value, 3) : '';
  let volStr = volume ? fmt(volume.value, 3) : '';
  if (!found) {
    const a = amount?.value, r = rate?.value, v = volume?.value;
    if (a && r && !v) volStr = fmt(a / r, 2);
    else if (a && v && !r) rateStr = fmt(a / v, 2);
    else if (r && v && !a) amountStr = fmt(r * v, 2);
  }

  // ----- odometer: prefer the integer reading of "5,432" -----
  const odo = labelled.odometer.filter(n => n.value >= 10 && n.value < 2_000_000).sort((a, b) => b.value - a.value)[0];

  // ----- date -----
  const tomorrow = new Date(now.getTime() + 86400000).toISOString().slice(0, 10);
  const validDates = dates.filter(d => d.iso <= tomorrow);
  let date = (validDates.find(d => d.labelled) ?? validDates[0])?.iso ?? '';
  // A receipt being scanned is recent. A year more than a year back is almost always a faded
  // digit (2026 read as 2020): keep day and month, use this year (or last year if that would be
  // in the future).
  if (date && +date.slice(0, 4) < now.getFullYear() - 1) {
    const md = date.slice(4);
    const thisYear = `${now.getFullYear()}${md}`;
    date = thisYear <= tomorrow ? thisYear : `${now.getFullYear() - 1}${md}`;
  }

  // ----- station -----
  const station = detectStation(lines.join('\n'));

  // Pump receipts print rate and volume with 2-3 decimals; fewer usually means OCR dropped a digit.
  const confidence =
    (consistent ? 0.55 : found ? 0.25 : 0) +
    (rate && rate.decimals >= 2 ? 0.15 : 0) +
    (volume && volume.decimals >= 2 ? 0.15 : 0) +
    (amount && amount.decimals === 2 ? 0.1 : 0) +
    (date ? 0.05 : 0);

  return {
    amount: amountStr,
    unitPrice: rateStr,
    volume: volStr,
    date,
    odometer: odo ? fmt(odo.value, 1) : '',
    stationName: station,
    consistent,
    corrected,
    confidence: Math.round(confidence * 100) / 100,
  };
}
