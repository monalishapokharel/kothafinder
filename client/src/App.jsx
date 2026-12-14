import { Routes, Route, Link } from "react-router";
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
import { useAuth } from "./auth.jsx";

const OWNERS = ["owner", "admin"];

export default function App() {
  const { user, loading, logout, unread } = useAuth();
  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <Link to="/" className="text-lg font-semibold text-emerald-700">KothaFinder</Link>
          {!loading && (
            <nav className="flex flex-wrap items-center justify-end gap-x-4 gap-y-1 text-sm">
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
                  <button onClick={logout} className="text-emerald-700 hover:underline">Log out</button>
                </>
              ) : (
                <>
                  <Link to="/login" className="text-emerald-700 hover:underline">Log in</Link>
                  <Link to="/signup" className="rounded-md bg-emerald-700 px-3 py-1.5 text-white hover:bg-emerald-800">Sign up</Link>
                </>
              )}
            </nav>
          )}
        </div>
      </header>
      <main className="flex-1">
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
          <Route path="*" element={<p className="p-8">Page not found.</p>} />
        </Routes>
      </main>
    </div>
  );
}
