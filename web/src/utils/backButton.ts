import { useEffect, useRef } from 'react';

// Android back button: open forms/panels register a "close me" handler. The newest one
// runs first; with nothing open, App.tsx goes to the home tab or leaves the app.
const stack: { id: number; close: () => void }[] = [];
let nextId = 0;

/** Runs the most recently registered close handler. Returns false if nothing was open. */
export function handleBack(): boolean {
  const top = stack[stack.length - 1];
  if (!top) return false;
  top.close();
  return true;
}

/** While `open` is true, the Android back button calls `close` instead of leaving the page. */
export function useBackClose(open: boolean, close: () => void) {
  const closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => {
    if (!open) return;
    const entry = { id: nextId++, close: () => closeRef.current() };
    stack.push(entry);
    return () => {
      const i = stack.findIndex(e => e.id === entry.id);
      if (i >= 0) stack.splice(i, 1);
    };
  }, [open]);
}
