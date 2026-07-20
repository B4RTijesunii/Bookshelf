import { createContext, useContext, useEffect, useState } from "react";
import { api, setToken, clearToken, getToken } from "./api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true); // true until we've checked for an existing session

  // On first load, if a token is already sitting in localStorage (from a
  // previous visit), verify it's still valid and fetch the user it belongs
  // to — this is what keeps someone logged in across page refreshes.
  useEffect(() => {
    async function restoreSession() {
      const token = getToken();
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const { user } = await api.me.get();
        setUser(user);
      } catch {
        // Token expired or invalid — clear it silently and treat as logged out
        clearToken();
      } finally {
        setLoading(false);
      }
    }
    restoreSession();
  }, []);

  async function signup(email, password, name) {
    const res = await api.auth.signup(email, password, name);
    setToken(res.token);
    setUser(res.user);
  }

  async function login(email, password) {
    const res = await api.auth.login(email, password);
    setToken(res.token);
    setUser(res.user);
  }

  async function continueAsGuest() {
    const res = await api.auth.guest();
    setToken(res.token);
    setUser(res.user);
  }

  function logout() {
    clearToken();
    setUser(null);
  }

  const value = {
    user,
    loading,
    isAuthenticated: !!user,
    signup,
    login,
    continueAsGuest,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside an AuthProvider");
  return ctx;
}
