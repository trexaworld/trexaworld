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

-- Weekly totals per country and per reason, aggregated in the database.
create or replace function public.complaint_summary(p_since timestamptz)
returns jsonb
language sql
stable
set search_path = public
as $$
  select jsonb_build_object(
    'scores', coalesce((
      select jsonb_object_agg(country_code, total) from (
        select country_code, count(*) as total
        from vote_history where created_at >= p_since group by country_code
      ) by_country), '{}'::jsonb),
    'reasons', coalesce((
      select jsonb_object_agg(reason, total) from (
        select reason, count(*) as total
        from vote_history
        where created_at >= p_since and reason is not null group by reason
      ) by_reason), '{}'::jsonb),
    'country_reasons', coalesce((
      select jsonb_object_agg(country_code, reasons) from (
        select country_code, jsonb_object_agg(reason, total) as reasons from (
          select country_code, reason, count(*) as total
          from vote_history
          where created_at >= p_since and reason is not null
          group by country_code, reason
        ) pairs group by country_code
      ) by_country_reason), '{}'::jsonb)
  );
$$;

-- Claims the cooldown slot and records the complaint in one transaction.
-- Shorter versions, from an earlier run of this file.
drop function if exists public.file_complaint(text, text, text, integer);
drop function if exists public.file_complaint(text, text, text, integer, text);
create or replace function public.file_complaint(
  p_voter_key text,
  p_country_code text,
  p_reason text,
  p_cooldown_seconds integer,
  p_note text default null,
  p_author_name text default null
)
returns jsonb
language plpgsql
set search_path = public
as $$
declare
  v_number bigint;
begin
  insert into network_cooldowns as c (voter_key, last_country_code, expires_at)
  values (p_voter_key, p_country_code, now() + make_interval(secs => p_cooldown_seconds))
  on conflict (voter_key) do update
    set last_country_code = excluded.last_country_code,
        expires_at = excluded.expires_at
    where c.expires_at <= now();

  if not found then
    return jsonb_build_object('ok', false);
  end if;

  insert into vote_history (country_code, reason, note, author_name)
  values (p_country_code, p_reason, p_note, p_author_name)
  returning complaint_no into v_number;

  return jsonb_build_object('ok', true, 'complaint_no', v_number);
end;
$$;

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
  public.nicknames
  from anon, authenticated;
grant select on public.vote_history, public.chat_messages to anon, authenticated;
grant select, insert, update, delete on
  public.vote_history, public.network_cooldowns, public.chat_messages,
  public.chat_message_authors, public.chat_authors, public.chat_reports,
  public.nicknames
  to service_role;

-- Only the server (service_role) may call these.
do $$
declare
  fn text;
begin
  foreach fn in array array[
    'complaint_summary(timestamptz)',
    'file_complaint(text, text, text, integer, text, text)',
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
  foreach tbl in array array['vote_history', 'chat_messages'] loop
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
