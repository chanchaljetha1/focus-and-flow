// src/lib/cafe-storage.ts
//
// The Café Corner's ONLY persisted field (§5.2 / §8): a single timestamp of the
// last time the reveal completed. Everything else in the corner derives from
// Session data. Kept in localStorage alongside the app's other small flags
// (theme, sound, garden preview) rather than IndexedDB — it is one scalar.

const KEY = "ff_last_cafe_visit";

export function getLastCafeVisit(): number | null {
  if (typeof window === "undefined") return null;
  const v = localStorage.getItem(KEY);
  return v ? Number(v) : null;
}

export function setLastCafeVisit(ts: number): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEY, String(ts));
}
