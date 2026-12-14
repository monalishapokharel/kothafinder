// Small fetch wrapper for our own API. Throws Error(message) on failure.
export async function api(path, { method = "GET", body } = {}) {
  const res = await fetch(`/api/${path}`, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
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
