import { createContext, useContext, useEffect, useState } from "react";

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

  useEffect(() => {
    api("me").then((d) => setUser(d.user)).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const login = async (creds) => setUser((await api("login", creds)).user);
  const signup = async (form) => setUser((await api("signup", form)).user);
  const logout = async () => { await api("logout", {}); setUser(null); };

  return <AuthContext value={{ user, loading, login, signup, logout }}>{children}</AuthContext>;
}

export const useAuth = () => useContext(AuthContext);
