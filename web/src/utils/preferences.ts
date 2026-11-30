// App-wide preferences stored in localStorage (not tied to a specific bike).

const KEY_CHAIN_INTERVAL = 'st_chain_lube_interval';
const KEY_KEY_REMINDER = 'st_key_reminder';
const KEY_CHAIN_REMINDER = 'st_chain_lube_reminder';


function read(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}
function write(key: string, value: string) {
  try { localStorage.setItem(key, value); } catch { /* ignore */ }
}

/** The app works in Indian Rupees. */
export function getCurrency(): string {
  return 'INR';
}

/** Locale used for number grouping: Indian grouping for INR, device locale otherwise. */
export function getNumberLocale(): string | undefined {
  return getCurrency() === 'INR' ? 'en-IN' : undefined;
}

export function getCurrencySymbol(code = getCurrency()): string {
  try {
    const parts = new Intl.NumberFormat(getNumberLocale(), { style: 'currency', currency: code }).formatToParts(0);
    return parts.find(p => p.type === 'currency')?.value ?? code;
  } catch {
    return code;
  }
}

export function getChainLubeInterval(): number {
  const v = parseFloat(read(KEY_CHAIN_INTERVAL) || '');
  return v > 0 ? v : 500;
}
export function setChainLubeInterval(km: number) {
  if (km > 0) write(KEY_CHAIN_INTERVAL, String(km));
}

export function isKeyReminderEnabled(): boolean {
  return read(KEY_KEY_REMINDER) === 'true';
}
export function setKeyReminderEnabled(enabled: boolean) {
  write(KEY_KEY_REMINDER, String(enabled));
}

/** Chain lube reminder on/off (on unless the user turned it off). */
export function isChainLubeEnabled(): boolean {
  return read(KEY_CHAIN_REMINDER) !== 'false';
}
export function setChainLubeEnabled(enabled: boolean) {
  write(KEY_CHAIN_REMINDER, String(enabled));
}
