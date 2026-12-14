import { useEffect, useState } from "react";
import { Link } from "react-router";
import { api } from "../api.jsx";
import ListingCard from "../components/ListingCard.jsx";

export default function Favourites() {
  const [listings, setListings] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api("favourites").then((d) => setListings(d.listings)).catch((err) => setError(err.message));
  }, []);

  return (
    <section className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="text-2xl font-semibold">Saved places</h1>
      {error && <p className="mt-6 text-red-600">{error}</p>}
      {!listings && !error && <p className="mt-6 text-stone-500">Loading…</p>}
      {listings?.length === 0 && (
        <div className="mt-8 rounded-lg border-2 border-dashed border-stone-300 p-10 text-center">
          <p className="font-medium">Nothing saved yet.</p>
          <p className="mt-1 text-sm text-stone-600">
            Tap <span aria-hidden>♡</span> Save on a listing to keep it here.{" "}
            <Link to="/search" className="text-emerald-700 underline">Find a room</Link>
          </p>
        </div>
      )}
      <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {listings?.map((l) => (
          <ListingCard key={l.id} listing={l}
            badge={l.status === "rented" ? <span className="rounded-full bg-stone-200 px-2 py-0.5 text-xs">Rented</span> : null} />
        ))}
      </ul>
    </section>
  );
}
