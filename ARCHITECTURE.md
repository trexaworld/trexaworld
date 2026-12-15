# World Throne — Technical Architecture & Engineering Guide

This document defines the binding architectural standards, visual design system, rendering pipeline, scalability principles, and data integrity rules for **World Throne**.

---

## 0. Tech Stack & Directory Conventions

- **Framework:** Next.js `16.5.1` (App Router, `app/` root directory — no `src/` directory)
- **Language:** TypeScript (`strict: true`, import alias: `@/*` -> `./*`)
- **Styling:** Tailwind CSS v4 (`@import "tailwindcss";`, `@tailwindcss/turbopack`) with Day & Night theme support (`@custom-variant dark`)
- **Map Engine:** MapLibre GL JS (`maplibre-gl`) — GPU-accelerated WebGL vector rendering with dedicated module Web Workers (`/workers/maplibre-gl-worker.mjs`)
- **Motion & UI:** `framer-motion`, `lucide-react`, `sonner`, `canvas-confetti`, `clsx`, `tailwind-merge`
- **Validation:** `zod` for request payloads and environment configuration
- **Security & Runtime:** Strict security headers (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Embedder-Policy: credentialless`) in [next.config.ts](next.config.ts)

---

## 1. Visual Language: Apple Maps & iOS 18 Aesthetic

The interface follows Apple Maps and iOS 18 clarity: generous spacing, crisp hairline borders, high-contrast typography, and Day/Night theme adaptation without visual clutter.

### 1.1 Color & Surface Tokens

| Token | Value / Tailwind Class | Rule |
| --- | --- | --- |
| **Day Ocean / Ground** | `#DCE6F2` / `#F5F5F7` | Clean cool canvas for Light Mode |
| **Night Ocean / Ground** | `#070B12` / `#090D14` | Deep obsidian canvas for Dark Mode |
| **Elevated Surfaces** | `bg-white/[0.97]` / `dark:bg-[#16181D]/[0.97]` | Floating HUD, drawers, modals, and tooltips |
| **Primary Ink** | `#1D1D1F` / `dark:#F5F5F7` | Headings, country names, primary stats |
| **Secondary Ink** | `#86868B` / `dark:#98989F` | Subtitles, metadata, timestamps |
| **Hairline Borders** | `border-black/[0.08]` / `dark:border-white/[0.12]` | Clean 1px structural separation |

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

### 2.2 Required MapLibre Architecture

- All 182 playable territories from `/data/world.geojson` (`promoteId: "ISO_A3"`) render across 3 lean WebGL layers (`ocean-background`, `countries-fill`, `countries-border`).
- Hover and selection highlights update directly via `map.setFeatureState(...)` and `requestAnimationFrame`-gated canvas hit-testing (`movestart`/`moveend` skips queries while panning or zooming).
- The hover tooltip updates imperatively via DOM refs and `transform: translate3d(...)`, measuring tooltip dimensions once per country change to prevent layout reflow.

---

## 3. Scalability & Network-Based Fairness

- **Zero Mock Data:** All 182 nations start cleanly at `0` votes until real visitors vote; no simulated activity or placeholder scores are ever generated.
- **Strict 4-Hour Vote Cooldown:** Each client network/IP is normalized server-side in [lib/networkIdentity.ts](lib/networkIdentity.ts) and locked for `4 hours` (`14,400 seconds`) per vote via Upstash Redis NX locks and persisted storage ([lib/voteStore.ts](lib/voteStore.ts)).
- **High-Concurrency Read Path:** `GET /api/votes` serves shared leaderboard snapshots from memory/Redis caches with burst protection on `POST /api/votes`, scaling cleanly under traffic spikes.
- **Active Visitor Presence:** Real concurrent active sessions are tracked via 45-second heartbeats in [lib/presenceStore.ts](lib/presenceStore.ts).
