-- =============================================================================
-- MISANTHROPIC: complaints + live chat (Supabase PostgreSQL)
-- Safe to run repeatedly, on an empty project or on top of the earlier schema.
-- Run it BEFORE deploying the matching app version.
-- =============================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------- complaints --

create table if not exists public.network_cooldowns (
  voter_key text primary key,
  last_country_code text,
  expires_at timestamptz not null
);

create table if not exists public.vote_history (
  id uuid primary key default gen_random_uuid(),
  country_code text not null,
  voter_tag text not null default '',
  dns_label text not null default '',
  created_at timestamptz not null default now()
);

alter table public.vote_history alter column voter_tag set default '';
alter table public.vote_history alter column dns_label set default '';
alter table public.vote_history add column if not exists reason text;
-- The visitor's own words, when they picked "Something else".
alter table public.vote_history add column if not exists note text
  check (char_length(note) <= 80);
alter table public.vote_history add column if not exists author_name text;
-- Where the visitor was connected from, when that is another country.
alter table public.vote_history add column if not exists origin_code text;
alter table public.vote_history
  add column if not exists complaint_no bigint generated always as identity;

create index if not exists idx_vote_history_created_desc
  on public.vote_history (created_at desc);
create index if not exists idx_network_cooldowns_expires
  on public.network_cooldowns (expires_at);

alter table public.vote_history enable row level security;
alter table public.network_cooldowns enable row level security;

drop policy if exists "vote_history_public_read" on public.vote_history;
create policy "vote_history_public_read"
  on public.vote_history for select to anon, authenticated using (true);

-- All complaints per country and reason. Kept as running totals, because the
-- history only grows and everyone looks at these numbers all the time.
create table if not exists public.complaint_totals (
  country_code text not null,
  reason text not null,
  total bigint not null,
  primary key (country_code, reason)
);
alter table public.complaint_totals enable row level security;
insert into public.complaint_totals (country_code, reason, total)
  select country_code, coalesce(reason, ''), count(*) from public.vote_history
  where not exists (select 1 from public.complaint_totals)
  group by 1, 2;

-- ----------------------------------------------------------------------- war --

create table if not exists public.war_attacks (
  id bigint generated always as identity primary key,
  country_code text not null,
  target_code text not null check (target_code <> country_code),
  author_name text,
  -- Where the visitor was connected from, when that is another country.
  origin_code text,
  created_at timestamptz not null default now()
);
-- Made by somebody who attacks more often for holding the coin.
alter table public.war_attacks
  add column if not exists is_holder boolean not null default false;
create index if not exists idx_war_attacks_round
  on public.war_attacks (created_at) include (country_code, target_code);
alter table public.war_attacks enable row level security;

-- One row per finished hour that had a war.
create table if not exists public.rounds (
  round_start timestamptz primary key,
  country_code text not null,
  score bigint not null
);
alter table public.rounds enable row level security;

-- How much one network did this hour, so fresh browsers cannot fake a crowd.
create table if not exists public.network_rounds (
  network_key text not null,
  round_start timestamptz not null,
  total integer not null,
  primary key (network_key, round_start)
);
alter table public.network_rounds enable row level security;

-- Heartbeats. Unlogged: losing them in a crash costs nothing.
create unlogged table if not exists public.online_visitors (
  visitor_id text primary key,
  seen_at timestamptz not null default now()
);
alter table public.online_visitors enable row level security;

create or replace function public.touch_visitor(p_visitor_id text)
returns void
language plpgsql
set search_path = public
as $$
begin
  insert into online_visitors (visitor_id) values (p_visitor_id)
  on conflict (visitor_id) do update set seen_at = now();
  if random() < 0.005 then
    delete from online_visitors where seen_at < now() - interval '10 minutes';
  end if;
end;
$$;

-- Totals and score per country and hour. The score is the one in lib/war.ts.
create or replace function public.war_totals(p_from timestamptz, p_to timestamptz)
returns table (
  round_start timestamptz,
  country_code text,
  attacks bigint,
  hits bigint,
  score bigint,
  last_at timestamptz
)
language sql
stable
set search_path = public
as $$
  with pairs as materialized (
    select date_trunc('hour', m.created_at, 'UTC') as r, m.country_code as c,
      m.target_code as t, count(*) as n, max(m.created_at) as at
    from war_attacks m
    where m.created_at >= p_from and m.created_at < p_to
    group by 1, 2, 3
  ), sides as (
    select r, c, n as attacks, 0::bigint as hits, at from pairs
    union all
    select r, t, 0, n, null from pairs
  )
  select r, c, sum(attacks)::bigint, sum(hits)::bigint,
    greatest(0, 2 * sum(attacks) - sum(hits))::bigint, max(at)
  from sides group by r, c;
$$;

-- A week belongs to whoever won most of its hours; points only break ties.
-- The same as rankWeek in lib/rounds.ts.
create or replace function public.week_standings(p_week_start timestamptz)
returns table (country_code text, wins bigint, score bigint)
language sql
stable
set search_path = public
as $$
  select r.country_code, count(*), sum(r.score)::bigint
  from rounds r
  where r.round_start >= p_week_start
    and r.round_start < p_week_start + interval '7 days'
  group by r.country_code
  order by 2 desc, 3 desc, 1;
$$;

-- Everything on the globe in one answer, the same for every visitor.
create or replace function public.world_snapshot(
  p_round_start timestamptz,
  p_online_seconds integer
)
returns jsonb
language plpgsql
set search_path = public
as $$
declare
  v_week timestamptz := date_trunc('week', p_round_start, 'UTC');
begin
  -- Crown finished hours. The pause lets attacks made at the bell land.
  if now() >= p_round_start + interval '500 milliseconds' then
    insert into rounds (round_start, country_code, score)
    select distinct on (w.round_start) w.round_start, w.country_code, w.score
    from war_totals(
      coalesce(
        (select max(r.round_start) + interval '1 hour' from rounds r),
        '-infinity'::timestamptz),
      p_round_start) w
    where w.score > 0
    -- On a tie, whoever got there first.
    order by w.round_start, w.score desc, w.last_at, w.country_code
    on conflict do nothing;
  end if;

  return jsonb_build_object(
    'war', coalesce((
      select jsonb_object_agg(w.country_code, jsonb_build_object(
        'attacks', w.attacks, 'hits', w.hits))
      from war_totals(p_round_start, 'infinity') w), '{}'::jsonb),
    'attacks', coalesce((
      select jsonb_agg(to_jsonb(latest)) from (
        select * from war_attacks order by id desc limit 20
      ) latest), '[]'::jsonb),
    'winners', coalesce((
      select jsonb_agg(to_jsonb(won)) from (
        select * from rounds order by round_start desc limit 24
      ) won), '[]'::jsonb),
    'week', coalesce((
      select jsonb_agg(to_jsonb(w)) from week_standings(v_week) w), '[]'::jsonb),
    'last_week', (
      select to_jsonb(w) from week_standings(v_week - interval '7 days') w limit 1),
    'country_reasons', coalesce((
      select jsonb_object_agg(country_code, reasons) from (
        select country_code, jsonb_object_agg(reason, total) as reasons
        from complaint_totals group by country_code
      ) by_country), '{}'::jsonb),
    'recent', coalesce((
      select jsonb_agg(to_jsonb(latest)) from (
        select id, country_code, reason, note, author_name, origin_code, complaint_no, created_at
        from vote_history order by created_at desc limit 50
      ) latest), '[]'::jsonb),
    'online', (
      select count(*) from online_visitors
      where seen_at > now() - make_interval(secs => p_online_seconds))
  );
end;
$$;

-- Takes the visitor's turn, or says until when they have to wait. War and
-- complaints use their own keys, so neither spends the other's turn.
create or replace function public.take_turn(
  p_voter_key text,
  p_network_key text,
  p_country_code text,
  p_cooldown_seconds integer,
  p_network_limit integer
)
returns jsonb
language plpgsql
set search_path = public
as $$
declare
  v_expires timestamptz;
begin
  insert into network_cooldowns as c (voter_key, last_country_code, expires_at)
  values (p_voter_key, p_country_code, now() + make_interval(secs => p_cooldown_seconds))
  on conflict (voter_key) do update
    set last_country_code = excluded.last_country_code,
        expires_at = excluded.expires_at
    where c.expires_at <= now()
  returning expires_at into v_expires;
  if not found then
    select expires_at into v_expires
      from network_cooldowns where voter_key = p_voter_key;
    return jsonb_build_object('error', 'waiting', 'next_at', v_expires);
  end if;

  insert into network_rounds as n (network_key, round_start, total)
  values (p_network_key, date_trunc('hour', now(), 'UTC'), 1)
  on conflict (network_key, round_start) do update
    set total = n.total + 1 where n.total < p_network_limit;
  if not found then
    return jsonb_build_object('error', 'network', 'next_at', v_expires);
  end if;

  if random() < 0.001 then
    delete from network_cooldowns where expires_at < now() - interval '1 hour';
    delete from network_rounds where round_start < now() - interval '2 hours';
  end if;
  return jsonb_build_object('next_at', v_expires);
end;
$$;

create or replace function public.file_round_complaint(
  p_voter_key text,
  p_network_key text,
  p_country_code text,
  p_reason text,
  p_note text,
  p_author_name text,
  p_origin_code text,
  p_cooldown_seconds integer,
  p_network_limit integer
)
returns jsonb
language plpgsql
set search_path = public
as $$
declare
  v_turn jsonb := take_turn(p_voter_key, p_network_key, p_country_code,
    p_cooldown_seconds, p_network_limit);
  v_number bigint;
begin
  if v_turn ? 'error' then return v_turn; end if;
  insert into vote_history (country_code, reason, note, author_name, origin_code)
  values (p_country_code, p_reason, p_note, p_author_name, p_origin_code)
  returning complaint_no into v_number;
  insert into complaint_totals as t (country_code, reason, total)
  values (p_country_code, p_reason, 1)
  on conflict (country_code, reason) do update set total = t.total + 1;
  return v_turn || jsonb_build_object('number', v_number);
end;
$$;

-- Before holders it took one argument less; two versions would be ambiguous.
drop function if exists public.attack_country(
  text, text, text, text, text, text, integer, integer);
create or replace function public.attack_country(
  p_voter_key text,
  p_network_key text,
  p_country_code text,
  p_target_code text,
  p_author_name text,
  p_origin_code text,
  p_cooldown_seconds integer,
  p_network_limit integer,
  p_is_holder boolean default false
)
returns jsonb
language plpgsql
set search_path = public
as $$
declare
  v_turn jsonb := take_turn(p_voter_key, p_network_key, p_country_code,
    p_cooldown_seconds, p_network_limit);
  v_number bigint;
begin
  if v_turn ? 'error' then return v_turn; end if;
  insert into war_attacks
    (country_code, target_code, author_name, origin_code, is_holder)
  values
    (p_country_code, p_target_code, p_author_name, p_origin_code, p_is_holder)
  returning id into v_number;

  -- Attacks are only needed until their hour is crowned; `rounds` keeps the
  -- winners. A little at a time, but faster than new ones arrive.
  if random() < 0.01 then
    delete from war_attacks where id in (
      select id from war_attacks
      where created_at < least(
        now() - interval '1 day', (select max(round_start) from rounds))
      order by created_at limit 1000 for update skip locked);
  end if;
  return v_turn || jsonb_build_object('number', v_number);
end;
$$;

-- From earlier versions of this file. When updating a live site, drop these
-- only after the new version is running.
drop function if exists public.complaint_summary(timestamptz);
drop function if exists public.file_complaint(text, text, text, integer);
drop function if exists public.file_complaint(text, text, text, integer, text);
drop function if exists public.file_complaint(text, text, text, integer, text, text);

-- ----------------------------------------------------------------- nicknames --

-- One nickname per browser, one browser per nickname. Never publicly readable.
create table if not exists public.nicknames (
  name_key text primary key,
  name text not null check (char_length(name) between 2 and 20),
  owner_key text not null unique,
  network_key text not null,
  created_at timestamptz not null default now()
);
create index if not exists idx_nicknames_network
  on public.nicknames (network_key, created_at desc);
alter table public.nicknames enable row level security;

-- The wallet each player signed with, one player per wallet. Never publicly readable.
create table if not exists public.holders (
  owner_key text primary key,
  wallet text not null unique,
  tokens numeric not null,
  checked_at timestamptz not null default now()
);
alter table public.holders enable row level security;

create or replace function public.claim_nickname(
  p_name_key text,
  p_name text,
  p_owner_key text,
  p_network_key text,
  p_daily_limit integer
)
returns text
language plpgsql
set search_path = public
as $$
begin
  if exists (
    select 1 from nicknames
    where name_key = p_name_key and owner_key <> p_owner_key
  ) then
    return 'taken';
  end if;
  if not exists (select 1 from nicknames where owner_key = p_owner_key)
    and (
      select count(*) from nicknames
      where network_key = p_network_key
        and created_at > now() - interval '1 day'
    ) >= p_daily_limit then
    return 'limit';
  end if;

  insert into nicknames (name_key, name, owner_key, network_key)
  values (p_name_key, p_name, p_owner_key, p_network_key)
  on conflict (owner_key) do update
    set name_key = excluded.name_key, name = excluded.name;
  return 'ok';
exception
  -- Somebody else claimed it at the same instant.
  when unique_violation then return 'taken';
end;
$$;

-- ---------------------------------------------------------------------- chat --

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  seq bigint generated always as identity,
  author_name text not null,
  country_code text,
  body text not null check (char_length(body) between 1 and 200),
  hidden boolean not null default false,
  -- Set when a moderator restores a message, so reports cannot hide it again.
  reviewed boolean not null default false,
  created_at timestamptz not null default now()
);

-- Author keys live apart from the publicly readable table on purpose.
create table if not exists public.chat_message_authors (
  message_id uuid primary key references public.chat_messages (id) on delete cascade,
  author_key text not null
);

create table if not exists public.chat_authors (
  author_key text primary key,
  last_message_at timestamptz,
  banned boolean not null default false
);

create table if not exists public.chat_reports (
  message_id uuid not null references public.chat_messages (id) on delete cascade,
  reporter_key text not null,
  created_at timestamptz not null default now(),
  primary key (message_id, reporter_key)
);

create index if not exists idx_chat_messages_seq_desc
  on public.chat_messages (seq desc);
create index if not exists idx_chat_message_authors_key
  on public.chat_message_authors (author_key);

alter table public.chat_messages enable row level security;
alter table public.chat_message_authors enable row level security;
alter table public.chat_authors enable row level security;
alter table public.chat_reports enable row level security;

drop policy if exists "chat_messages_public_read" on public.chat_messages;
create policy "chat_messages_public_read"
  on public.chat_messages for select to anon, authenticated using (not hidden);

create or replace function public.post_chat_message(
  p_author_key text,
  p_author_name text,
  p_country_code text,
  p_body text,
  p_gap_seconds integer
)
returns jsonb
language plpgsql
set search_path = public
as $$
declare
  v_author chat_authors%rowtype;
  v_message chat_messages%rowtype;
begin
  insert into chat_authors (author_key) values (p_author_key)
  on conflict do nothing;
  select * into v_author from chat_authors
    where author_key = p_author_key for update;

  if v_author.banned then
    return jsonb_build_object('error', 'banned');
  end if;
  if v_author.last_message_at > now() - make_interval(secs => p_gap_seconds) then
    return jsonb_build_object('error', 'slow');
  end if;

  update chat_authors set last_message_at = now() where author_key = p_author_key;
  insert into chat_messages (author_name, country_code, body)
  values (p_author_name, p_country_code, p_body)
  returning * into v_message;
  insert into chat_message_authors values (v_message.id, p_author_key);

  -- Old messages go after a week, but the chat never looks empty.
  if random() < 0.02 then
    delete from chat_messages where id in (
      select id from chat_messages
      where created_at < now() - interval '7 days'
        and seq < (select min(seq) from (
          select seq from chat_messages where not hidden
          order by seq desc limit 60) shown)
      order by seq limit 500 for update skip locked);
  end if;

  return jsonb_build_object('message', to_jsonb(v_message));
end;
$$;

create or replace function public.report_chat_message(
  p_message_id uuid,
  p_reporter_key text,
  p_threshold integer
)
returns void
language plpgsql
set search_path = public
as $$
begin
  insert into chat_reports (message_id, reporter_key)
  select id, p_reporter_key from chat_messages where id = p_message_id
  on conflict do nothing;

  if (select count(*) from chat_reports where message_id = p_message_id)
    >= p_threshold then
    update chat_messages set hidden = true
      where id = p_message_id and not reviewed;
  end if;
end;
$$;

create or replace function public.moderate_chat_message(
  p_message_id uuid,
  p_action text
)
returns void
language plpgsql
set search_path = public
as $$
declare
  v_author_key text;
begin
  if p_action = 'hide' then
    update chat_messages set hidden = true where id = p_message_id;
  elsif p_action = 'restore' then
    update chat_messages set hidden = false, reviewed = true
      where id = p_message_id;
  elsif p_action in ('ban', 'unban') then
    select author_key into v_author_key
      from chat_message_authors where message_id = p_message_id;
    update chat_authors set banned = (p_action = 'ban')
      where author_key = v_author_key;
    if p_action = 'ban' then
      update chat_messages set hidden = true where id in (
        select message_id from chat_message_authors where author_key = v_author_key
      );
    end if;
  end if;
end;
$$;

create or replace function public.list_chat_for_moderation(p_limit integer)
returns jsonb
language sql
stable
set search_path = public
as $$
  select coalesce(jsonb_agg(to_jsonb(m) order by m.seq desc), '[]'::jsonb)
  from (
    select c.*,
      (select count(*) from chat_reports r where r.message_id = c.id) as reports,
      coalesce(a.banned, false) as banned
    from chat_messages c
    left join chat_message_authors ma on ma.message_id = c.id
    left join chat_authors a on a.author_key = ma.author_key
    order by c.seq desc
    limit p_limit
  ) m;
$$;

-- --------------------------------------------------- permissions & realtime --

-- Newer Supabase projects do not grant table access automatically, so spell it
-- out. Row level security above still decides which rows visitors can read.
grant usage on schema public to anon, authenticated, service_role;
revoke all on
  public.vote_history, public.network_cooldowns, public.chat_messages,
  public.chat_message_authors, public.chat_authors, public.chat_reports,
  public.nicknames, public.rounds, public.network_rounds, public.online_visitors,
  public.war_attacks, public.complaint_totals, public.holders
  from anon, authenticated;
grant select on public.vote_history, public.chat_messages to anon, authenticated;
grant select, insert, update, delete on
  public.vote_history, public.network_cooldowns, public.chat_messages,
  public.chat_message_authors, public.chat_authors, public.chat_reports,
  public.nicknames, public.rounds, public.network_rounds, public.online_visitors,
  public.war_attacks, public.complaint_totals, public.holders
  to service_role;

-- Only the server (service_role) may call these.
do $$
declare
  fn text;
begin
  foreach fn in array array[
    'touch_visitor(text)',
    'world_snapshot(timestamptz, integer)',
    'war_totals(timestamptz, timestamptz)',
    'week_standings(timestamptz)',
    'take_turn(text, text, text, integer, integer)',
    'attack_country(text, text, text, text, text, text, integer, integer, boolean)',
    'file_round_complaint(text, text, text, text, text, text, text, integer, integer)',
    'claim_nickname(text, text, text, text, integer)',
    'post_chat_message(text, text, text, text, integer)',
    'report_chat_message(uuid, text, integer)',
    'moderate_chat_message(uuid, text)',
    'list_chat_for_moderation(integer)'
  ] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', fn);
    execute format('grant execute on function public.%s to service_role', fn);
  end loop;
end $$;

do $$
declare
  tbl text;
begin
  foreach tbl in array array['chat_messages'] loop
    if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
      and not exists (
        select 1 from pg_publication_tables
        where pubname = 'supabase_realtime'
          and schemaname = 'public' and tablename = tbl
      ) then
      execute format('alter publication supabase_realtime add table public.%I', tbl);
    end if;
  end loop;
end $$;
