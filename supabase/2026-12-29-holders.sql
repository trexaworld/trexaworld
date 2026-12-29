-- Holders attack faster. Adds one table, one column and one argument; changes no data.
begin;
alter table public.war_attacks
  add column if not exists is_holder boolean not null default false;

create table if not exists public.holders (
  owner_key text primary key,
  wallet text not null unique,
  tokens numeric not null,
  checked_at timestamptz not null default now()
);
alter table public.holders enable row level security;
revoke all on public.holders from anon, authenticated;
grant select, insert, update, delete on public.holders to service_role;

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
revoke all on function public.attack_country(text, text, text, text, text, text, integer, integer, boolean) from public, anon, authenticated;
grant execute on function public.attack_country(text, text, text, text, text, text, integer, integer, boolean) to service_role;
commit;
notify pgrst, 'reload schema';
