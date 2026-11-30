// Receipt text -> fields. Run with: npm test
import { parseReceiptText } from '../src/utils/receiptParser.ts';

const now = new Date('2026-11-30T12:00:00Z');
type Exp = Partial<Record<'amount' | 'unitPrice' | 'volume' | 'date' | 'odometer' | 'stationName', string>>;
const cases: { name: string; text: string; exp: Exp; monthFirst?: boolean; corrected?: string[]; notConsistent?: boolean }[] = [
  {
    name: 'IOCL clean',
    text: `INDIAN OIL CORPORATION LTD
COCO VARTHUR ROAD
Tel: 08012345678
Receipt No: 004512
Date: 28/11/2026  Time: 18:42
Product: PETROL
Rate(Rs/Ltr): 102.92
Volume(Ltr.): 9.72
Amount(Rs): 1000.00
Vehicle No: KA01AB1234
Thank You! Visit Again`,
    exp: { amount: '1000', unitPrice: '102.92', volume: '9.72', date: '2026-11-28', stationName: 'Indian Oil' },
  },
  {
    name: 'Noisy OCR: Tota1, letters in numbers, spaced decimals',
    text: `HP PETROL PUMP
Dt: 2S-11-26 10:15
Rate : 1O3. 94
Vo1ume : 4.8l
Tota1 Amt: 5OO.OO`,
    exp: { amount: '500', unitPrice: '103.94', volume: '4.81', date: '2026-11-25', stationName: 'HP' },
  },
  {
    name: 'Values on line below labels',
    text: `BHARAT PETROLEUM
DATE
14/04/2026
SALE
1,098.99
RATE
104.21
VOLUME
10.546`,
    exp: { amount: '1098.99', unitPrice: '104.21', volume: '10.546', date: '2026-04-14', stationName: 'Bharat Petroleum' },
  },
  {
    name: 'No labels, consistency check only',
    text: `SHELL
28.11.2026
XTRA PREMIUM
106.31 x 4.703
499.99
CARD ****1234`,
    exp: { amount: '499.99', unitPrice: '106.31', volume: '4.703', date: '2026-11-28', stationName: 'Shell' },
  },
  {
    name: 'Missing volume -> derived',
    text: `Nayara Energy
Date: 01-11-2026
Price: 100.00
Amount: 750.00`,
    exp: { amount: '750', unitPrice: '100', volume: '7.5', date: '2026-11-01', stationName: 'Nayara' },
  },
  {
    name: 'US gallons receipt, month-first',
    monthFirst: true,
    text: `CHEVRON #2041
11/05/2026 07:12 AM
PUMP 4  REGULAR
GALLONS 3.214
PRICE/GAL $3.899
FUEL SALE $12.53
TOTAL $12.53`,
    exp: { amount: '12.53', unitPrice: '3.899', volume: '3.214', date: '2026-11-05', stationName: 'Chevron' },
  },
  {
    name: 'EU decimal comma',
    text: `ESSO Station
28/11/2026
Super 95  23,45 L  x 1,789 EUR/L
TOTAL EUR 41,95`,
    exp: { amount: '41.95', unitPrice: '1.789', volume: '23.45', date: '2026-11-28', stationName: 'Esso' },
  },
  {
    name: 'Odometer and future date ignored',
    text: `Jio-bp Mobility
Date: 20/11/2026
Odometer: 5,432
Rate: 103.50 Vol: 5.80 Amount: 600.30
Valid till 31/12/2027`,
    exp: { amount: '600.3', unitPrice: '103.5', volume: '5.8', date: '2026-11-20', odometer: '5432', stationName: 'Jio-bp' },
  },
  {
    name: 'Phone and receipt numbers do not confuse amount',
    text: `INDIAN OIL
Ph 9876543210 GSTIN 29ABCDE1234F1Z5
Txn ID 202611281234567
Date 28 Nov 2026
Preset Value 300.00
Rate 102.92
Volume 2.91`,
    exp: { amount: '300', unitPrice: '102.92', volume: '2.91', date: '2026-11-28' },
  },
  // ---- digit auto-correction (thin thermal print) ----
  { name: '7->1 in price is corrected', text: 'INDIAN OIL\nRate(Rs/Ltr): 101.77\nVolume(Ltr.): 7.17\nAmount(Rs): 772.71', exp: { unitPrice: '107.77', volume: '7.17', amount: '772.71' }, corrected: ['unitPrice'] },
  { name: '7->1 in litres is corrected', text: 'HP\nRate : 107.77\nVolume : 1.17 L\nSale : 772.71', exp: { unitPrice: '107.77', volume: '7.17', amount: '772.71' }, corrected: ['volume'] },
  { name: '7->1 in amount is corrected', text: 'BPCL\nRATE 107.17\nVOLUME 16.58\nSALE 1177.00', exp: { unitPrice: '107.17', volume: '16.58', amount: '1777' }, corrected: ['amount'] },
  { name: 'phantom extra digit is dropped', text: 'INDIAN OIL\nRate(Rs/Ltr): 107.717\nVolume(Ltr.): 7.17\nAmount(Rs): 772.71', exp: { unitPrice: '107.77', volume: '7.17', amount: '772.71' }, corrected: ['unitPrice'] },
  { name: 'whole-number OCR junk is not a match', text: `SARE
Rat 3
9
Tis 3`, exp: {}, notConsistent: true },
  { name: 'real Shell receipt text (Varthur Road)', text: `SHELL VARTHUR ROAD
GK ENTERPRISES
NO-66 SIDDAPURA VILLAGE
BANGALORE-560066
GSTIN-29AKIPG9918K1ZI
SITE ID.10048885
Pump No: 5
Grade: ULP-PETROL
Volume: 1.85L
Unit price(INR): 127.98
Amount(INR): 236.76
Wed 25/11/2026 19:45 7368
THANK YOU & VISIT AGAGIN`, exp: { amount: '236.76', unitPrice: '127.98', volume: '1.85', date: '2026-11-25', stationName: 'Shell' } },
  { name: 'faded year 2020 read as this year', text: `SHELL
Wed 25/11/2020 19:45
Volume: 1.85L
Unit price(INR): 127.98
Amount(INR): 236.76`, exp: { date: '2026-11-25' } },
  { name: 'correct receipt is never "fixed"', text: 'Rate: 102.92\nVolume: 9.72\nAmount: 1000.00', exp: { unitPrice: '102.92', volume: '9.72', amount: '1000' }, corrected: [] },
  { name: 'unfixable receipt is not invented', text: 'Rate: 102.92\nVolume: 4.00\nAmount: 1000.00', exp: { amount: '1000' }, corrected: [], notConsistent: true },
];

let fail = 0;
for (const c of cases) {
  const r = parseReceiptText(c.text, { now, monthFirst: c.monthFirst }) as unknown as Record<string, unknown>;
  const errs = Object.entries(c.exp).filter(([k, v]) => r[k] !== v).map(([k, v]) => `${k}: got "${r[k]}" want "${v}"`);
  if (c.corrected && JSON.stringify(r.corrected) !== JSON.stringify(c.corrected)) errs.push(`corrected: got ${JSON.stringify(r.corrected)} want ${JSON.stringify(c.corrected)}`);
  if (c.notConsistent && r.consistent) errs.push('should not be marked as cross-checked');
  if (errs.length) { fail++; console.log(`FAIL ${c.name}\n   ${errs.join('\n   ')}`); }
  else console.log(`ok   ${c.name}`);
}
console.log(`receipts: ${cases.length - fail}/${cases.length} passed\n`);
if (fail) process.exitCode = 1;
