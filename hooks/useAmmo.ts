"use client";

import { useSyncExternalStore } from "react";

import { AMMO, type Ammo } from "@/lib/ammo";

const AMMO_KEY = "ms_ammo_v1";
const listeners = new Set<() => void>();
let chosen: Ammo | null = null;
let isNew = false;

export function readAmmo(): Ammo {
  if (chosen) return chosen;
  let saved: string | null = null;
  try {
    saved = window.localStorage.getItem(AMMO_KEY);
  } catch {
    // Storage blocked: only for this visit.
  }
  isNew = saved === null;
  chosen = AMMO.find((ammo) => ammo === saved) ?? "rocket";
  return chosen;
}

/** Whoever changed it, or attacked with it, needs no more explaining. */
export function keepAmmo(ammo = readAmmo()) {
  chosen = ammo;
  isNew = false;
  try {
    window.localStorage.setItem(AMMO_KEY, chosen);
  } catch {
    // Private mode: only for this visit.
  }
  listeners.forEach((listener) => listener());
}

/** The next one in line; after the last comes the first. */
export function changeAmmo() {
  keepAmmo(AMMO[(AMMO.indexOf(readAmmo()) + 1) % AMMO.length]);
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
const rocket = (): Ammo => "rocket";

export const useAmmo = () => useSyncExternalStore(subscribe, readAmmo, rocket);

const readIsNew = () => {
  readAmmo();
  return isNew;
};
const never = () => false;
export const useIsAmmoNew = () => useSyncExternalStore(subscribe, readIsNew, never);
