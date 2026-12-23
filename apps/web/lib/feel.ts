// Small "real app" touches shared by several screens.
/** A short buzz. Silently does nothing where the browser has no vibration (iPhone). */
export const buzz = (pattern: number | number[] = 30) => { try { navigator.vibrate?.(pattern); } catch { /* not allowed before a tap */ } };
export const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
