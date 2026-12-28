# Misanthropic — Technical Architecture & Engineering Guide

This document defines the binding architectural standards, visual design system, rendering pipeline, scalability principles, and data integrity rules for **Misanthropic**.

---

## 0. Tech Stack & Directory Conventions

- **Framework:** Next.js `16.5.1` (App Router, `app/` root directory — no `src/` directory)
- **Language:** TypeScript (`strict: true`, import alias: `@/*` -> `./*`)
- **Styling:** Tailwind CSS v4 (`@import "tailwindcss";`, `@tailwindcss/turbopack`) with Day & Night theme support (`@custom-variant dark`)
- **Globe:** our own WebGL2 engine in [lib/globe.ts](lib/globe.ts), no map library. `npm run build:globe` turns `data/world.geojson` into `public/globe.bin`
- **Motion & UI:** CSS transitions (no animation library), `lucide-react`, `sonner`, `clsx`, `tailwind-merge`
- **Validation:** `zod` for request payloads and environment configuration
- **Security & Runtime:** Strict security headers (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Embedder-Policy: credentialless`) in [next.config.ts](next.config.ts)

---

## 1. Visual Language: Apple Maps & iOS 18 Aesthetic

The interface follows Apple Maps and iOS 18 clarity: generous spacing, crisp hairline borders, high-contrast typography, and Day/Night theme adaptation without visual clutter.

### 1.1 Color & Surface Tokens

All colors are CSS variables in [app/globals.css](app/globals.css), with day and night values, exposed as Tailwind classes: `bg-ground`, `bg-page`, `bg-cell`, `bg-panel`, `bg-fill`, `text-ink`, `text-sub`, `border-line`, `bg-accent`, `text-accent-text`. Globe colors live in `PALETTES` in [lib/globe.ts](lib/globe.ts). Do not hardcode hex values in components.

### 1.2 UI Standards

- Numeric counters, scores, ranks, and countdown timers always use `tabular-nums`.
- Dynamic class names are composed via the shared `cn(...)` utility in [lib/utils.ts](lib/utils.ts).
- Notifications are delivered through Apple-styled `sonner` toasts.

---

## 2. Performance: 120–240Hz WebGL Map & Zero Re-Render Hover Pipeline

### 2.1 Prohibited Patterns

- World continents, countries, and borders must **never** be drawn using `<svg>`, DOM `<div>` elements, or per-country React markers.
- `mousemove`, `mouseenter`, and `mouseleave` handlers must **never** trigger React `setState`.
- Heavy `backdrop-filter: blur(...)` overlays and continuous CSS `animate-ping` loops must not sit over the fullscreen WebGL `<canvas>` to avoid GPU compositor stalls.

- Panels must animate `transform` and `opacity` through CSS only (`.sheet`, `.pop`, `.scrim`), never per frame from JavaScript: the main thread is busy drawing the map. Use [components/Sheet.tsx](components/Sheet.tsx) for new panels.

### 2.2 Globe

- [lib/globe.ts](lib/globe.ts) draws only when something changes. Springs drive the camera, so a finger can grab it mid-flight.
- Hover, tap and drag are handled inside the engine. The tooltip is written straight to the DOM.
- Closed panels are built shortly after the globe is ready, so opening one only slides it in.
- After the opening only the planet stays on screen ([hooks/useWorldFocus.ts](hooks/useWorldFocus.ts)). Anything floating over it needs the `chrome` class so it leaves too.
- Tabs switch in place on phones. Sheets open in 320 ms and close in 240 ms; keep new motion at or below that.

---

## 3. Scalability & Network-Based Fairness

- **Zero Mock Data:** All 182 nations start cleanly at `0` votes until real visitors attack; no simulated activity or placeholder scores are ever generated.
- **The War:** an attack earns two points and costs the target one ([lib/war.ts](lib/war.ts)). Scores only add and subtract totals, so the order in which a crowd's attacks arrive never matters. `war_totals` in SQL uses the same formula; change both together.
- **Switching Sides Is Never Secret:** visitors start for the country in Vercel's `x-vercel-ip-country` header ([lib/player.ts](lib/player.ts)). They may attack or complain for another one, but the server then stores `origin_code` and every feed and certificate shows it. Nobody can attack the country they fight for or the one they are connected from.
- **Hourly Rounds:** the war starts over every hour and `world_snapshot` crowns the winner of each finished hour into `rounds` ([lib/rounds.ts](lib/rounds.ts)).
- **Weekly Champion:** the country that won most hours since Monday 00:00 UTC, summed from `rounds` alone (`week_standings` in SQL, `rankWeek` in [lib/rounds.ts](lib/rounds.ts)). Points only break ties.
- **Nothing Piles Up:** `attack_country` deletes attacks older than a day once their hour is crowned, and `post_chat_message` deletes messages older than a week but always keeps the latest 60. `rounds` and complaints stay forever; certificates read them.
- **Complaints are separate:** they never change the war, and their all-time counts live in `complaint_totals`.
- **One Attack and One Complaint a Minute, Per Person:** each wait belongs to the visitor cookie and is claimed atomically by `take_turn` in SQL. One network may do 240 of each per hour, so fresh browsers cannot fake a crowd.
- **One Shared Answer:** `GET /api/votes` is identical for every visitor and cached by the CDN for 3 seconds. Never put anything personal in it, and never subscribe every visitor to `vote_history`: broadcasting each move to each visitor grows with the square of the crowd. The visitor's own moves are added on the client until the shared answer has them.
- **Online Count:** one per browser, however many tabs, seen in the last 60 seconds ([lib/presenceStore.ts](lib/presenceStore.ts)). Closing the page removes it. Bots are never counted.
- **Same region as the database:** [vercel.json](vercel.json) runs the server in Dublin because Supabase is in `eu-west-1`. Move both together.
- **Totals come from SQL:** `world_snapshot` aggregates in Postgres. Never count rows fetched through the API, which are capped.

---

## 4. Certificates & Chat

- Certificate links (`/c/TUR-limit-4812`) are stateless: the slug carries everything, and `/api/card/[slug]` renders the share image. The exception is a visitor's own reason: its text is read from the database, so nobody can forge one and a moderator can remove it.
- War links (`/w/TUR`, `/w/TUR-won`, `/w/TUR-week`) open the game itself; only their preview differs, with the flag drawn by `/api/war-card/[slug]`. All of them are prebuilt ([lib/warLink.ts](lib/warLink.ts)).
- The last three chat messages travel inside `GET /api/votes`, so new ones pop up over the globe without extra requests ([hooks/useChatPeek.ts](hooks/useChatPeek.ts)).
- Own reasons are checked by `checkComplaintNote` in [lib/chatFilter.ts](lib/chatFilter.ts): links, contact details, slurs and keyboard mashing are refused.
- Chat text is filtered on the server in [lib/chatFilter.ts](lib/chatFilter.ts). Never import it from client code; shared limits are in [lib/chatLimits.ts](lib/chatLimits.ts).
- Author keys stay in private tables (`chat_message_authors`, `chat_authors`). `chat_messages` is publicly readable.
- A nickname is required to attack, chat and complain, and each one has a single owner ([lib/nicknameStore.ts](lib/nicknameStore.ts)). It belongs to a browser through an httpOnly cookie; only a hash is stored.
- Five reports hide a message until a moderator restores it at `/moderate`.
- Coin prices come from DexScreener and candles from GeckoTerminal, through [lib/coinStore.ts](lib/coinStore.ts), which caches them for everyone. If a source fails, show the last real value or say it is unavailable. Never invent a number.
