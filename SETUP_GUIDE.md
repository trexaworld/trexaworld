# Misanthropic — Deployment & Setup Guide

Follow these steps to configure Supabase, Upstash Redis, and deploy **Misanthropic** to production on Vercel.

---

## Step 1: Create a Supabase Project (Database Persistence)

1. Go to [supabase.com](https://supabase.com) and create a new project.
2. Open **SQL Editor → New Query** in the Supabase dashboard.
3. Paste the full contents of [`supabase/schema.sql`](supabase/schema.sql) and click **Run**. This creates:
   - `vote_history` (every complaint, with its reason and number)
   - `network_cooldowns` (the 4-hour limit per network)
   - `chat_messages` and the private `chat_*` tables (live chat, reports, bans)

   Already have the earlier version? Run the same file again **before** deploying. It adds what is missing and keeps existing rows.
4. In **Project Settings → API**, copy:
   - **Project URL** -> `NEXT_PUBLIC_SUPABASE_URL`
   - **anon / public key** -> `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - **service_role key** -> `SUPABASE_SERVICE_ROLE_KEY` *(server-only; never expose publicly)*

---

## Step 2: Configure Upstash Redis (Recommended for High Traffic)

1. Go to [upstash.com](https://upstash.com) and create a free Redis database.
2. Copy the **UPSTASH_REDIS_REST_URL** and **UPSTASH_REDIS_REST_TOKEN** values.
3. Upstash Redis caches the shared world snapshot, counts failed moderator sign-ins, and tracks real-time active visitor presence across serverless instances.
   *(If omitted locally, the server falls back automatically to bounded in-memory caches and `.data/world-votes.json` with zero mock data.)*

---

## Step 3: Deploy to Vercel

1. Push this repository to GitHub (`git push`).
2. Visit [vercel.com](https://vercel.com), click **Add New → Project**, and import the repository.
3. Add the environment variables from [`.env.example`](.env.example):

   | Variable | Description |
   | --- | --- |
   | `NEXT_PUBLIC_SITE_URL` | Canonical production URL (e.g. `https://getmisanthropic.xyz`), used for link previews |
   | `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase public anon key |
   | `SUPABASE_SERVICE_ROLE_KEY` | Supabase server service-role key |
   | `UPSTASH_REDIS_REST_URL` | Upstash Redis REST endpoint |
   | `UPSTASH_REDIS_REST_TOKEN` | Upstash Redis REST token |
   | `DNS_HASH_SECRET` | Random secret string for HMAC network voter hashing |
   | `MODERATOR_TOKEN` | Password for `/moderate`, at least 20 characters (`openssl rand -hex 24`) |

4. Click **Deploy**.

---

## Step 4: Post-Deploy Verification

1. File a complaint, then reload: the count and the 4-hour limit must both survive. If they reset, Supabase is not connected.
2. Post the certificate link in a private X draft and check that the image preview appears.
3. Open the chat on two devices and send a message from one to the other.
4. Open `/moderate`, sign in with `MODERATOR_TOKEN`, and hide a test message.
