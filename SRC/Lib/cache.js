import { useCallback, useEffect, useRef, useState } from "react";

// Tiny stale-while-revalidate cache. Cached data paints immediately while the
// fetcher revalidates in the background. Nothing here is persisted.
const cache = new Map();
const pending = new Map();

export function peek(key) {
  return cache.get(key);
}

export function setCache(key, value) {
  cache.set(key, value);
  return value;
}

export function clearCache() {
  cache.clear();
  pending.clear();
}

export function load(key, fetcher) {
  if (pending.has(key)) return pending.get(key);
  const promise = Promise.resolve()
    .then(fetcher)
    .then(
      (data) => {
        cache.set(key, data);
        pending.delete(key);
        return data;
      },
      (err) => {
        pending.delete(key);
        throw err;
      }
    );
  pending.set(key, promise);
  return promise;
}

export function prefetch(key, fetcher) {
  return load(key, fetcher).catch(() => undefined);
}

export function useResource(key, fetcher) {
  const [tick, setTick] = useState(0);
  const [entry, setEntry] = useState(() => {
    const cached = peek(key);
    return { key, data: cached, loading: cached === undefined, error: null };
  });
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  useEffect(() => {
    let alive = true;
    const cached = peek(key);
    setEntry((prev) =>
      prev.key === key
        ? {
            key,
            data: cached !== undefined ? cached : prev.data,
            loading: cached === undefined,
            error: null,
          }
        : { key, data: cached, loading: cached === undefined, error: null }
    );
    load(key, () => fetcherRef.current())
      .then((fresh) => {
        if (!alive) return;
        setEntry({ key, data: fresh, loading: false, error: null });
      })
      .catch((err) => {
        if (!alive) return;
        setEntry((prev) =>
          prev.key === key ? { ...prev, loading: false, error: err } : prev
        );
      });
    return () => {
      alive = false;
    };
  }, [key, tick]);

  const refresh = useCallback(() => setTick((t) => t + 1), []);

  // The key changed during this render, before the effect has run: answer from
  // the cache for the new key rather than showing the previous key's data.
  if (entry.key !== key) {
    const cached = peek(key);
    return { data: cached, loading: cached === undefined, error: null, refresh };
  }
  return { data: entry.data, loading: entry.loading, error: entry.error, refresh };
}
