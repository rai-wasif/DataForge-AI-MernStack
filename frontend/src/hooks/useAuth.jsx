import { createContext, useContext, useEffect, useMemo, useState } from "react";
import api from "../services/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("dataforge_token");
    if (!token) {
      setLoading(false);
      return;
    }

    api
      .get("/auth/me")
      .then((response) => setUser(response.data.user))
      .catch(() => {
        localStorage.removeItem("dataforge_token");
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      isAuthenticated: Boolean(user),
      async login(payload) {
        const response = await api.post("/auth/login", payload);
        localStorage.setItem("dataforge_token", response.data.token);
        setUser(response.data.user);
        return response.data.user;
      },
      async register(payload) {
        const response = await api.post("/auth/register", payload);
        localStorage.setItem("dataforge_token", response.data.token);
        setUser(response.data.user);
        return response.data.user;
      },
      async logout() {
        try {
          await api.post("/auth/logout");
        } finally {
          localStorage.removeItem("dataforge_token");
          setUser(null);
        }
      }
    }),
    [loading, user]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return context;
}
