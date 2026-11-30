// Turns the text of a fuel statement / transaction history PDF into transactions.
// Works with any station or app (fuel-app histories, loyalty statements, fuel-card or bank
// statements): it pairs each transaction date with the nearest money amount, and picks up
// litres / price per litre when the statement prints them. No layout is hard-coded.

import { detectStation, extractDates, normaliseLine, readNumber } from './receiptParser';

export interface StatementTxn {
  date: string; // yyyy-mm-dd
  amount: number;
  volume?: number;
  rate?: number;
  station: string;
}

interface Opts { monthFirst?: boolean; now?: Date }

const CURRENCY = /^(₹|rs\.?|inr|\$|us\$|usd|€|eur|£|gbp|a\$|aud|s\$|sgd|rm|myr|rp|idr|฿|thb|₱|php|aed|r\$|brl|zar|npr|lkr|¥|jpy|nz\$|nzd|c\$|cad)$/i;
const VOLUME_UNIT = /^(l|lt|ltr|ltrs|lts|litres?|liters?|gal|gals|gallons?)\.?$/i;
// Numbers on lines/labels like these are not the fuel amount.
const NOT_AMOUNT = /\b(points?|pts|reward|cashback|balance|opening|closing|limit|available|discount|savings?|tax|gst|cgst|sgst|igst|vat|fee|surcharge|odometer|odo|km)\b/i;
const HEADER_LINE = /\b(statement|period|generated|printed|from\b.*\bto\b|summary|grand\s*total|total\s*(spend|spent|amount|transactions))\b/i;

interface Money { line: number; value: number; currency: boolean }
interface Tagged { line: number; value: number }

export function parseStatementText(text: string, opts: Opts = {}): StatementTxn[] {
  const now = opts.now ?? new Date();
  const tomorrow = new Date(now.getTime() + 86400000).toISOString().slice(0, 10);
  const lines = text.split(/\r?\n/).map(normaliseLine).filter(l => l.trim());
  const docStation = detectStation(text);

  const anchors: { line: number; date: string }[] = [];
  const money: Money[] = [];
  const volumes: Tagged[] = [];
  const rates: Tagged[] = [];

  lines.forEach((line, i) => {
    const dates = extractDates(line, !!opts.monthFirst).filter(d => d <= tomorrow);
    const isHeader = HEADER_LINE.test(line);
    // A line with one date is a transaction; two+ dates is usually a statement period.
    if (dates.length === 1 && !isHeader) anchors.push({ line: i, date: dates[0] });
    if (isHeader) return;

    const tokens = line.split(/\s+/).filter(Boolean);
    for (let t = 0; t < tokens.length; t++) {
      const raw = tokens[t];
      // Strip a currency glued to the number: "₹1,098.99", "Rs.500", "$12.53", "1098.99INR"
      const m = /^([^\d]*?)(\d[\d.,]*)([^\d]*)$/.exec(raw.replace(/[,;)]$/, ''));
      if (!m || /^\d{1,4}[/\-.]\d{1,2}[/\-.]\d{2,4}$/.test(m[2]) || /^\d{1,2}:\d{2}/.test(raw)) continue;
      const [, pre, num, post] = m;
      const reading = readNumber(num)[0];
      if (!reading || reading.value <= 0) continue;

      const prev = (tokens[t - 1] ?? '').replace(/[:]/g, '');
      const next = (tokens[t + 1] ?? '').replace(/[:.,]$/g, '');
      const unitAfter = (post || next).toLowerCase();

      if (VOLUME_UNIT.test(unitAfter) || /^(vol|volume|qty|litres?|liters?|ltrs?)$/i.test(prev)) {
        volumes.push({ line: i, value: reading.value });
        continue;
      }
      if (/\/(l|ltr|lt|litre|liter|gal)$/i.test(unitAfter) || /^(rate|price)$/i.test(prev)) {
        rates.push({ line: i, value: reading.value });
        continue;
      }
      const currency = CURRENCY.test(pre) || CURRENCY.test(prev) || CURRENCY.test(post) || CURRENCY.test(next);
      if (!currency && reading.decimals !== 2) continue; // IDs, counts, years
      const before = tokens.slice(Math.max(0, t - 3), t).join(' ');
      // "GST 0.00" / "Balance 2,550.50" / "30.00 points" / "5,432 km"
      if (NOT_AMOUNT.test(before) || /^(points?|pts|km|kms|miles)$/i.test(next)) continue;
      money.push({ line: i, value: reading.value, currency });
    }
  });

  if (!anchors.length) return [];

  // Assign every amount / volume / rate to the closest transaction date (by line distance).
  // Ties go to the date above, which is how most statements are laid out.
  const nearest = (line: number) => {
    let best = 0;
    for (let a = 1; a < anchors.length; a++) {
      const d = Math.abs(anchors[a].line - line);
      const bd = Math.abs(anchors[best].line - line);
      if (d < bd || (d === bd && anchors[a].line < line && anchors[best].line > line)) best = a;
    }
    // Ignore numbers that are far away from any date (headers, footers).
    return Math.abs(anchors[best].line - line) <= 4 ? best : -1;
  };

  const rows = anchors.map(() => ({ money: [] as Money[], volume: [] as number[], rate: [] as number[] }));
  for (const m of money) { const a = nearest(m.line); if (a >= 0) rows[a].money.push(m); }
  for (const v of volumes) { const a = nearest(v.line); if (a >= 0) rows[a].volume.push(v.value); }
  for (const r of rates) { const a = nearest(r.line); if (a >= 0) rows[a].rate.push(r.value); }

  const out: StatementTxn[] = [];
  anchors.forEach((anchor, a) => {
    const row = rows[a];
    if (!row.money.length) return;
    // Prefer amounts written with a currency; among those, the first in reading order.
    const pool = row.money.some(m => m.currency) ? row.money.filter(m => m.currency) : row.money;
    let amount = pool[0].value;
    const volume = row.volume.find(v => v >= 0.3 && v <= 250);
    let rate = row.rate[0];
    // If the row has rate × volume, trust the money value that matches it.
    if (volume && rate) {
      const match = row.money.find(m => Math.abs(m.value - volume * rate!) <= m.value * 0.012);
      if (match) amount = match.value;
    } else if (volume && !rate) {
      rate = Math.round((amount / volume) * 100) / 100;
    }
    // Station: the date's own line, then the lines up to the next transaction, then the document.
    const nextLine = anchors[a + 1]?.line ?? Math.min(lines.length, anchor.line + 3);
    const rowText = lines.slice(anchor.line + 1, nextLine).join('\n');
    out.push({
      date: anchor.date,
      amount,
      volume,
      rate,
      station: detectStation(lines[anchor.line]) || detectStation(rowText) || docStation,
    });
  });
  return out;
}
