import { Navigate, useLocation } from "react-router";
import { useAuth } from "../auth.jsx";

export default function RequireRole({ roles, children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <p className="p-8 text-stone-500">Loading…</p>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (!roles.includes(user.role)) {
    return (
      <p className="mx-auto max-w-5xl p-8">
        {roles.includes("owner") ? "This page is for room owners. Create an owner account to list a room." : "You don't have access to this page."}
      </p>
    );
  }
  return children;
}
