# World Throne — Deployment & Setup Guide

Follow these steps to configure Supabase, Upstash Redis, and deploy **World Throne** to production on Vercel.

---

## Step 1: Create a Supabase Project (Database Persistence)

1. Go to [supabase.com](https://supabase.com) and create a new project.
2. Open **SQL Editor → New Query** in the Supabase dashboard.
3. Paste the full contents of [`supabase/schema.sql`](supabase/schema.sql) and click **Run**. This creates:
   - `countries_votes` (country vote counts and timestamps)
   - `network_cooldowns` (4-hour server-enforced network vote locks)
   - `vote_history` (verified vote activity log)
4. In **Project Settings → API**, copy:
   - **Project URL** -> `NEXT_PUBLIC_SUPABASE_URL`
   - **anon / public key** -> `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - **service_role key** -> `SUPABASE_SERVICE_ROLE_KEY` *(server-only; never expose publicly)*

---

## Step 2: Configure Upstash Redis (Recommended for High Traffic)

1. Go to [upstash.com](https://upstash.com) and create a free Redis database.
2. Copy the **UPSTASH_REDIS_REST_URL** and **UPSTASH_REDIS_REST_TOKEN** values.
3. Upstash Redis powers atomic 4-hour `SET NX` locks, global burst protection, and real-time active visitor presence across serverless instances.
   *(If omitted locally, the server falls back automatically to bounded in-memory caches and `.data/world-votes.json` with zero mock data.)*

---

## Step 3: Deploy to Vercel

1. Push this repository to GitHub (`git push`).
2. Visit [vercel.com](https://vercel.com), click **Add New → Project**, and import the repository.
3. Add the environment variables from [`.env.example`](.env.example):

   | Variable | Description |
   | --- | --- |
   | `NEXT_PUBLIC_APP_NAME` | Display title (`WORLD THRONE`) |
   | `NEXT_PUBLIC_SITE_URL` | Canonical production URL (e.g. `https://worldthrone.com`) |
   | `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase public anon key |
   | `SUPABASE_SERVICE_ROLE_KEY` | Supabase server service-role key |
   | `UPSTASH_REDIS_REST_URL` | Upstash Redis REST endpoint |
   | `UPSTASH_REDIS_REST_TOKEN` | Upstash Redis REST token |
   | `DNS_HASH_SECRET` | Random secret string for HMAC network voter hashing |

4. Click **Deploy**.

---

## Step 4: Post-Deploy Verification

1. Open your deployed URL and verify that all **182 nations** load interactively with **Turkiye** and every country selectable on the map.
2. Confirm empty initial state renders cleanly when no votes exist yet (`0 Votes`, empty activity feed with zero mock data).
3. Cast a vote and verify the score increments immediately and enforces the **4-hour cooldown** across page reloads and incognito tabs on the same network.
