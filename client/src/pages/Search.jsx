import { lazy, Suspense, useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { api } from "../api.jsx";
import { inputCls } from "../components/AuthForm.jsx";
import ListingCard from "../components/ListingCard.jsx";

const ResultsMap = lazy(() => import("../components/Maps.jsx").then((m) => ({ default: m.ResultsMap })));

const FILTER_KEYS = ["area", "type", "minRent", "maxRent", "facilities", "sort"];

export default function Search() {
  const [params, setParams] = useSearchParams();
  const [facilities, setFacilities] = useState([]);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [view, setView] = useState("list");
  const [showFilters, setShowFilters] = useState(false);

  const selected = (params.get("facilities") || "").split(",").filter(Boolean).map(Number);
  const page = Number(params.get("page") || 1);

  useEffect(() => {
    api("facilities").then((d) => setFacilities(d.facilities)).catch(() => {});
  }, []);

  // The URL is the source of truth, so searches can be shared and bookmarked.
  useEffect(() => {
    setError("");
    api(`listings?${params}`).then(setResult).catch((err) => setError(err.message));
  }, [params]);

  function update(changes) {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) {
      if (v === "" || v == null || (Array.isArray(v) && !v.length)) next.delete(k);
      else next.set(k, Array.isArray(v) ? v.join(",") : v);
    }
    if (!("page" in changes)) next.delete("page");
    setParams(next);
  }

  // Text and number inputs apply on submit, so we don't search on every keystroke.
  function applyForm(e) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget));
    update({ area: f.area.trim(), minRent: f.minRent, maxRent: f.maxRent });
    setShowFilters(false);
  }

  const toggleFacility = (id) =>
    update({ facilities: selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id] });

  const hasFilters = FILTER_KEYS.some((k) => k !== "sort" && params.get(k));

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Find a room</h1>
          {result && (
            <p className="text-sm text-stone-600">
              {result.total} {result.total === 1 ? "place" : "places"} found
            </p>
          )}
        </div>
        <div className="flex items-center gap-2 text-sm">
          <button onClick={() => setShowFilters(!showFilters)}
            className="rounded-md border border-stone-300 bg-white px-3 py-1.5 lg:hidden">
            Filters
          </button>
          <select aria-label="Sort" value={params.get("sort") || "newest"} onChange={(e) => update({ sort: e.target.value })}
            className="rounded-md border border-stone-300 bg-white px-2 py-1.5">
            <option value="newest">Newest first</option>
            <option value="price_asc">Rent: low to high</option>
            <option value="price_desc">Rent: high to low</option>
          </select>
          <div className="flex overflow-hidden rounded-md border border-stone-300 bg-white">
            {["list", "map"].map((v) => (
              <button key={v} onClick={() => setView(v)} aria-pressed={view === v}
                className={`px-3 py-1.5 capitalize ${view === v ? "bg-emerald-700 text-white" : ""}`}>
                {v}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[16rem_1fr]">
        <aside className={`${showFilters ? "block" : "hidden"} lg:block`}>
          <form key={params.toString()} onSubmit={applyForm}
            className="space-y-4 rounded-lg border border-stone-200 bg-white p-4 text-sm">
            <label className="block">
              <span className="mb-1 block font-medium">Area</span>
              <input name="area" defaultValue={params.get("area") || ""} placeholder="e.g. Jhamsikhel" className={inputCls} />
            </label>
            <div>
              <span className="mb-1 block font-medium">Rent per month (NPR)</span>
              <div className="flex gap-2">
                <input name="minRent" type="number" min={0} step={1000} placeholder="Min" defaultValue={params.get("minRent") || ""} className={inputCls} />
                <input name="maxRent" type="number" min={0} step={1000} placeholder="Max" defaultValue={params.get("maxRent") || ""} className={inputCls} />
              </div>
            </div>
            <button className="w-full rounded-md bg-emerald-700 py-2 font-medium text-white hover:bg-emerald-800">
              Apply
            </button>

            <fieldset>
              <legend className="mb-1 font-medium">Type</legend>
              <div className="flex flex-wrap gap-2">
                {[["", "Any"], ["room", "Room"], ["flat", "Flat"], ["house", "House"]].map(([v, label]) => {
                  const on = (params.get("type") || "") === v;
                  return (
                    <button key={label} type="button" onClick={() => update({ type: v })} aria-pressed={on}
                      className={`rounded-full border px-3 py-1 ${on ? "border-emerald-700 bg-emerald-700 text-white" : "border-stone-300"}`}>
                      {label}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {facilities.length > 0 && (
              <fieldset>
                <legend className="mb-1 font-medium">Must have</legend>
                {facilities.map((f) => (
                  <label key={f.id} className="flex items-center gap-2 py-0.5">
                    <input type="checkbox" checked={selected.includes(f.id)} onChange={() => toggleFacility(f.id)}
                      className="accent-emerald-700" />
                    {f.name}
                  </label>
                ))}
              </fieldset>
            )}

            {hasFilters && (
              <button type="button" onClick={() => setParams({})} className="text-stone-500 hover:underline">
                Clear all filters
              </button>
            )}
          </form>
        </aside>

        <section>
          {error && <p className="text-red-600">{error}</p>}
          {!result && !error && <p className="text-stone-500">Loading…</p>}

          {result && view === "map" && (
            <Suspense fallback={<div className="h-[32rem] animate-pulse rounded-lg bg-stone-200" />}>
              <ResultsMap listings={result.listings} className="h-[32rem]" />
            </Suspense>
          )}

          {result && view === "list" && result.listings.length === 0 && (
            <div className="rounded-lg border-2 border-dashed border-stone-300 p-10 text-center">
              <p className="font-medium">No places match these filters.</p>
              <p className="mt-1 text-sm text-stone-600">Try a wider rent range or fewer facilities.</p>
            </div>
          )}

          {result && view === "list" && (
            <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {result.listings.map((l) => <ListingCard key={l.id} listing={l} />)}
            </ul>
          )}

          {result && result.pages > 1 && (
            <nav className="mt-6 flex items-center justify-center gap-4 text-sm">
              <button disabled={page <= 1} onClick={() => update({ page: page - 1 })}
                className="rounded-md border border-stone-300 bg-white px-3 py-1.5 disabled:opacity-40">
                Previous
              </button>
              <span>Page {page} of {result.pages}</span>
              <button disabled={page >= result.pages} onClick={() => update({ page: page + 1 })}
                className="rounded-md border border-stone-300 bg-white px-3 py-1.5 disabled:opacity-40">
                Next
              </button>
            </nav>
          )}
        </section>
      </div>
    </div>
  );
}
