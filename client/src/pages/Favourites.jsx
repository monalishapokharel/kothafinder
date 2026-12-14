import { Link } from "react-router";
import { ErrorNotice, SlowNotice, useApi, useTitle } from "../api.jsx";
import ListingCard from "../components/ListingCard.jsx";
import { CardSkeletons } from "../components/Feedback.jsx";

export default function Favourites() {
  useTitle("Saved places");
  const { data, error, loading, slow, reload } = useApi("favourites");
  const listings = data?.listings;

  return (
    <section className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-2xl font-semibold">Saved places</h1>
      <div className="mt-6">
        {slow && <SlowNotice />}
        {error && <ErrorNotice error={error} onRetry={reload} />}
        {loading && <CardSkeletons count={3} />}
        {listings?.length === 0 && (
          <div className="rounded-xl border-2 border-dashed border-stone-300 p-10 text-center">
            <p className="font-medium">Nothing saved yet.</p>
            <p className="mt-1 text-sm text-stone-600">
              Tap <span aria-hidden>♡</span> Save on a listing to keep it here.{" "}
              <Link to="/search" className="text-emerald-700 underline">Find a room</Link>
            </p>
          </div>
        )}
        {listings?.length > 0 && (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {listings.map((l) => (
              <ListingCard key={l.id} listing={l}
                badge={l.status === "rented" ? <span className="rounded-full bg-stone-200 px-2 py-0.5 text-xs">Rented</span> : null} />
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
