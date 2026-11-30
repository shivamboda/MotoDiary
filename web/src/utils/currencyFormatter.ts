import { getCurrency, getCurrencySymbol, getNumberLocale } from './preferences';

function fmt(amount: number, options: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(getNumberLocale(), {
    style: 'currency',
    currency: getCurrency(),
    ...options,
  }).format(amount);
}

export const CurrencyFormatter = {
  format(amount: number): string {
    return fmt(amount, { maximumFractionDigits: 0 });
  },

  formatWithDecimals(amount: number): string {
    return fmt(amount, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  },

  /** Number only, no currency symbol (pair with `symbol()` when styling them separately). */
  formatNumber(amount: number): string {
    return new Intl.NumberFormat(getNumberLocale(), { maximumFractionDigits: 0 }).format(amount);
  },

  symbol(): string {
    return getCurrencySymbol();
  },

  formatCompact(amount: number): string {
    const s = getCurrencySymbol();
    if (getCurrency() === 'INR') {
      if (amount >= 10000000) return `${s}${(amount / 10000000).toFixed(1)}Cr`;
      if (amount >= 100000) return `${s}${(amount / 100000).toFixed(1)}L`;
    } else if (amount >= 1000000) {
      return `${s}${(amount / 1000000).toFixed(1)}M`;
    }
    if (amount >= 1000) return `${s}${(amount / 1000).toFixed(1)}K`;
    return this.format(amount);
  },
};
