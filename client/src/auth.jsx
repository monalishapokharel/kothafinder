import { createContext, useContext, useEffect, useState } from "react";
import { clearCache } from "./api.jsx";

const AuthContext = createContext(null);

async function api(path, body) {
  const res = await fetch(`/api/auth/${path}`, body === undefined ? {} : {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = res.status === 204 ? {} : await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Something went wrong");
  return data;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    api("me").then((d) => setUser(d.user)).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const refreshUnread = () =>
    fetch("/api/messages/unread-count")
      .then((r) => (r.ok ? r.json() : { count: 0 }))
      .then((d) => setUnread(d.count))
      .catch(() => {});

  // Check for new messages on login and every minute after.
  useEffect(() => {
    if (!user) {
      setUnread(0);
      return;
    }
    refreshUnread();
    const t = setInterval(refreshUnread, 60000);
    return () => clearInterval(t);
  }, [user?.id]);

  // Cached pages belong to the previous user, so drop them when the user changes.
  const login = async (creds) => { const { user } = await api("login", creds); clearCache(); setUser(user); };
  const signup = async (form) => { const { user } = await api("signup", form); clearCache(); setUser(user); };
  const logout = async () => { await api("logout", {}); clearCache(); setUser(null); };

  return <AuthContext value={{ user, loading, login, signup, logout, unread, refreshUnread }}>{children}</AuthContext>;
}

export const useAuth = () => useContext(AuthContext);
