import { Link } from "react-router";
import { ErrorNotice, SlowNotice, StatusBadge, useApi, useTitle } from "../api.jsx";
import ListingCard from "../components/ListingCard.jsx";
import { CardSkeletons } from "../components/Feedback.jsx";

export default function MyListings() {
  useTitle("My listings");
  const { data, error, loading, slow, reload } = useApi("listings/mine");
  const listings = data?.listings;

  return (
    <section className="mx-auto max-w-6xl px-4 py-10">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">My listings</h1>
          {listings && <p className="text-sm text-stone-600">{listings.length} {listings.length === 1 ? "listing" : "listings"}</p>}
        </div>
        <Link to="/listings/new" className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800">
          + List a room
        </Link>
      </div>

      <div className="mt-6">
        {slow && <SlowNotice />}
        {error && <ErrorNotice error={error} onRetry={reload} />}
        {loading && <CardSkeletons count={3} />}
        {listings?.length === 0 && (
          <div className="rounded-xl border-2 border-dashed border-stone-300 p-10 text-center">
            <p className="font-medium">You haven't listed anything yet.</p>
            <p className="mt-1 text-sm text-stone-600">Add photos, rent, facilities and a map pin. It takes about two minutes.</p>
          </div>
        )}
        {listings?.length > 0 && (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {listings.map((l) => <ListingCard key={l.id} listing={l} badge={<StatusBadge status={l.status} />} />)}
          </ul>
        )}
      </div>
    </section>
  );
}
