/**
 * A phone that goes from Wi-Fi to mobile data can leave a request open for
 * minutes. Whatever waits for it gets an error instead, and can ask again.
 */
export const ANSWER_LIMIT_MS = 10_000;

export function inTime<T>(work: Promise<T>, limitMs = ANSWER_LIMIT_MS): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("No answer in time")), limitMs);
    work.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}
