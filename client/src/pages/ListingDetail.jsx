import { lazy, Suspense, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { api, ErrorNotice, img, npr, SlowNotice, StatusBadge, TYPE_LABEL, useApi, useTitle } from "../api.jsx";
import { DetailSkeleton } from "../components/Feedback.jsx";
import { useAuth } from "../auth.jsx";

const SpotMap = lazy(() => import("../components/Maps.jsx").then((m) => ({ default: m.SpotMap })));

export default function ListingDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  // Keyed by user too, so logging in shows the phone number and Save state.
  const { data, error, slow, reload, setData } = useApi(`listings/${id}${user ? `?u=${user.id}` : ""}`);
  useTitle(data?.listing.title);
  const [active, setActive] = useState(0);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [msgState, setMsgState] = useState("");

  if (error && !data) {
    return (
      <div className="mx-auto max-w-6xl space-y-4 px-4 py-10">
        <ErrorNotice error={error} onRetry={reload} />
        <Link to="/search" className="text-emerald-700 underline">Back to search</Link>
      </div>
    );
  }
  if (!data) {
    return (
      <>
        {slow && <div className="mx-auto max-w-6xl px-4 pt-6"><SlowNotice /></div>}
        <DetailSkeleton />
      </>
    );
  }

  const { listing: l, canEdit, favourited } = data;
  const isOwner = user && user.id === l.ownerId;

  async function toggleFavourite() {
    if (!user) return navigate("/login");
    await api(`favourites/${l.id}`, { method: favourited ? "DELETE" : "PUT" });
    setData({ ...data, favourited: !favourited });
  }

  async function sendMessage(e) {
    e.preventDefault();
    setMsgState("sending");
    try {
      await api("messages", { method: "POST", body: { listingId: l.id, body: msg } });
      setMsg("");
      setMsgState("sent");
    } catch (err) {
      setMsgState(err.message);
    }
  }

  async function setRented(rented) {
    setBusy(true);
    try {
      const { listing } = await api(`listings/${l.id}`, { method: "PATCH", body: { rented } });
      setData({ ...data, listing: { ...l, status: listing.status } });
    } catch (err) {
      alert(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!confirm("Delete this listing? This cannot be undone.")) return;
    await api(`listings/${l.id}`, { method: "DELETE" });
    navigate("/my-listings");
  }

  return (
    <article className="mx-auto max-w-6xl px-4 py-8">
      {canEdit && (
        <div className="mb-6 flex flex-wrap items-center gap-3 rounded-lg border border-stone-200 bg-white p-3 text-sm">
          <StatusBadge status={l.status} />
          {l.status === "pending" && <span className="text-stone-600">Only you can see this until an admin approves it.</span>}
          {l.status === "rejected" && (
            <span className="text-stone-600">
              {l.reviewNote && <><b>Reason:</b> {l.reviewNote}. </>}Edit the listing to send it for review again.
            </span>
          )}
          <span className="ml-auto flex gap-3">
            {l.status === "approved" && (
              <button disabled={busy} onClick={() => setRented(true)} className="text-emerald-700 hover:underline">Mark as rented</button>
            )}
            {l.status === "rented" && (
              <button disabled={busy} onClick={() => setRented(false)} className="text-emerald-700 hover:underline">Mark as available</button>
            )}
            <Link to={`/listings/${l.id}/edit`} className="text-emerald-700 hover:underline">Edit</Link>
            <button onClick={remove} className="text-red-600 hover:underline">Delete</button>
          </span>
        </div>
      )}

      {l.owner.isDemo && (
        <p className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
          Sample listing with made-up details, for the demo.
        </p>
      )}

      <div className="grid gap-8 lg:grid-cols-[3fr_2fr]">
        <div>
          <div className="aspect-[4/3] overflow-hidden rounded-lg bg-stone-200">
            {l.photos.length ? (
              <img src={img(l.photos[active], 1200)} alt={l.title} className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full items-center justify-center text-stone-500">No photos yet</div>
            )}
          </div>
          {l.photos.length > 1 && (
            <div className="mt-2 flex gap-2 overflow-x-auto">
              {l.photos.map((url, i) => (
                <button key={url} onClick={() => setActive(i)}
                  className={`h-16 w-20 shrink-0 overflow-hidden rounded ${i === active ? "ring-2 ring-emerald-600" : "opacity-70 hover:opacity-100"}`}>
                  <img src={img(url, 200)} alt={`Photo ${i + 1}`} className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm text-stone-500">{TYPE_LABEL[l.type]} · {l.area}</p>
            {!isOwner && ["approved", "rented"].includes(l.status) && (
              <button onClick={toggleFavourite} aria-pressed={favourited}
                className={`rounded-full border px-3 py-1 text-sm ${favourited ? "border-emerald-700 bg-emerald-50 text-emerald-800" : "border-stone-300 bg-white"}`}>
                {favourited ? "♥ Saved" : "♡ Save"}
              </button>
            )}
          </div>
          <h1 className="mt-1 text-2xl font-semibold">{l.title}</h1>
          <p className="mt-3 text-2xl font-bold text-emerald-700">
            {npr(l.rentNpr)} <span className="text-base font-normal text-stone-500">/ month</span>
          </p>
          {l.status === "rented" && !canEdit && (
            <p className="mt-2 inline-block rounded bg-stone-200 px-2 py-0.5 text-sm">Already rented</p>
          )}
          <p className="mt-3 text-stone-700">{l.address}</p>

          {l.facilities.length > 0 && (
            <ul className="mt-5 flex flex-wrap gap-2">
              {l.facilities.map((f) => (
                <li key={f.id} className="rounded-full bg-emerald-50 px-3 py-1 text-sm text-emerald-800">{f.name}</li>
              ))}
            </ul>
          )}

          <div className="mt-6 rounded-lg border border-stone-200 bg-white p-4">
            <p className="text-sm text-stone-500">Listed by</p>
            <p className="font-medium">{l.owner.name}</p>
            {l.contactPhone ? (
              <a href={`tel:${l.contactPhone}`} className="mt-2 inline-block font-medium text-emerald-700 hover:underline">
                Call {l.contactPhone}
              </a>
            ) : !user ? (
              <p className="mt-2 text-sm">
                <Link to="/login" className="text-emerald-700 underline">Log in</Link> to see the contact number.
              </p>
            ) : null}

            {user && !isOwner && l.status === "approved" && (
              msgState === "sent" ? (
                <p className="mt-4 rounded bg-emerald-50 p-3 text-sm text-emerald-800">
                  Message sent. Replies appear in <Link to={`/inbox?listing=${l.id}&with=${l.ownerId}`} className="underline">Messages</Link>.
                </p>
              ) : (
                <form onSubmit={sendMessage} className="mt-4 space-y-2">
                  <label htmlFor="msg" className="text-sm font-medium">Message the owner</label>
                  <textarea id="msg" value={msg} onChange={(e) => setMsg(e.target.value)} required maxLength={2000} rows={3}
                    placeholder="Namaste! Is this room still available? When can I visit?"
                    className="w-full rounded-md border border-stone-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none" />
                  {msgState && msgState !== "sending" && <p className="text-sm text-red-600">{msgState}</p>}
                  <button disabled={msgState === "sending"}
                    className="w-full rounded-md bg-emerald-700 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-60">
                    {msgState === "sending" ? "Sending…" : "Send message"}
                  </button>
                </form>
              )
            )}
            {!user && l.status === "approved" && (
              <p className="mt-3 text-sm">
                <Link to="/login" className="text-emerald-700 underline">Log in</Link> to message the owner.
              </p>
            )}
          </div>
        </div>
      </div>

      <section className="mt-8 max-w-3xl">
        <h2 className="text-lg font-semibold">About this {TYPE_LABEL[l.type].toLowerCase()}</h2>
        <p className="mt-2 whitespace-pre-line text-stone-700">{l.description}</p>
      </section>

      {l.lat != null && (
        <section className="mt-8">
          <h2 className="mb-2 text-lg font-semibold">Location</h2>
          <Suspense fallback={<div className="h-64 animate-pulse rounded-lg bg-stone-200" />}>
            <SpotMap lat={l.lat} lng={l.lng} />
          </Suspense>
        </section>
      )}
    </article>
  );
}
