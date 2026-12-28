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
- Tabs switch in place on phones. Sheets open in 320 ms and close in 240 ms; keep new motion at or below that.

---

## 3. Scalability & Network-Based Fairness

- **Zero Mock Data:** All 182 nations start cleanly at `0` votes until real visitors vote; no simulated activity or placeholder scores are ever generated.
- **Strict 4-Hour Complaint Cooldown:** Each client network/IP is normalized server-side in [lib/networkIdentity.ts](lib/networkIdentity.ts) and locked for `4 hours` (`14,400 seconds`) per vote by the atomic `file_complaint` SQL function ([lib/voteStore.ts](lib/voteStore.ts)).
- **High-Concurrency Read Path:** `GET /api/votes` serves shared leaderboard snapshots from memory/Redis caches with burst protection on `POST /api/votes`, scaling cleanly under traffic spikes.
- **Active Visitor Presence:** Real concurrent active sessions are tracked via 45-second heartbeats in [lib/presenceStore.ts](lib/presenceStore.ts).
- **Same region as the database:** [vercel.json](vercel.json) runs the server in Dublin because Supabase is in `eu-west-1`. Move both together.
- **Totals come from SQL:** `complaint_summary` aggregates in Postgres. Never count rows fetched through the API, which are capped.

---

## 4. Certificates & Chat

- Certificate links (`/c/TUR-limit-4812`) are stateless: the slug carries everything, and `/api/card/[slug]` renders the share image. The exception is a visitor's own reason: its text is read from the database, so nobody can forge one and a moderator can remove it.
- Own reasons are checked by `checkComplaintNote` in [lib/chatFilter.ts](lib/chatFilter.ts): links, contact details, slurs and keyboard mashing are refused.
- Chat text is filtered on the server in [lib/chatFilter.ts](lib/chatFilter.ts). Never import it from client code; shared limits are in [lib/chatLimits.ts](lib/chatLimits.ts).
- Author keys stay in private tables (`chat_message_authors`, `chat_authors`). `chat_messages` is publicly readable.
- A nickname is required to chat and to complain, and each one has a single owner ([lib/nicknameStore.ts](lib/nicknameStore.ts)). It belongs to a browser through an httpOnly cookie; only a hash is stored.
- Five reports hide a message until a moderator restores it at `/moderate`.
- Coin prices come from DexScreener and candles from GeckoTerminal, through [lib/coinStore.ts](lib/coinStore.ts), which caches them for everyone. If a source fails, show the last real value or say it is unavailable. Never invent a number.
