import { useEffect, useState } from "react";

// Small fetch wrapper for our own API. Throws Error(message) on failure.
export async function api(path, { method = "GET", body } = {}) {
  const res = await fetch(`/api/${path}`, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (method !== "GET") clearCache();
  const data = res.status === 204 ? {} : await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || "Something went wrong"), { status: res.status });
  return data;
}

// Cloudinary URL resized on the fly (and served as WebP/AVIF where supported).
export const img = (url, width) => url.replace("/upload/", `/upload/c_limit,w_${width},q_auto,f_auto/`);

export const npr = (n) => `NPR ${Number(n).toLocaleString("en-IN")}`;

export const TYPE_LABEL = { room: "Room", flat: "Flat", house: "House" };

export const STATUS_STYLE = {
  pending: { label: "Waiting for approval", cls: "bg-amber-100 text-amber-800" },
  approved: { label: "Live", cls: "bg-emerald-100 text-emerald-800" },
  rejected: { label: "Rejected", cls: "bg-red-100 text-red-800" },
  rented: { label: "Rented", cls: "bg-stone-200 text-stone-700" },
};

export function StatusBadge({ status }) {
  const s = STATUS_STYLE[status];
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${s.cls}`}>{s.label}</span>;
}

// ---- Data loading with a small in-memory cache ----
// Pages you've already seen show instantly (e.g. when you press Back) and
// refresh in the background. Any change (POST/PATCH/PUT/DELETE) clears the cache.
const cache = new Map();
export const clearCache = () => cache.clear();

export function useApi(path) {
  const [state, setState] = useState(() => ({ data: path ? cache.get(path) : undefined, error: null }));
  const [slow, setSlow] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!path) return;
    let alive = true;
    setState({ data: cache.get(path), error: null });
    setSlow(false);
    const timer = setTimeout(() => alive && setSlow(true), 3500);
    api(path)
      .then((data) => {
        cache.set(path, data);
        if (alive) setState({ data, error: null });
      })
      .catch((error) => alive && setState((s) => ({ data: s.data, error })))
      .finally(() => {
        clearTimeout(timer);
        if (alive) setSlow(false);
      });
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [path, tick]);

  return {
    data: state.data,
    error: state.error,
    loading: state.data === undefined && !state.error,
    slow,
    reload: () => setTick((t) => t + 1),
    setData: (data) => {
      cache.set(path, data);
      setState({ data, error: null });
    },
  };
}

/** Shown when the free server is waking up from sleep. */
export function SlowNotice() {
  return (
    <div role="status" className="mb-4 flex items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
      <span className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-amber-400 border-t-transparent" />
      Waking up the server… The free server sleeps when nobody is using it, so the first load can take up to a minute.
    </div>
  );
}

export function ErrorNotice({ error, onRetry }) {
  return (
    <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
      {error.status === 404 ? error.message : "Couldn't load this. Check your connection and try again."}
      {onRetry && error.status !== 404 && (
        <button onClick={onRetry} className="ml-3 font-medium underline">Try again</button>
      )}
    </div>
  );
}

export function useTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · KothaFinder` : "KothaFinder · Rooms and flats in Kathmandu Valley";
  }, [title]);
}
