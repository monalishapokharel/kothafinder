import { Routes, Route, Link } from "react-router";
import Home from "./pages/Home.jsx";

export default function App() {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto max-w-5xl px-4 py-3">
          <Link to="/" className="text-lg font-semibold text-emerald-700">
            KothaFinder
          </Link>
        </div>
      </header>
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="*" element={<p className="p-8">Page not found.</p>} />
        </Routes>
      </main>
    </div>
  );
}
