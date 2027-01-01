/**
 * The first two questions go out with the page itself, long before the scripts
 * that need the answers have arrived.
 */
const URLS = ["/api/votes", "/api/nickname"] as const;
type EarlyUrl = (typeof URLS)[number];

declare global {
  interface Window {
    __early?: Partial<Record<EarlyUrl, Promise<Response>>>;
  }
}

/** In the head of the page. Only the game itself asks: "/", "/tr" and the links people post.
    Not from a page that is about to make way for the one in their language.
    The map's data comes along behind the scripts, so the globe is there sooner. */
export const ASK_EARLY = `if(!window.__away&&/^\\/([a-z]{2,3}|[wa]\\/[\\w-]+)?\\/?$/.test(location.pathname)){window.__early={};var l=document.createElement("link");l.rel="preload";l.as="fetch";l.crossOrigin="anonymous";l.fetchPriority="low";l.href="/globe.bin";document.head.append(l);${JSON.stringify(URLS)}.forEach(function(u){var p=window.__early[u]=fetch(u,u==="/api/nickname"?{cache:"no-store"}:{});p.catch(function(){})})}`;

/** The early answer, once; after that, or without one, it asks again. */
export function fetchEarly(url: EarlyUrl, init?: RequestInit): Promise<Response> {
  const early = window.__early?.[url];
  if (!early) return fetch(url, init);
  delete window.__early?.[url];
  return early.catch(() => fetch(url, init));
}
