// Statement / transaction-history PDF text -> transactions. Run with: npm test
import { parseStatementText } from '../src/utils/statementParser.ts';
import { detectStation } from '../src/utils/receiptParser.ts';

const now = new Date('2026-11-30T12:00:00Z');
type Exp = { date: string; amount: number; volume?: number; rate?: number; station?: string };
const cases: { name: string; text: string; exp: Exp[]; monthFirst?: boolean }[] = [
  {
    name: 'Shell Asia app history (original format)',
    text: `Shell Asia Transaction History
Statement period 01/04/2026 - 30/04/2026
Varthur Road   INR 1,098.99   14/04/2026, 11:59   + 45 points
Whitefield   INR 500.00   20/04/2026, 08:12   + 20 points
Total spent INR 1,598.99`,
    exp: [{ date: '2026-04-14', amount: 1098.99, station: 'Shell' }, { date: '2026-04-20', amount: 500, station: 'Shell' }],
  },
  {
    name: 'IndianOil One app table with litres',
    text: `IndianOil ONE - Transaction History
Date   Outlet   Product   Qty (L)   Rate   Amount (₹)
02/11/2026   COCO Koramangala   XP95   4.62 L   ₹108.25/L   ₹500.00
15/11/2026   Sri Ganesh Fuels   Petrol   9.72 L   ₹102.92/L   ₹1,000.00
Reward points earned 30.00`,
    exp: [
      { date: '2026-11-02', amount: 500, volume: 4.62, rate: 108.25, station: 'Indian Oil' },
      { date: '2026-11-15', amount: 1000, volume: 9.72, rate: 102.92, station: 'Indian Oil' },
    ],
  },
  {
    name: 'Bank card statement, mixed stations, amount on next line',
    text: `HDFC Bank Credit Card Statement
Statement Date 25/11/2026   Payment Due 15/12/2026
Opening balance 12,450.00
03/11/2026 HPCL SRI RAM AUTO BANGALORE
750.00
09/11/2026 BHARAT PETROLEUM KR PURAM
1,200.50
21/11/2026 NAYARA ENERGY HOSKOTE
600.00
Closing balance 2,550.50`,
    exp: [
      { date: '2026-11-03', amount: 750, station: 'HP' },
      { date: '2026-11-09', amount: 1200.5, station: 'Bharat Petroleum' },
      { date: '2026-11-21', amount: 600, station: 'Nayara' },
    ],
  },
  {
    name: 'US fuel card, month-first, gallons',
    monthFirst: true,
    text: `Fleet Fuel Card - November 2026
11/03/2026  CHEVRON 0204   3.214 gal   $3.899/gal   $12.53
11/17/2026  CIRCLE K 4412  4.002 gal   $3.659/gal   $14.64`,
    exp: [
      { date: '2026-11-03', amount: 12.53, volume: 3.214, rate: 3.899, station: 'Chevron' },
      { date: '2026-11-17', amount: 14.64, volume: 4.002, rate: 3.659, station: 'Circle K' },
    ],
  },
  {
    name: 'Jio-bp e-receipts list with odometer/tax noise',
    text: `Jio-bp Mobility Station - Receipts
Date: 05-11-2026   Odometer 5,432 km
Amount Rs. 650.00   GST 0.00
Date: 19-11-2026   Odometer 5,890 km
Amount Rs. 700.00   GST 0.00`,
    exp: [{ date: '2026-11-05', amount: 650, station: 'Jio-bp' }, { date: '2026-11-19', amount: 700, station: 'Jio-bp' }],
  },
];

let fail = 0;
for (const c of cases) {
  const got = parseStatementText(c.text, { now, monthFirst: c.monthFirst });
  const errs: string[] = [];
  if (got.length !== c.exp.length) errs.push(`got ${got.length} transactions, want ${c.exp.length}`);
  c.exp.forEach((e, i) => {
    const g = got[i] as unknown as Record<string, unknown> | undefined;
    if (!g) return;
    for (const [k, v] of Object.entries(e)) if (g[k] !== v) errs.push(`#${i} ${k}: got ${g[k]} want ${v}`);
  });
  if (errs.length) { fail++; console.log(`FAIL ${c.name}\n   ${errs.join('\n   ')}`); } else console.log(`ok   ${c.name}`);
}

const brands: [string, string][] = [
  ['XP95 PETROL 108.25', 'Indian Oil'], ['poWer 99 Hindustan Petroleum', 'HP'], ['SPEED 97 BPCL', 'Bharat Petroleum'],
  ['Shell V-Power', 'Shell'], ['Jio-bp mobility station', 'Jio-bp'], ['ADNOC DISTRIBUTION', 'ADNOC'],
  ['PETRONAS DAGANGAN', 'Petronas'], ['Circle K #4412', 'Circle K'], ['BP Ultimate 98', 'BP'], ['Sri Ganesh Fuels', ''],
];
for (const [t, want] of brands) {
  const g = detectStation(t);
  if (g !== want) { fail++; console.log(`FAIL brand "${t}": got "${g}" want "${want}"`); }
}
console.log(`statements + ${brands.length} brands: ${fail ? `${fail} failure(s)` : 'all passed'}\n`);
if (fail) process.exitCode = 1;
