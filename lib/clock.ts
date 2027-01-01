/** Shown answers may be some seconds old, so less than this is not a wrong clock. */
const NOTICEABLE_MS = 30_000;

/** How far this device's clock runs ahead of the real time. */
let aheadMs = 0;

/**
 * Hours start and end for everybody at once, also on a device whose clock is
 * off. Every answer says what time it really is.
 */
export function learnTime(response: Response & { arrivedAt?: number }) {
  const real = Date.parse(response.headers.get("date") ?? "");
  if (!Number.isFinite(real)) return;
  const ahead = (response.arrivedAt ?? Date.now()) - real;
  const next = Math.abs(ahead) < NOTICEABLE_MS ? 0 : ahead;
  // A second more or less each time is the road, not the clock.
  if (next === 0 || Math.abs(next - aheadMs) > NOTICEABLE_MS / 2) aheadMs = next;
}

/** The real time, for anything that is compared with what the server says. */
export const realNow = () => Date.now() - aheadMs;
