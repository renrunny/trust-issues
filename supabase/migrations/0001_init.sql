-- Trust Issues: room storage for Supabase Postgres.
--
-- Run this once in the Supabase SQL editor (or with `supabase db push`).
-- It is safe to run again: every statement is idempotent.
--
-- Security model
--   * Row level security is ON for every table and there are NO policies, so
--     the browser-safe (publishable / anon) key cannot read or write anything.
--   * The app's server uses the secret (service role) key and talks to the
--     database only through the functions below.

create table if not exists public.ti_rooms (
  code        text primary key,
  state       jsonb not null,
  version     integer not null default 1,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  expires_at  timestamptz not null
);
create index if not exists ti_rooms_expires_idx on public.ti_rooms (expires_at);

create table if not exists public.ti_presence (
  code     text not null references public.ti_rooms (code) on delete cascade,
  who      text not null,
  seen_at  timestamptz not null default now(),
  primary key (code, who)
);

create table if not exists public.ti_rate_limits (
  bucket      text primary key,
  hits        integer not null,
  expires_at  timestamptz not null
);
create index if not exists ti_rate_limits_expires_idx on public.ti_rate_limits (expires_at);

alter table public.ti_rooms enable row level security;
alter table public.ti_presence enable row level security;
alter table public.ti_rate_limits enable row level security;

revoke all on table public.ti_rooms, public.ti_presence, public.ti_rate_limits from anon, authenticated;

-- Create a room. Returns false if the code belongs to a room that is still live.
create or replace function public.ti_room_create(p_code text, p_state jsonb, p_ttl_seconds integer)
returns boolean
language plpgsql
set search_path = ''
as $$
begin
  delete from public.ti_rooms where code = p_code and expires_at <= now();
  insert into public.ti_rooms (code, state, expires_at)
  values (p_code, p_state, now() + make_interval(secs => p_ttl_seconds))
  on conflict (code) do nothing;
  return found;
end;
$$;

-- Load a room, and in the same round trip mark one seat as "seen now".
-- The seat is only marked if the caller proves it owns the seat: p_token_hash
-- must equal the hash stored for that player (or for the host).
create or replace function public.ti_room_fetch(p_code text, p_who text default null, p_token_hash text default null)
returns table (state jsonb, version integer, presence jsonb, server_now bigint)
language plpgsql
set search_path = ''
as $$
begin
  if p_who is not null and p_token_hash is not null then
    insert into public.ti_presence (code, who, seen_at)
    select r.code, p_who, now()
    from public.ti_rooms r
    where r.code = p_code
      and r.expires_at > now()
      and (
        (p_who = 'host' and r.state ->> 'hostHash' = p_token_hash)
        or exists (
          select 1
          from jsonb_array_elements(r.state -> 'players') as pl
          where pl ->> 'id' = p_who and pl ->> 'tokenHash' = p_token_hash
        )
      )
    on conflict (code, who) do update set seen_at = excluded.seen_at;
  end if;

  return query
  select
    r.state,
    r.version,
    coalesce(
      (
        select jsonb_object_agg(p.who, (extract(epoch from p.seen_at) * 1000)::bigint)
        from public.ti_presence p
        where p.code = r.code
      ),
      '{}'::jsonb
    ),
    (extract(epoch from now()) * 1000)::bigint
  from public.ti_rooms r
  where r.code = p_code and r.expires_at > now();
end;
$$;

-- Compare-and-swap save. Succeeds only if the room is still at p_version.
create or replace function public.ti_room_cas(p_code text, p_version integer, p_state jsonb, p_ttl_seconds integer)
returns boolean
language plpgsql
set search_path = ''
as $$
begin
  update public.ti_rooms
  set state = p_state,
      version = version + 1,
      updated_at = now(),
      expires_at = now() + make_interval(secs => p_ttl_seconds)
  where code = p_code and version = p_version and expires_at > now();
  return found;
end;
$$;

-- Fixed-window rate limiter. Returns false once a bucket exceeds p_max hits.
create or replace function public.ti_rate_limit(p_bucket text, p_max integer, p_window_seconds integer)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_hits integer;
begin
  insert into public.ti_rate_limits as rl (bucket, hits, expires_at)
  values (p_bucket, 1, now() + make_interval(secs => p_window_seconds))
  on conflict (bucket) do update
    set hits = case when rl.expires_at < now() then 1 else rl.hits + 1 end,
        expires_at = case
          when rl.expires_at < now() then now() + make_interval(secs => p_window_seconds)
          else rl.expires_at
        end
  returning rl.hits into v_hits;
  return v_hits <= p_max;
end;
$$;

-- Delete expired rooms (presence rows go with them) and stale counters.
create or replace function public.ti_cleanup()
returns integer
language plpgsql
set search_path = ''
as $$
declare
  v_rooms integer;
begin
  delete from public.ti_rate_limits where expires_at < now();
  delete from public.ti_rooms where expires_at <= now();
  get diagnostics v_rooms = row_count;
  return v_rooms;
end;
$$;

-- Only the server (service role) may call these.
revoke all on function public.ti_room_create(text, jsonb, integer) from public, anon, authenticated;
revoke all on function public.ti_room_fetch(text, text, text) from public, anon, authenticated;
revoke all on function public.ti_room_cas(text, integer, jsonb, integer) from public, anon, authenticated;
revoke all on function public.ti_rate_limit(text, integer, integer) from public, anon, authenticated;
revoke all on function public.ti_cleanup() from public, anon, authenticated;

grant execute on function public.ti_room_create(text, jsonb, integer) to service_role;
grant execute on function public.ti_room_fetch(text, text, text) to service_role;
grant execute on function public.ti_room_cas(text, integer, jsonb, integer) to service_role;
grant execute on function public.ti_rate_limit(text, integer, integer) to service_role;
grant execute on function public.ti_cleanup() to service_role;
