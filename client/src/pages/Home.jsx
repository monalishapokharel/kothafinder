import { useEffect, useState } from "react";

export default function Home() {
  const [api, setApi] = useState("checking");
  const [db, setDb] = useState("checking");

  useEffect(() => {
    fetch("/api/health")
      .then((r) => (r.ok ? setApi("ok") : setApi("down")))
      .catch(() => setApi("down"));
    fetch("/api/health/db")
      .then((r) => (r.ok ? setDb("ok") : setDb("down")))
      .catch(() => setDb("down"));
  }, []);

  return (
    <section className="mx-auto max-w-5xl px-4 py-16">
      <h1 className="text-3xl font-bold sm:text-4xl">
        Find a room or flat in Kathmandu Valley
      </h1>
      <p className="mt-3 max-w-xl text-stone-600">
        Search rooms by rent, area and facilities, and contact owners directly.
        Listings are coming soon.
      </p>

      <div className="mt-10 inline-flex gap-4 rounded-lg border border-stone-200 bg-white px-4 py-3 text-sm">
        <Status label="API" value={api} />
        <Status label="Database" value={db} />
      </div>
    </section>
  );
}

function Status({ label, value }) {
  const color =
    value === "ok" ? "bg-emerald-500" : value === "down" ? "bg-red-500" : "bg-amber-400";
  return (
    <span className="inline-flex items-center gap-2">
      <span className={`h-2 w-2 rounded-full ${color}`} />
      {label}: {value}
    </span>
  );
}
