// In-app replacements for the browser's alert / confirm / prompt pop-ups.
//
//   notify('Fill-up saved', { tone: 'success' })               small notice at the bottom
//   await ask({ title: 'Restore backup?', destructive: true })  slide-up panel, resolves true/false
//   await askNumber({ title: 'Fuel price per litre' })          slide-up panel with a number field
//   await deleteWithUndo(db.rides, id, 'Ride')                  delete now, "Undo" on the notice
//
// These are plain functions so non-React code can use them; <FeedbackHost /> renders them.

import type { Table } from 'dexie';
import { successHaptic, warningHaptic } from './haptics';

export type Tone = 'info' | 'success' | 'warning' | 'error';

export interface Toast {
  id: number;
  message: string;
  title?: string;
  tone: Tone;
  action?: { label: string; onClick: () => void };
  duration: number;
}

export interface Sheet {
  id: number;
  kind: 'confirm' | 'number';
  title: string;
  message?: string;
  confirmLabel: string;
  cancelLabel: string;
  destructive?: boolean;
  placeholder?: string;
  resolve: (value: boolean | number | null) => void;
}

interface State { toasts: Toast[]; sheets: Sheet[] }

let state: State = { toasts: [], sheets: [] };
const listeners = new Set<(s: State) => void>();
let nextId = 1;

function set(next: State) {
  state = next;
  listeners.forEach(l => l(state));
}

export function subscribe(listener: (s: State) => void): () => void {
  listeners.add(listener);
  listener(state);
  return () => { listeners.delete(listener); };
}

export function dismissToast(id: number) {
  set({ ...state, toasts: state.toasts.filter(t => t.id !== id) });
}

/** Small notice at the bottom of the screen; disappears by itself. */
export function notify(message: string, opts: { title?: string; tone?: Tone; action?: Toast['action']; duration?: number } = {}) {
  const tone = opts.tone ?? 'info';
  // Longer messages and ones with an action stay a bit longer.
  const duration = opts.duration ?? (opts.action ? 5000 : Math.min(8000, 2500 + message.length * 35));
  const toast: Toast = { id: nextId++, message, title: opts.title, tone, action: opts.action, duration };
  // Keep at most two on screen; newest at the bottom.
  set({ ...state, toasts: [...state.toasts.slice(-1), toast] });
  if (tone === 'success') successHaptic();
  if (tone === 'error' || tone === 'warning') warningHaptic();
  return toast.id;
}

/** Slide-up question with two buttons. Resolves true when confirmed. */
export function ask(opts: { title: string; message?: string; confirmLabel?: string; cancelLabel?: string; destructive?: boolean }): Promise<boolean> {
  return new Promise(resolve => {
    const sheet: Sheet = {
      id: nextId++,
      kind: 'confirm',
      title: opts.title,
      message: opts.message,
      confirmLabel: opts.confirmLabel ?? 'OK',
      cancelLabel: opts.cancelLabel ?? 'Cancel',
      destructive: opts.destructive,
      resolve: v => resolve(v === true),
    };
    if (opts.destructive) warningHaptic();
    set({ ...state, sheets: [...state.sheets, sheet] });
  });
}

/** Slide-up panel asking for a positive number. Resolves null when cancelled. */
export function askNumber(opts: { title: string; message?: string; placeholder?: string; confirmLabel?: string }): Promise<number | null> {
  return new Promise(resolve => {
    const sheet: Sheet = {
      id: nextId++,
      kind: 'number',
      title: opts.title,
      message: opts.message,
      placeholder: opts.placeholder,
      confirmLabel: opts.confirmLabel ?? 'Continue',
      cancelLabel: 'Cancel',
      resolve: v => resolve(typeof v === 'number' && v > 0 ? v : null),
    };
    set({ ...state, sheets: [...state.sheets, sheet] });
  });
}

/** Called by the host when a panel is answered or dismissed. */
export function closeSheet(id: number, value: boolean | number | null) {
  const sheet = state.sheets.find(s => s.id === id);
  set({ ...state, sheets: state.sheets.filter(s => s.id !== id) });
  sheet?.resolve(value);
}

/** Deletes a row right away and offers Undo, instead of asking "Are you sure?" first. */
export async function deleteWithUndo<T>(table: Table<T, number>, id: number, label: string, onUndo?: () => void) {
  const row = await table.get(id);
  if (!row) return;
  await table.delete(id);
  warningHaptic();
  notify(`${label} deleted`, {
    action: {
      label: 'Undo',
      onClick: async () => {
        await table.put(row);
        onUndo?.();
      },
    },
  });
}
