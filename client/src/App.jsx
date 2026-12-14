import { useState } from "react";
import { Routes, Route, Link, useLocation } from "react-router";
import Home from "./pages/Home.jsx";
import Login from "./pages/Login.jsx";
import Signup from "./pages/Signup.jsx";
import Search from "./pages/Search.jsx";
import ListingForm from "./pages/ListingForm.jsx";
import ListingDetail from "./pages/ListingDetail.jsx";
import MyListings from "./pages/MyListings.jsx";
import Favourites from "./pages/Favourites.jsx";
import Inbox from "./pages/Inbox.jsx";
import Admin from "./pages/Admin.jsx";
import RequireRole from "./components/RequireRole.jsx";
import { ErrorBoundary, Logo, ScrollToTop } from "./components/Feedback.jsx";
import { useAuth } from "./auth.jsx";

const OWNERS = ["owner", "admin"];

export default function App() {
  const { user, loading, logout, unread } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  return (
    <div className="min-h-screen flex flex-col">
      <ScrollToTop />
      <header className="sticky top-0 z-[1100] border-b border-stone-200 bg-white/90 backdrop-blur">
        <div className="relative mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <Link to="/" className="flex items-center gap-2 text-lg font-semibold text-stone-900">
            <Logo />
            Kotha<span className="-ml-2 text-emerald-700">Finder</span>
          </Link>
          {!loading && (
            <>
              <button onClick={() => setMenuOpen(!menuOpen)} aria-expanded={menuOpen} aria-controls="main-nav"
                className="rounded-md border border-stone-300 px-3 py-1 text-sm sm:hidden">
                {menuOpen ? "Close" : "Menu"}
                {!menuOpen && unread > 0 && <span className="ml-1 rounded-full bg-emerald-700 px-1.5 text-xs text-white">{unread}</span>}
              </button>
              <nav id="main-nav" onClick={() => setMenuOpen(false)}
                className={`${menuOpen ? "flex" : "hidden"} absolute inset-x-0 top-full z-[1000] flex-col gap-1 border-b border-stone-200 bg-white px-4 py-3 text-base shadow-md
                  sm:static sm:flex sm:flex-row sm:flex-wrap sm:items-center sm:justify-end sm:gap-x-4 sm:gap-y-1 sm:border-0 sm:p-0 sm:text-sm sm:shadow-none`}>
                <Link to="/search" className="text-emerald-700 hover:underline">Find a room</Link>
                {user ? (
                  <>
                    <Link to="/favourites" className="text-emerald-700 hover:underline">Saved</Link>
                    <Link to="/inbox" className="text-emerald-700 hover:underline">
                      Messages
                      {unread > 0 && <span className="ml-1 rounded-full bg-emerald-700 px-1.5 text-xs text-white">{unread}</span>}
                    </Link>
                    {user.role === "admin" && (
                      <Link to="/admin" className="text-emerald-700 hover:underline">Admin</Link>
                    )}
                    {OWNERS.includes(user.role) && (
                      <Link to="/my-listings" className="text-emerald-700 hover:underline">My listings</Link>
                    )}
                    <span className="text-stone-700">
                      {user.name} <span className="text-stone-500">({user.role})</span>
                    </span>
                    <button onClick={logout} className="self-start text-emerald-700 hover:underline">Log out</button>
                  </>
                ) : (
                  <>
                    <Link to="/login" className="text-emerald-700 hover:underline">Log in</Link>
                    <Link to="/signup" className="self-start rounded-md bg-emerald-700 px-3 py-1.5 text-white hover:bg-emerald-800">Sign up</Link>
                  </>
                )}
              </nav>
            </>
          )}
        </div>
      </header>
      <main className="flex-1">
        <ErrorBoundary key={location.pathname}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/search" element={<Search />} />
          <Route path="/favourites" element={<RequireRole roles={["renter", "owner", "admin"]}><Favourites /></RequireRole>} />
          <Route path="/inbox" element={<RequireRole roles={["renter", "owner", "admin"]}><Inbox /></RequireRole>} />
          <Route path="/admin" element={<RequireRole roles={["admin"]}><Admin /></RequireRole>} />
          <Route path="/my-listings" element={<RequireRole roles={OWNERS}><MyListings /></RequireRole>} />
          <Route path="/listings/new" element={<RequireRole roles={OWNERS}><ListingForm /></RequireRole>} />
          <Route path="/listings/:id/edit" element={<RequireRole roles={OWNERS}><ListingForm /></RequireRole>} />
          <Route path="/listings/:id" element={<ListingDetail />} />
          <Route path="*" element={
            <div className="mx-auto max-w-md px-4 py-20 text-center">
              <h1 className="text-xl font-semibold">Page not found</h1>
              <Link to="/" className="mt-4 inline-block text-emerald-700 underline">Go to the home page</Link>
            </div>
          } />
        </Routes>
        </ErrorBoundary>
      </main>
      <footer className="mt-16 border-t border-stone-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-sm text-stone-500">
          <span className="flex items-center gap-2">
            <Logo className="h-5 w-5" /> KothaFinder · a portfolio project by{" "}
            <a href="https://monalishapokharel.github.io" className="text-emerald-700 hover:underline">Monalisha Pokharel</a>
          </span>
          <span className="flex gap-4">
            <Link to="/search" className="hover:text-emerald-700">Find a room</Link>
            <a href="https://github.com/monalishapokharel/kothafinder" className="hover:text-emerald-700">Source code</a>
          </span>
        </div>
      </footer>
    </div>
  );
}
