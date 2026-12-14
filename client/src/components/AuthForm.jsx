import { useState } from "react";
import { useNavigate } from "react-router";

export const inputCls =
  "w-full rounded-md border border-stone-300 px-3 py-2 focus:border-emerald-600 focus:outline-none";

export function Field({ label, ...props }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium text-stone-700">{label}</span>
      <input className={inputCls} {...props} />
    </label>
  );
}

export default function AuthForm({ title, submitLabel, onSubmit, children, footer }) {
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handle(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await onSubmit(Object.fromEntries(new FormData(e.currentTarget)));
      navigate("/");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handle} className="mx-auto mt-12 max-w-sm space-y-4 rounded-lg border border-stone-200 bg-white p-6">
      <h1 className="text-xl font-semibold">{title}</h1>
      {children}
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button disabled={busy} className="w-full rounded-md bg-emerald-700 py-2 font-medium text-white hover:bg-emerald-800 disabled:opacity-60">
        {busy ? "Please wait…" : submitLabel}
      </button>
      <p className="text-center text-sm text-stone-600">{footer}</p>
    </form>
  );
}
