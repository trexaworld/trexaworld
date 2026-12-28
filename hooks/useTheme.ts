"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";

export type ThemeMode = "light" | "dark";

const THEME_STORAGE_KEY = "wt_theme_mode_v1";
const LIGHT_QUERY = "(prefers-color-scheme: light)";
const THEME_EVENT_NAME = "wt-theme-change";

/** Every visit opens in the dark; `lightUp` hands over to the chosen theme. */
let isNight = true;
const LIGHTING_MS = 900;
let lightingTimer = 0;

function subscribeTheme(listener: () => void): () => void {
  window.addEventListener("storage", listener);
  window.addEventListener(THEME_EVENT_NAME, listener);
  const system = window.matchMedia(LIGHT_QUERY);
  system.addEventListener("change", listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener(THEME_EVENT_NAME, listener);
    system.removeEventListener("change", listener);
  };
}

function systemTheme(): ThemeMode {
  return window.matchMedia(LIGHT_QUERY).matches ? "light" : "dark";
}

function getThemeClientSnapshot(): ThemeMode {
  return isNight ? "dark" : getChosenTheme();
}

function getChosenTheme(): ThemeMode {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === "dark" || stored === "light") {
      return stored;
    }
    return systemTheme();
  } catch {
    return systemTheme();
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
  document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
    meta.setAttribute("content", theme === "dark" ? "#000000" : "#F2F2F7");
  });
}

/** Colours ease over instead of snapping, only for this moment. */
function blendTheme(theme: ThemeMode, isSunrise = false): void {
  const root = document.documentElement;
  window.clearTimeout(lightingTimer);
  root.classList.add("lighting");
  root.classList.toggle("sunrise", isSunrise);
  lightingTimer = window.setTimeout(
    () => root.classList.remove("lighting", "sunrise"),
    LIGHTING_MS,
  );
  applyThemeToDocument(theme);
}

export function useTheme() {
  const theme = useSyncExternalStore(
    subscribeTheme,
    getThemeClientSnapshot,
    getThemeServerSnapshot,
  );

  useEffect(() => {
    // Not `theme`: during hydration that is still the server's guess.
    applyThemeToDocument(getThemeClientSnapshot());
  }, [theme]);

  const setTheme = useCallback((nextTheme: ThemeMode) => {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
      blendTheme(nextTheme);
      window.dispatchEvent(new Event(THEME_EVENT_NAME));
    } catch {
      blendTheme(nextTheme);
    }
  }, []);

  const toggleTheme = useCallback(() => {
    const current = getThemeClientSnapshot();
    isNight = false;
    setTheme(current === "dark" ? "light" : "dark");
  }, [setTheme]);

  const lightUp = useCallback(() => {
    if (!isNight) return;
    isNight = false;
    if (getChosenTheme() === "dark") return;
    blendTheme("light", true);
    window.dispatchEvent(new Event(THEME_EVENT_NAME));
  }, []);

  return {
    theme,
    isDark: theme === "dark",
    setTheme,
    toggleTheme,
    lightUp,
  };
}
