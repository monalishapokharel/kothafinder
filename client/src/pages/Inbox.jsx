import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { api } from "../api.jsx";
import { useAuth } from "../auth.jsx";

const when = (d) =>
  new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export default function Inbox() {
  const { refreshUnread } = useAuth();
  const [params, setParams] = useSearchParams();
  const [threads, setThreads] = useState(null);
  const [thread, setThread] = useState(null);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const bottom = useRef(null);

  const listingId = params.get("listing");
  const withId = params.get("with");
  const open = listingId && withId;

  const loadThreads = () => api("messages/threads").then((d) => setThreads(d.threads)).catch((e) => setError(e.message));

  const loadThread = () =>
    api(`messages/thread?listingId=${listingId}&with=${withId}`)
      .then((d) => {
        setThread(d);
        refreshUnread();
      })
      .catch((e) => setError(e.message));

  useEffect(() => {
    loadThreads();
  }, []);

  // Check for new messages every 15 seconds while a conversation is open.
  useEffect(() => {
    if (!open) {
      setThread(null);
      return;
    }
    loadThread().then(loadThreads);
    const t = setInterval(loadThread, 15000);
    return () => clearInterval(t);
  }, [listingId, withId]);

  // Braces matter: newer Chrome returns a Promise from scrollIntoView, and React
  // would treat a returned value as a cleanup function and crash.
  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "end" });
  }, [thread?.messages.length]);

  async function send(e) {
    e.preventDefault();
    if (!draft.trim()) return;
    setError("");
    try {
      await api("messages", { method: "POST", body: { listingId: Number(listingId), receiverId: Number(withId), body: draft } });
      setDraft("");
      await loadThread();
      loadThreads();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-2xl font-semibold">Messages</h1>
      <div className="mt-6 grid grid-cols-1 overflow-hidden rounded-xl border border-stone-200 bg-white md:grid-cols-[18rem_minmax(0,1fr)]">
        <ul className={`divide-y divide-stone-100 border-stone-200 md:border-r ${open ? "hidden md:block" : ""}`}>
          {threads?.length === 0 && (
            <li className="p-6 text-sm text-stone-600">
              No messages yet. Open a listing and use “Message the owner”.
            </li>
          )}
          {!threads && <li className="p-6 text-sm text-stone-500">Loading…</li>}
          {threads?.map((t) => {
            const active = String(t.listing.id) === listingId && String(t.with.id) === withId;
            return (
              <li key={`${t.listing.id}:${t.with.id}`}>
                <button onClick={() => setParams({ listing: t.listing.id, with: t.with.id })}
                  className={`block w-full px-4 py-3 text-left hover:bg-stone-50 ${active ? "bg-emerald-50" : ""}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium">{t.with.name}</span>
                    {t.unread > 0 && (
                      <span className="rounded-full bg-emerald-700 px-2 text-xs text-white">{t.unread}</span>
                    )}
                  </div>
                  <p className="truncate text-xs text-stone-500">{t.listing.title}</p>
                  <p className="truncate text-sm text-stone-600">{t.last.mine ? "You: " : ""}{t.last.body}</p>
                </button>
              </li>
            );
          })}
        </ul>

        <div className={`flex min-h-[28rem] min-w-0 flex-col ${open ? "" : "hidden md:flex"}`}>
          {!open && <p className="m-auto text-sm text-stone-500">Choose a conversation</p>}
          {open && thread && (
            <>
              <div className="flex items-center gap-3 border-b border-stone-200 px-4 py-3">
                <button onClick={() => setParams({})} className="text-sm text-emerald-700 md:hidden">← Back</button>
                <div>
                  <p className="font-medium">{thread.with.name}</p>
                  <Link to={`/listings/${thread.listing.id}`} className="text-xs text-emerald-700 hover:underline">
                    {thread.listing.title}
                  </Link>
                </div>
              </div>
              <div className="flex-1 space-y-2 overflow-y-auto p-4" style={{ maxHeight: "24rem" }}>
                {thread.messages.map((m) => (
                  <div key={m.id} className={`flex ${m.mine ? "justify-end" : "justify-start"}`}>
                    <div className={`max-w-[75%] rounded-lg px-3 py-2 text-sm ${m.mine ? "bg-emerald-700 text-white" : "bg-stone-100"}`}>
                      <p className="whitespace-pre-line">{m.body}</p>
                      <p className={`mt-1 text-[11px] ${m.mine ? "text-emerald-100" : "text-stone-500"}`}>{when(m.createdAt)}</p>
                    </div>
                  </div>
                ))}
                <div ref={bottom} />
              </div>
              <form onSubmit={send} className="flex gap-2 border-t border-stone-200 p-3">
                <input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={2000} placeholder="Write a reply…"
                  className="min-w-0 flex-1 rounded-md border border-stone-300 px-3 py-2 focus:border-emerald-600 focus:outline-none" />
                <button className="rounded-md bg-emerald-700 px-4 font-medium text-white hover:bg-emerald-800">Send</button>
              </form>
            </>
          )}
          {error && <p className="px-4 pb-3 text-sm text-red-600">{error}</p>}
        </div>
      </div>
    </section>
  );
}
