import React, { createContext, useContext, useEffect, useState, useCallback } from "react";

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const [dark, setDark] = useState(() => {
    if (typeof window === "undefined") return false;
    return document.documentElement.classList.contains("dark");
  });

  useEffect(() => {
    if (dark) document.documentElement.classList.add("dark");
    else document.documentElement.classList.remove("dark");
    const root = document.documentElement;
    root.classList.add("theme-anim");
    const t = setTimeout(() => root.classList.remove("theme-anim"), 300);
    return () => clearTimeout(t);
  }, [dark]);

  useEffect(() => {
    try {
      if (dark) localStorage.setItem("codevigil_theme", "dark");
      else localStorage.setItem("codevigil_theme", "light");
    } catch {}
  }, [dark]);

  const toggleTheme = useCallback(() => setDark((d) => !d), []);
  const setTheme = useCallback((v) => setDark(!!v), []);

  return (
    <ThemeContext.Provider value={{ dark, toggleTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
}
