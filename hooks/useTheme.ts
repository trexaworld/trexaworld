"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";

export type ThemeMode = "light" | "dark";

const THEME_STORAGE_KEY = "wt_theme_mode_v1";
const THEME_EVENT_NAME = "wt-theme-change";

function subscribeTheme(listener: () => void): () => void {
  window.addEventListener("storage", listener);
  window.addEventListener(THEME_EVENT_NAME, listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener(THEME_EVENT_NAME, listener);
  };
}

function getThemeClientSnapshot(): ThemeMode {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === "dark" || stored === "light") {
      return stored;
    }
    return "dark";
  } catch {
    return "dark";
  }
}

function getThemeServerSnapshot(): ThemeMode {
  return "dark";
}

export function applyThemeToDocument(theme: ThemeMode): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.classList.toggle("dark", theme === "dark");
  root.style.colorScheme = theme;
}

export function useTheme() {
  const theme = useSyncExternalStore(
    subscribeTheme,
    getThemeClientSnapshot,
    getThemeServerSnapshot,
  );

  useEffect(() => {
    applyThemeToDocument(theme);
  }, [theme]);

  const setTheme = useCallback((nextTheme: ThemeMode) => {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
      applyThemeToDocument(nextTheme);
      window.dispatchEvent(new Event(THEME_EVENT_NAME));
    } catch {
      applyThemeToDocument(nextTheme);
    }
  }, []);

  const toggleTheme = useCallback(() => {
    const current = getThemeClientSnapshot();
    setTheme(current === "dark" ? "light" : "dark");
  }, [setTheme]);

  return {
    theme,
    isDark: theme === "dark",
    setTheme,
    toggleTheme,
  };
}
