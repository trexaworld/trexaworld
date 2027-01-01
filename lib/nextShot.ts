let load: (() => void) | null = null;

/** The attack button, listening for a press made somewhere else on the page. */
export function onLoadShot(listener: () => void) {
  load = listener;
  return () => {
    if (load === listener) load = null;
  };
}

/** Attacks as soon as the wait is over, which may be right now. */
export const loadShot = () => load?.();
