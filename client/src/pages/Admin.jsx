import { useEffect, useState } from "react";
import { Link } from "react-router";
import { api, img, npr, StatusBadge, TYPE_LABEL } from "../api.jsx";

const TABS = ["pending", "approved", "rejected", "rented"];

export default function Admin() {
  const [stats, setStats] = useState(null);
  const [tab, setTab] = useState("pending");
  const [listings, setListings] = useState(null);
  const [error, setError] = useState("");

  const loadStats = () => api("admin/stats").then(setStats).catch(() => {});
  useEffect(() => {
    loadStats();
  }, []);

  useEffect(() => {
    setListings(null);
    api(`admin/listings?status=${tab}`).then((d) => setListings(d.listings)).catch((e) => setError(e.message));
  }, [tab]);

  async function review(l, status) {
    let note;
    if (status === "rejected") {
      note = prompt("Why is this listing rejected? The owner will see this.");
      if (!note?.trim()) return;
    }
    try {
      await api(`admin/listings/${l.id}`, { method: "PATCH", body: { status, note } });
      setListings((ls) => ls.filter((x) => x.id !== l.id));
      loadStats();
    } catch (err) {
      alert(err.message);
    }
  }

  const count = (group, key) => stats?.[group]?.[key] ?? 0;
  const [demoBusy, setDemoBusy] = useState(false);

  async function demoData(method) {
    const ask = method === "POST"
      ? "Load the 20 sample listings and demo accounts? Any existing demo data is reset."
      : "Remove all sample listings and demo accounts?";
    if (!confirm(ask)) return;
    setDemoBusy(true);
    try {
      await api("admin/demo", { method });
      await loadStats();
      setTab("pending");
      setListings(null);
      api("admin/listings?status=pending").then((d) => setListings(d.listings));
    } catch (err) {
      alert(err.message);
    } finally {
      setDemoBusy(false);
    }
  }

  return (
    <section className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-2xl font-semibold">Admin</h1>

      <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["Waiting for review", count("listings", "pending")],
          ["Live listings", count("listings", "approved")],
          ["Users", Object.values(stats?.users ?? {}).reduce((a, b) => a + b, 0)],
          ["Messages sent", stats?.messages ?? 0],
        ].map(([label, value]) => (
          <div key={label} className="rounded-lg border border-stone-200 bg-white p-4">
            <dt className="text-sm text-stone-500">{label}</dt>
            <dd className="mt-1 text-2xl font-semibold">{stats ? value : "–"}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-4 flex flex-wrap items-center gap-3 rounded-lg border border-stone-200 bg-white p-3 text-sm">
        <span className="text-stone-600">
          Demo data: {stats ? (stats.demoLoaded ? "loaded (20 sample listings, demo renter and owner)" : "not loaded") : "–"}
        </span>
        <span className="ml-auto flex gap-2">
          <button disabled={demoBusy} onClick={() => demoData("POST")}
            className="rounded-md border border-emerald-700 px-3 py-1.5 text-emerald-700 hover:bg-emerald-50 disabled:opacity-50">
            {stats?.demoLoaded ? "Reset demo data" : "Load demo data"}
          </button>
          {stats?.demoLoaded && (
            <button disabled={demoBusy} onClick={() => demoData("DELETE")}
              className="rounded-md border border-stone-300 px-3 py-1.5 text-stone-600 hover:bg-stone-50 disabled:opacity-50">
              Remove
            </button>
          )}
        </span>
      </div>

      <div className="mt-8 flex gap-1 border-b border-stone-200 text-sm">
        {TABS.map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`-mb-px border-b-2 px-3 py-2 capitalize ${tab === t ? "border-emerald-700 font-medium text-emerald-800" : "border-transparent text-stone-600"}`}>
            {t} {stats && <span className="text-stone-400">({count("listings", t)})</span>}
          </button>
        ))}
      </div>

      {error && <p className="mt-4 text-red-600">{error}</p>}
      {!listings && !error && <p className="mt-4 text-stone-500">Loading…</p>}
      {listings?.length === 0 && <p className="mt-6 text-stone-600">Nothing here.</p>}

      <ul className="mt-4 space-y-3">
        {listings?.map((l) => (
          <li key={l.id} className="flex flex-wrap items-center gap-4 rounded-lg border border-stone-200 bg-white p-3">
            <div className="h-20 w-28 shrink-0 overflow-hidden rounded bg-stone-200">
              {l.photos[0] && <img src={img(l.photos[0], 300)} alt="" className="h-full w-full object-cover" />}
            </div>
            <div className="min-w-0 flex-1">
              <Link to={`/listings/${l.id}`} className="font-medium hover:underline">{l.title}</Link>
              <p className="text-sm text-stone-600">
                {TYPE_LABEL[l.type]} · {l.area} · {npr(l.rentNpr)} · {l.photos.length ? "has photos" : "no photos"}
              </p>
              <p className="text-xs text-stone-500">
                by {l.owner.name} ({l.owner.email}) · {new Date(l.createdAt).toLocaleDateString("en-GB")}
              </p>
              {l.reviewNote && <p className="mt-1 text-xs text-red-700">Note: {l.reviewNote}</p>}
            </div>
            <div className="flex items-center gap-2 text-sm">
              <StatusBadge status={l.status} />
              {l.status !== "approved" && l.status !== "rented" && (
                <button onClick={() => review(l, "approved")} className="rounded-md bg-emerald-700 px-3 py-1.5 font-medium text-white hover:bg-emerald-800">
                  Approve
                </button>
              )}
              {l.status !== "rejected" && (
                <button onClick={() => review(l, "rejected")} className="rounded-md border border-red-300 px-3 py-1.5 text-red-700 hover:bg-red-50">
                  Reject
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
