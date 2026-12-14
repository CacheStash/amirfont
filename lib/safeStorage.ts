function storage(kind: 'localStorage' | 'sessionStorage') {
  // Keep failed writes (including deletions) visible for this tab.
  const fallback = new Map<string, string | null>();
  function access(key: string, value?: string | null): string | null {
    if (value === undefined && fallback.has(key)) return fallback.get(key) ?? null;
    try {
      const store = window[kind];
      if (value === undefined) return store.getItem(key);
      if (value === null) store.removeItem(key);
      else store.setItem(key, value);
      fallback.delete(key);
    } catch (error) {
      console.warn(kind, value === undefined ? 'read failed' : 'write failed', error);
      if (value !== undefined) fallback.set(key, value);
    }
    return null;
  }
  return {
    getItem: (key: string) => access(key),
    setItem: (key: string, value: string) => access(key, value),
    removeItem: (key: string) => access(key, null),
    invalidate: (key: string | null) => key === null ? fallback.clear() : fallback.delete(key),
  };
}
export const safeLocal = storage('localStorage');
export const safeSession = storage('sessionStorage');
