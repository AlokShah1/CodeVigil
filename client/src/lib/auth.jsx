import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { api } from "./api.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      await api.csrf();
      const data = await api.me();
      setUser(data.user);
      return data.user;
    } catch (e) {
      // try refresh once
      try {
        const r = await api.refresh();
        setUser(r.user);
        return r.user;
      } catch {
        setUser(null);
        return null;
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { refreshUser(); }, [refreshUser]);

  const login = async (payload) => {
    const data = await api.login(payload);
    setUser(data.user);
    return data.user;
  };
  const register = async (payload) => {
    const data = await api.register(payload);
    setUser(data.user);
    return data.user;
  };
  const logout = async () => {
    try { await api.logout(); } finally { setUser(null); }
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refreshUser, setUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
