import { useEffect, useState } from "react";
import { Link } from "react-router";
import { api, img, npr, StatusBadge, TYPE_LABEL } from "../api.jsx";

export default function MyListings() {
  const [listings, setListings] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api("listings/mine").then((d) => setListings(d.listings)).catch((err) => setError(err.message));
  }, []);

  return (
    <section className="mx-auto max-w-5xl px-4 py-10">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">My listings</h1>
        <Link to="/listings/new" className="rounded-md bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800">
          + List a room
        </Link>
      </div>

      {error && <p className="mt-6 text-red-600">{error}</p>}
      {!listings && !error && <p className="mt-6 text-stone-500">Loading…</p>}
      {listings?.length === 0 && (
        <div className="mt-10 rounded-lg border-2 border-dashed border-stone-300 p-10 text-center">
          <p className="font-medium">You haven't listed anything yet.</p>
          <p className="mt-1 text-sm text-stone-600">Add photos, rent and facilities. It takes about two minutes.</p>
        </div>
      )}

      <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {listings?.map((l) => (
          <li key={l.id} className="overflow-hidden rounded-lg border border-stone-200 bg-white">
            <Link to={`/listings/${l.id}`}>
              <div className="aspect-[4/3] bg-stone-200">
                {l.photos[0] && <img src={img(l.photos[0], 600)} alt="" className="h-full w-full object-cover" />}
              </div>
              <div className="p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm text-stone-500">{TYPE_LABEL[l.type]} · {l.area}</span>
                  <StatusBadge status={l.status} />
                </div>
                <p className="mt-1 font-medium">{l.title}</p>
                <p className="mt-1 font-semibold text-emerald-700">{npr(l.rentNpr)} / month</p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
