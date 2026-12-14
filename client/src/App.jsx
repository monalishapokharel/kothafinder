import { Routes, Route, Link } from "react-router";
import Home from "./pages/Home.jsx";
import Login from "./pages/Login.jsx";
import Signup from "./pages/Signup.jsx";
import Search from "./pages/Search.jsx";
import ListingForm from "./pages/ListingForm.jsx";
import ListingDetail from "./pages/ListingDetail.jsx";
import MyListings from "./pages/MyListings.jsx";
import RequireRole from "./components/RequireRole.jsx";
import { useAuth } from "./auth.jsx";

const OWNERS = ["owner", "admin"];

export default function App() {
  const { user, loading, logout } = useAuth();
  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <Link to="/" className="text-lg font-semibold text-emerald-700">KothaFinder</Link>
          {!loading && (
            <nav className="flex items-center gap-4 text-sm">
              <Link to="/search" className="text-emerald-700 hover:underline">Find a room</Link>
              {user ? (
                <>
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
