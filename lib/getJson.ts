import { inTime } from "@/lib/inTime";

const PAUSES_MS = [1_000, 2_500, 5_000, 8_000, 8_000];

/**
 * Asks until the answer is there. A server that says no means it; anything else
 * is a bad moment. `onTrouble` hears of it once asking again did not help.
 */
export async function getJson<T>(
  url: string,
  { signal, method = "GET", onTrouble }: { signal?: AbortSignal; method?: string; onTrouble?: () => void } = {},
): Promise<T> {
  for (let tries = 0; ; tries += 1) {
    let isRefused = false;
    try {
      return await inTime(
        fetch(url, { method, signal }).then((response) => {
          isRefused = response.status >= 400 && response.status < 500;
          if (!response.ok) throw new Error(`${url}: ${response.status}`);
          return response.json() as Promise<T>;
        }),
      );
    } catch (error) {
      const pause = PAUSES_MS[tries];
      if (signal?.aborted || isRefused || pause === undefined) throw error;
      if (tries === 1) onTrouble?.();
      await new Promise((resolve) => setTimeout(resolve, pause));
      if (signal?.aborted) throw error;
    }
  }
}
