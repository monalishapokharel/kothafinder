import { Component, useEffect } from "react";
import { useLocation, useNavigationType } from "react-router";

/** Grey placeholder cards while listings load. */
export function CardSkeletons({ count = 6 }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <li key={i} className="overflow-hidden rounded-xl border border-stone-200 bg-white">
          <div className="aspect-[4/3] animate-pulse bg-stone-200" />
          <div className="space-y-2 p-4">
            <div className="h-3 w-1/3 animate-pulse rounded bg-stone-200" />
            <div className="h-4 w-4/5 animate-pulse rounded bg-stone-200" />
            <div className="h-4 w-1/3 animate-pulse rounded bg-stone-200" />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function DetailSkeleton() {
  return (
    <div className="mx-auto grid max-w-6xl gap-8 px-4 py-8 lg:grid-cols-[3fr_2fr]" aria-hidden>
      <div className="aspect-[4/3] animate-pulse rounded-xl bg-stone-200" />
      <div className="space-y-3">
        <div className="h-3 w-1/4 animate-pulse rounded bg-stone-200" />
        <div className="h-7 w-4/5 animate-pulse rounded bg-stone-200" />
        <div className="h-7 w-2/5 animate-pulse rounded bg-stone-200" />
        <div className="h-32 animate-pulse rounded-xl bg-stone-200" />
      </div>
    </div>
  );
}

/** Scroll to the top on new pages, but keep the position when going Back. */
export function ScrollToTop() {
  const { pathname } = useLocation();
  const type = useNavigationType();
  useEffect(() => {
    if (type !== "POP") window.scrollTo(0, 0);
  }, [pathname, type]);
  return null;
}

/**
 * Shows a message instead of a blank page if something crashes. After a new
 * deploy, an open tab can ask for code files that no longer exist; then a
 * single reload fetches the new version.
 */
export class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error) {
    const staleCode = /dynamically imported module|Importing a module script failed|Loading chunk/i.test(error?.message);
    if (staleCode && !sessionStorage.getItem("kf-reloaded")) {
      sessionStorage.setItem("kf-reloaded", "1");
      window.location.reload();
    }
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <h1 className="text-xl font-semibold">Something went wrong</h1>
        <p className="mt-2 text-stone-600">Please reload the page. If it keeps happening, try again in a minute.</p>
        <button onClick={() => window.location.reload()}
          className="mt-6 rounded-lg bg-emerald-700 px-4 py-2 font-medium text-white hover:bg-emerald-800">
          Reload
        </button>
      </div>
    );
  }
}

export function Logo({ className = "h-7 w-7" }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <rect width="32" height="32" rx="8" fill="#047857" />
      <path d="M8 15.5 16 9l8 6.5V24a1 1 0 0 1-1 1h-4.5v-5.5h-5V25H9a1 1 0 0 1-1-1z" fill="#fff" />
    </svg>
  );
}
