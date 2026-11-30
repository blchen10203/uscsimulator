// localStorage, or null when the browser blocks it (reading the property itself can throw).
export function storage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}
