-- =============================================================================
-- WORLD THRONE — Global Live Country Voting Schema (Supabase PostgreSQL)
-- =============================================================================

create extension if not exists "pgcrypto";

create table if not exists public.countries_votes (
  country_code text primary key,
  vote_count bigint not null default 0,
  last_voted_at timestamptz
);

create table if not exists public.network_cooldowns (
  voter_key text primary key,
  last_country_code text,
  expires_at timestamptz not null
);

-- Weekly standings are derived from rows in the current ISO week
-- (Monday 00:00 UTC through the next Monday). Scores are not stored as a lifetime total.
create table if not exists public.vote_history (
  id uuid primary key default gen_random_uuid(),
  country_code text not null,
  voter_tag text not null,
  dns_label text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_countries_votes_count_desc
  on public.countries_votes (vote_count desc);

create index if not exists idx_vote_history_created_desc
  on public.vote_history (created_at desc);

create index if not exists idx_network_cooldowns_expires
  on public.network_cooldowns (expires_at);

alter table public.countries_votes enable row level security;
alter table public.vote_history enable row level security;
alter table public.network_cooldowns enable row level security;

drop policy if exists "countries_votes_public_read" on public.countries_votes;
create policy "countries_votes_public_read"
  on public.countries_votes
  for select
  to anon, authenticated
  using (true);

drop policy if exists "vote_history_public_read" on public.vote_history;
create policy "vote_history_public_read"
  on public.vote_history
  for select
  to anon, authenticated
  using (true);
