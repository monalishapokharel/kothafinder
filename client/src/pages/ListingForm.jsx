import { lazy, Suspense, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { api } from "../api.jsx";
import { inputCls } from "../components/AuthForm.jsx";
import PhotoUploader from "../components/PhotoUploader.jsx";

const LocationPicker = lazy(() => import("../components/Maps.jsx").then((m) => ({ default: m.LocationPicker })));

const AREAS = [
  "Baneshwor", "Baluwatar", "Bhaktapur", "Boudha", "Chabahil", "Dhapasi", "Jawalakhel", "Jhamsikhel",
  "Kalanki", "Kirtipur", "Koteshwor", "Kupondole", "Lazimpat", "Maharajgunj", "Patan", "Pulchowk",
  "Sanepa", "Satdobato", "Sinamangal", "Thamel",
];

const EMPTY = {
  title: "", description: "", type: "room", rentNpr: "", area: "", address: "", contactPhone: "",
};

export default function ListingForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [form, setForm] = useState(EMPTY);
  const [photos, setPhotos] = useState([]);
  const [facilityIds, setFacilityIds] = useState([]);
  const [spot, setSpot] = useState({ lat: null, lng: null });
  const [facilities, setFacilities] = useState([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(!!id);

  useEffect(() => {
    api("facilities").then((d) => setFacilities(d.facilities)).catch(() => {});
  }, []);

  useEffect(() => {
    if (!id) return;
    api(`listings/${id}`)
      .then(({ listing: l }) => {
        setForm({
          title: l.title, description: l.description, type: l.type, rentNpr: String(l.rentNpr),
          area: l.area, address: l.address, contactPhone: l.contactPhone ?? "",
        });
        setPhotos(l.photos);
        setFacilityIds(l.facilities.map((f) => f.id));
        setSpot({ lat: l.lat, lng: l.lng });
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id]);

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const toggleFacility = (fid) =>
    setFacilityIds(facilityIds.includes(fid) ? facilityIds.filter((x) => x !== fid) : [...facilityIds, fid]);

  async function submit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const body = { ...form, rentNpr: Number(form.rentNpr), facilityIds, photos, ...spot };
      const { listing } = id
        ? await api(`listings/${id}`, { method: "PATCH", body })
        : await api("listings", { method: "POST", body });
      navigate(`/listings/${listing.id}`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  if (loading) return <p className="p-8 text-stone-500">Loading…</p>;

  return (
    <form onSubmit={submit} className="mx-auto max-w-2xl space-y-5 px-4 py-10">
      <div>
        <h1 className="text-2xl font-semibold">{id ? "Edit listing" : "List a room"}</h1>
        <p className="mt-1 text-sm text-stone-600">
          {id
            ? "Saving changes sends the listing back for a quick admin review."
            : "An admin checks every new listing before it goes live."}
        </p>
      </div>

      <Labeled label="Title">
        <input className={inputCls} value={form.title} onChange={set("title")} required minLength={5} maxLength={100}
          placeholder="Sunny room with attached bathroom" />
      </Labeled>

      <div className="grid gap-4 sm:grid-cols-2">
        <Labeled label="Type">
          <select className={inputCls} value={form.type} onChange={set("type")}>
            <option value="room">Room</option>
            <option value="flat">Flat</option>
            <option value="house">House</option>
          </select>
        </Labeled>
        <Labeled label="Monthly rent (NPR)">
          <input className={inputCls} type="number" inputMode="numeric" min={1000} step={500} required
            value={form.rentNpr} onChange={set("rentNpr")} placeholder="12000" />
        </Labeled>
        <Labeled label="Area">
          <input className={inputCls} list="areas" value={form.area} onChange={set("area")} required maxLength={60}
            placeholder="Jhamsikhel" />
          <datalist id="areas">{AREAS.map((a) => <option key={a} value={a} />)}</datalist>
        </Labeled>
        <Labeled label="Contact phone (shown to logged-in users)">
          <input className={inputCls} type="tel" value={form.contactPhone} onChange={set("contactPhone")}
            maxLength={20} placeholder="98XXXXXXXX" />
        </Labeled>
      </div>

      <Labeled label="Address">
        <input className={inputCls} value={form.address} onChange={set("address")} required maxLength={200}
          placeholder="Jhamsikhel-3, Lalitpur, near the main chowk" />
      </Labeled>

      <Suspense fallback={<div className="h-72 animate-pulse rounded-lg bg-stone-200" />}>
        <LocationPicker value={spot} onChange={setSpot} />
      </Suspense>

      <Labeled label="Description">
        <textarea className={`${inputCls} min-h-32`} value={form.description} onChange={set("description")}
          required minLength={20} maxLength={3000}
          placeholder="Floor, size, sunlight, rules, who it suits, distance to the main road…" />
      </Labeled>

      {facilities.length > 0 && (
        <fieldset>
          <legend className="mb-1 text-sm font-medium text-stone-700">Facilities</legend>
          <div className="flex flex-wrap gap-2">
            {facilities.map((f) => {
              const on = facilityIds.includes(f.id);
              return (
                <button key={f.id} type="button" onClick={() => toggleFacility(f.id)} aria-pressed={on}
                  className={`rounded-full border px-3 py-1 text-sm ${on
                    ? "border-emerald-700 bg-emerald-700 text-white"
                    : "border-stone-300 bg-white text-stone-700 hover:border-emerald-600"}`}>
                  {f.name}
                </button>
              );
            })}
          </div>
        </fieldset>
      )}

      <PhotoUploader photos={photos} onChange={setPhotos} />

      {error && <p className="text-sm text-red-600">{error}</p>}
      <button disabled={busy}
        className="w-full rounded-md bg-emerald-700 py-2.5 font-medium text-white hover:bg-emerald-800 disabled:opacity-60">
        {busy ? "Saving…" : id ? "Save changes" : "Submit for approval"}
      </button>
    </form>
  );
}

function Labeled({ label, children }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium text-stone-700">{label}</span>
      {children}
    </label>
  );
}
