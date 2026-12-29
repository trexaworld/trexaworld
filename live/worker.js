import { DurableObject } from "cloudflare:workers";

const BOTS =
  /bot|crawl|spider|slurp|preview|headless|facebookexternalhit|curl|wget|python/i;
const VISITOR_ID = /^[a-z0-9-]{16,64}$/i;
/** Phones share addresses, so this only stops somebody opening thousands. */
const MAX_PER_ADDRESS = 60;

/** A crowd's news goes out in bundles, so everyone gets a few messages a second. */
const BUNDLE_MS = 150;
/** After news, everybody's totals are checked against the database. */
const CHECK_AFTER_NEWS_MS = 10_000;
const CHECK_WHEN_CALM_MS = 60_000;
/** Pages reconnect when they hear nothing for longer than this. */
const PULSE_MS = 25_000;
const HOUR_MS = 60 * 60 * 1_000;
/** A new hour starts with a new winner; the database gets a moment to crown it. */
const AFTER_HOUR_MS = 1_200;
const NEWS = ["attacks", "complaints", "chat"];

async function isSecret(given, expected) {
  if (!expected) return false;
  const digest = (text) =>
    crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  const [a, b] = await Promise.all([digest(given), digest(expected)]);
  return crypto.subtle.timingSafeEqual(a, b);
}

const worker = {
  async fetch(request, env) {
    const { pathname, searchParams } = new URL(request.url);
    const hub = () =>
      env.HUB.get(env.HUB.idFromName("world"), { locationHint: "weur" });

    if (pathname === "/live") {
      if (request.headers.get("Upgrade") !== "websocket") {
        return new Response("Expected a WebSocket", { status: 426 });
      }
      const isAllowed =
        env.ALLOWED_ORIGINS.split(",").includes(request.headers.get("Origin")) &&
        VISITOR_ID.test(searchParams.get("id") ?? "") &&
        !BOTS.test(request.headers.get("User-Agent") ?? "bot");
      return isAllowed ? hub().fetch(request) : new Response(null, { status: 403 });
    }

    const given = request.headers.get("Authorization") ?? "";
    if (!(await isSecret(given, env.LIVE_SECRET && `Bearer ${env.LIVE_SECRET}`))) {
      return new Response(null, { status: 404 });
    }
    if (pathname === "/push" && request.method === "POST") {
      await hub().push(await request.json());
      return new Response(null, { status: 204 });
    }
    if (pathname === "/online") return Response.json(await hub().countOnline());
    return new Response(null, { status: 404 });
  },
};

export default worker;

/** Holds every open page. Sleeps, at no cost, while nothing happens. */
export class Hub extends DurableObject {
  news = null;
  isMarked = false;

  async fetch(request) {
    const address = `ip:${request.headers.get("CF-Connecting-IP") ?? "local"}`;
    if (this.ctx.getWebSockets(address).length >= MAX_PER_ADDRESS) {
      return new Response(null, { status: 429 });
    }
    const [client, server] = Object.values(new WebSocketPair());
    const id = new URL(request.url).searchParams.get("id");
    this.ctx.acceptWebSocket(server, [`id:${id}`, address]);
    server.send(JSON.stringify({ online: this.countOnline() }));
    await this.wakeWithin(3_000);
    return new Response(null, { status: 101, webSocket: client });
  }

  /** People, not tabs. */
  countOnline() {
    const people = new Set();
    for (const socket of this.ctx.getWebSockets()) {
      people.add(this.ctx.getTags(socket).find((tag) => tag.startsWith("id:")));
    }
    return people.size;
  }

  async push(news) {
    if (!this.news) {
      this.news = {};
      setTimeout(() => this.sendNews(), BUNDLE_MS);
    }
    for (const kind of NEWS) {
      if (news[kind]) (this.news[kind] ??= []).push(...news[kind]);
    }
    if (this.isMarked) return; // The check is already on its way.
    this.isMarked = true;
    await this.ctx.storage.put("hasNews", true);
    await this.wakeWithin(CHECK_AFTER_NEWS_MS);
  }

  sendNews() {
    const news = this.news;
    this.news = null;
    if (news) this.broadcast(news);
  }

  broadcast(message) {
    const text = JSON.stringify(message);
    for (const socket of this.ctx.getWebSockets()) {
      try {
        socket.send(text);
      } catch {
        // It just closed.
      }
    }
  }

  async wakeWithin(ms) {
    const at = Date.now() + ms;
    const planned = await this.ctx.storage.getAlarm();
    if (planned === null || planned > at) await this.ctx.storage.setAlarm(at);
  }

  async alarm() {
    // Nobody is watching: stay asleep until somebody comes.
    if (this.ctx.getWebSockets().length === 0) return;
    const now = Date.now();
    const [hasNews, checkedAt = 0] = await Promise.all([
      this.ctx.storage.get("hasNews"),
      this.ctx.storage.get("checkedAt"),
    ]);
    const sinceCheck = now - checkedAt;
    const isNewHour =
      Math.floor((now - AFTER_HOUR_MS) / HOUR_MS) !==
      Math.floor((checkedAt - AFTER_HOUR_MS) / HOUR_MS);

    let world;
    if (
      isNewHour ||
      sinceCheck >= CHECK_WHEN_CALM_MS ||
      (hasNews && sinceCheck >= CHECK_AFTER_NEWS_MS - 500)
    ) {
      this.isMarked = false;
      await this.ctx.storage.put({ hasNews: false, checkedAt: now });
      world = await this.readWorld();
    }
    this.broadcast({ online: this.countOnline(), world });

    const nextHour = Math.ceil(now / HOUR_MS) * HOUR_MS + AFTER_HOUR_MS;
    const isWaiting = await this.ctx.storage.get("hasNews");
    await this.wakeWithin(
      Math.min(isWaiting ? CHECK_AFTER_NEWS_MS : PULSE_MS, nextHour - now),
    );
  }

  async readWorld() {
    try {
      const response = await fetch(`${this.env.SITE_URL}/api/votes?live=1`, {
        signal: AbortSignal.timeout(8_000),
      });
      if (response.ok) return await response.json();
      console.error("World not read:", response.status);
    } catch (error) {
      console.error("World not read:", error);
    }
    return undefined;
  }

  async webSocketClose(socket) {
    try {
      socket.close();
    } catch {
      // Already closed.
    }
    await this.wakeWithin(3_000);
  }

  webSocketError(socket) {
    return this.webSocketClose(socket);
  }
}
