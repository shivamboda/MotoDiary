import * as pdfjsLib from 'pdfjs-dist';
import { parseStatementText } from './statementParser';
import type { StatementTxn } from './statementParser';
import { parseReceiptText } from './receiptParser';
import type { ParsedReceipt } from './receiptParser';
import { getCurrency } from './preferences';

// We need to set the worker source to use pdf.js in a Vite environment
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.mjs',
  import.meta.url
).toString();

export type PdfImportResult =
  | { kind: 'receipt'; receipt: ParsedReceipt }
  | { kind: 'statement'; transactions: StatementTxn[] }
  | { kind: 'empty'; text: string };

/** Extract text with line breaks preserved (pdf.js gives positioned fragments, not lines). */
async function pdfToText(file: File): Promise<string> {
  const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
  const pages: string[] = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    const items = (content.items as { str: string; transform: number[]; height?: number }[])
      .filter(it => typeof it.str === 'string' && it.str.trim())
      .map(it => ({ text: it.str, x: it.transform[4], y: it.transform[5], h: Math.abs(it.transform[3]) || it.height || 10 }));
    // Group fragments into rows by their y position, then order each row left to right.
    items.sort((a, b) => b.y - a.y || a.x - b.x);
    const rows: { y: number; h: number; parts: typeof items }[] = [];
    for (const it of items) {
      const row = rows.find(r => Math.abs(r.y - it.y) < Math.max(2, Math.min(r.h, it.h) * 0.5));
      if (row) row.parts.push(it);
      else rows.push({ y: it.y, h: it.h, parts: [it] });
    }
    rows.sort((a, b) => b.y - a.y);
    pages.push(rows.map(r => r.parts.sort((a, b) => a.x - b.x).map(p => p.text.trim()).join('   ')).join('\n'));
  }
  return pages.join('\n');
}

export const PdfParser = {
  /**
   * Reads any fuel PDF: a single e-receipt from a pump or app (returned as a receipt to
   * pre-fill the form), or a statement / transaction history from any station, fuel card
   * or bank (returned as a list of transactions).
   */
  async parse(file: File): Promise<PdfImportResult> {
    const text = await pdfToText(file);
    const opts = { monthFirst: getCurrency() === 'USD' };
    const transactions = parseStatementText(text, opts);
    const receipt = parseReceiptText(text, opts);

    if (transactions.length <= 1 && (receipt.amount || receipt.volume)) {
      return { kind: 'receipt', receipt };
    }
    if (transactions.length) return { kind: 'statement', transactions };
    return { kind: 'empty', text };
  },
};
