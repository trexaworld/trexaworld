"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";

export type ThemeMode = "light" | "dark";

const THEME_STORAGE_KEY = "wt_theme_mode_v1";
const THEME_EVENT_NAME = "wt-theme-change";

/** Every visit opens by day; `nightFall` hands over to the chosen theme. */
let isDay = true;
/** The button answers fast, the opening takes its time. */
const FADE_MS = 260;
const NIGHTFALL_MS = 700;
let lastSwitch = 0;

function subscribeTheme(listener: () => void): () => void {
  window.addEventListener("storage", listener);
  window.addEventListener(THEME_EVENT_NAME, listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener(THEME_EVENT_NAME, listener);
  };
}

function getThemeClientSnapshot(): ThemeMode {
  return isDay ? "light" : getChosenTheme();
}

/** Night, unless they chose the day themselves. */
function getChosenTheme(): ThemeMode {
  try {
    return window.localStorage.getItem(THEME_STORAGE_KEY) === "light"
      ? "light"
      : "dark";
  } catch {
    return "dark";
  }
}

function getThemeServerSnapshot(): ThemeMode {
  return "light";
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

/**
 * The browser keeps a picture of the page as it was and fades it out over the
 * new one. That costs a phone two pictures, where easing every colour made it
 * restyle and repaint the whole page on every frame.
 */
function switchTheme(durationMs: number, choose: () => void): void {
  const root = document.documentElement;
  const change = () => {
    choose();
    applyThemeToDocument(getThemeClientSnapshot());
    // Drawn before the browser takes its second picture, the globe included.
    flushSync(() => window.dispatchEvent(new Event(THEME_EVENT_NAME)));
  };
  lastSwitch += 1;
  const id = lastSwitch;
  const settle = () => {
    if (id === lastSwitch) root.classList.remove("switching");
  };
  root.classList.add("switching");
  if (
    typeof document.startViewTransition !== "function" ||
    document.visibilityState !== "visible" ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    change();
    window.setTimeout(settle, 50);
    return;
  }
  root.style.setProperty("--fade", `${durationMs}ms`);
  const transition = document.startViewTransition(change);
  // A newer switch skips this one, which is fine.
  transition.ready.catch(() => undefined);
  void transition.finished.finally(settle).catch(() => undefined);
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

  const toggleTheme = useCallback(() => {
    const next = getThemeClientSnapshot() === "dark" ? "light" : "dark";
    switchTheme(FADE_MS, () => {
      isDay = false;
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // Private mode: only the night is left.
      }
    });
  }, []);

  const nightFall = useCallback(() => {
    if (!isDay) return;
    if (getChosenTheme() === "light") {
      isDay = false;
      return;
    }
    switchTheme(NIGHTFALL_MS, () => {
      isDay = false;
    });
  }, []);

  return { theme, isDark: theme === "dark", toggleTheme, nightFall };
}
