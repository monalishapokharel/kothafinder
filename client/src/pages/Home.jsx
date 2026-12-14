import { Link, useNavigate } from "react-router";
import { useAuth } from "../auth.jsx";
import { SlowNotice, useApi, useTitle } from "../api.jsx";
import ListingCard from "../components/ListingCard.jsx";
import { CardSkeletons } from "../components/Feedback.jsx";

const AREAS = ["Lalitpur", "Kathmandu", "Bhaktapur", "Kirtipur", "Baneshwor", "Jhamsikhel"];

const STEPS = [
  { title: "Search", text: "Filter rooms and flats by rent, area and facilities like water, parking and wifi." },
  { title: "See it on a map", text: "Check where each room is before you visit, and how far it is from work or college." },
  { title: "Contact the owner", text: "Message owners directly. Every listing is checked by an admin before it goes live." },
];

export default function Home() {
  const { user } = useAuth();
  const navigate = useNavigate();
  useTitle(null);
  const latest = useApi("listings?sort=newest");

  function search(e) {
    e.preventDefault();
    const area = new FormData(e.currentTarget).get("area").trim();
    navigate(area ? `/search?area=${encodeURIComponent(area)}` : "/search");
  }

  return (
    <>
      <section className="bg-gradient-to-b from-emerald-50 to-stone-50">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:py-24">
          <p className="text-sm font-medium uppercase tracking-wide text-emerald-700">
            Rooms and flats in Kathmandu Valley
          </p>
          <h1 className="mt-3 max-w-2xl text-4xl font-bold leading-tight sm:text-5xl">
            Find your next kotha without walking every gali.
          </h1>
          <p className="mt-4 max-w-xl text-lg text-stone-600">
            Search rooms by rent, area and facilities, see them on a map, and talk to owners directly.
          </p>

          <form onSubmit={search} className="mt-8 flex max-w-xl overflow-hidden rounded-lg border border-stone-300 bg-white shadow-sm">
            <input name="area" placeholder="Search by area, e.g. Jhamsikhel" aria-label="Area"
              className="min-w-0 flex-1 px-4 py-3 focus:outline-none" />
            <button className="bg-emerald-700 px-5 font-medium text-white hover:bg-emerald-800">Search</button>
          </form>

          <div className="mt-4 flex flex-wrap gap-2 text-sm">
            {AREAS.map((a) => (
              <Link key={a} to={`/search?area=${encodeURIComponent(a)}`}
                className="rounded-full bg-white px-3 py-1 text-stone-600 shadow-sm hover:text-emerald-700">
                {a}
              </Link>
            ))}
          </div>

          <div className="mt-8 flex flex-wrap gap-3">
            {user && ["owner", "admin"].includes(user.role) ? (
              <Link
                to="/listings/new"
                className="rounded-md bg-emerald-700 px-5 py-2.5 font-medium text-white hover:bg-emerald-800"
              >
                List a room
              </Link>
            ) : user ? (
              <p className="rounded-md bg-white px-4 py-2.5 text-stone-700 shadow-sm">
                Welcome back, {user.name}.
              </p>
            ) : (
              <>
                <Link
                  to="/signup"
                  className="rounded-md bg-emerald-700 px-5 py-2.5 font-medium text-white hover:bg-emerald-800"
                >
                  I'm looking for a room
                </Link>
                <Link
                  to="/signup?role=owner"
                  className="rounded-md border border-emerald-700 bg-white px-5 py-2.5 font-medium text-emerald-700 hover:bg-emerald-50"
                >
                  I want to list a room
                </Link>
              </>
            )}
          </div>

        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pt-14">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl font-semibold">Latest rooms</h2>
            {latest.data && <p className="text-sm text-stone-600">{latest.data.total} places available right now</p>}
          </div>
          <Link to="/search" className="text-sm font-medium text-emerald-700 hover:underline">See all →</Link>
        </div>
        <div className="mt-5">
          {latest.slow && <SlowNotice />}
          {latest.loading && <CardSkeletons count={3} />}
          {latest.data?.listings.length > 0 && (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {latest.data.listings.slice(0, 6).map((l) => <ListingCard key={l.id} listing={l} />)}
            </ul>
          )}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <h2 className="text-2xl font-semibold">How it works</h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          {STEPS.map((s, i) => (
            <div key={s.title} className="rounded-lg border border-stone-200 bg-white p-5">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-100 text-sm font-semibold text-emerald-800">
                {i + 1}
              </span>
              <h3 className="mt-3 font-semibold">{s.title}</h3>
              <p className="mt-1 text-sm text-stone-600">{s.text}</p>
            </div>
          ))}
        </div>
      </section>

    </>
  );
}
