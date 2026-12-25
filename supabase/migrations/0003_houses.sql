-- The hub: houses, the people in them, and what they have won.
--
-- Run this after 0002_seen.sql, once, in the Supabase SQL editor (or with
-- `supabase db push`). It only adds things, and it is safe to run again.
-- Without it everything still works except signing in: rooms are for guests.
--
-- A house is one family. One person makes it with a name and a passphrase; the
-- TV stays signed in, and phones pick a face. There are no emails, birthdays
-- or photos here: a person is a nickname and the number of a drawn character.
--
-- The same rules as in 0001 apply: row level security on, no policies, and
-- only the server's secret key may call the functions.

create table if not exists public.hub_houses (
  id          text primary key,
  key         text not null unique,
  name        text not null,
  secret      text not null,
  created_at  timestamptz not null default now()
);

create table if not exists public.hub_profiles (
  id          text primary key,
  house_id    text not null references public.hub_houses (id) on delete cascade,
  name        text not null,
  avatar      integer not null default 0,
  created_at  timestamptz not null default now()
);
create index if not exists hub_profiles_house_idx on public.hub_profiles (house_id);

create table if not exists public.hub_sessions (
  token_hash  text primary key,
  house_id    text not null references public.hub_houses (id) on delete cascade,
  -- Null means signed in with the passphrase. So a person who is deleted takes their sign-ins along.
  profile_id  text references public.hub_profiles (id) on delete cascade,
  expires_at  timestamptz not null
);
create index if not exists hub_sessions_expires_idx on public.hub_sessions (expires_at);
create index if not exists hub_sessions_house_idx on public.hub_sessions (house_id);
create index if not exists hub_sessions_profile_idx on public.hub_sessions (profile_id);

create table if not exists public.hub_results (
  house_id   text not null references public.hub_houses (id) on delete cascade,
  night      text not null,
  no         integer not null,
  game_id    text not null,
  played_at  timestamptz not null,
  headline   text not null,
  primary key (house_id, night, no)
);
create index if not exists hub_results_recent_idx on public.hub_results (house_id, played_at desc);

-- One row per person per game.
create table if not exists public.hub_places (
  house_id    text not null,
  night       text not null,
  no          integer not null,
  seat        integer not null,
  profile_id  text references public.hub_profiles (id) on delete set null,
  name        text not null,
  place       integer not null,
  score       double precision,
  crowns      integer not null,
  primary key (house_id, night, no, seat),
  foreign key (house_id, night, no) references public.hub_results (house_id, night, no) on delete cascade
);
create index if not exists hub_places_profile_idx on public.hub_places (profile_id);

alter table public.hub_houses enable row level security;
alter table public.hub_profiles enable row level security;
alter table public.hub_sessions enable row level security;
alter table public.hub_results enable row level security;
alter table public.hub_places enable row level security;
revoke all on table public.hub_houses, public.hub_profiles, public.hub_sessions, public.hub_results, public.hub_places from anon, authenticated;
-- The functions run with the caller's rights. New Supabase projects don't give the server's key any by themselves.
grant select, insert, update, delete on table public.hub_houses, public.hub_profiles, public.hub_sessions, public.hub_results, public.hub_places to service_role;
grant select, insert, update, delete on table public.ti_rooms, public.ti_presence, public.ti_rate_limits, public.ti_seen to service_role;

-- Whether a bucket is used up, without adding to it.
create or replace function public.ti_rate_spent(p_bucket text, p_max integer)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (select 1 from public.ti_rate_limits rl where rl.bucket = p_bucket and rl.expires_at >= now() and rl.hits >= p_max);
$$;

create or replace function public.hub_house_create(p_id text, p_key text, p_name text, p_secret text)
returns boolean
language plpgsql
set search_path = ''
as $$
begin
  insert into public.hub_houses (id, key, name, secret) values (p_id, p_key, p_name, p_secret)
  on conflict do nothing;
  return found;
end;
$$;

create or replace function public.hub_house_find(p_key text, p_id text)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object('id', h.id, 'key', h.key, 'name', h.name, 'secret', h.secret)
  from public.hub_houses h
  where (p_key is not null and h.key = p_key) or (p_id is not null and h.id = p_id)
  limit 1;
$$;

-- A new passphrase. Every other device of the house is signed out.
create or replace function public.hub_house_secret(p_house text, p_secret text, p_keep text)
returns void
language plpgsql
set search_path = ''
as $$
begin
  update public.hub_houses set secret = p_secret where id = p_house;
  delete from public.hub_sessions where house_id = p_house and token_hash <> p_keep;
end;
$$;

-- The house and everything in it: people, sign-ins and results.
create or replace function public.hub_house_drop(p_house text)
returns void
language sql
set search_path = ''
as $$
  delete from public.hub_houses where id = p_house;
$$;

create or replace function public.hub_session_save(p_token_hash text, p_house text, p_profile text, p_ttl_seconds integer)
returns void
language sql
set search_path = ''
as $$
  insert into public.hub_sessions as s (token_hash, house_id, profile_id, expires_at)
  values (p_token_hash, p_house, p_profile, now() + make_interval(secs => p_ttl_seconds))
  on conflict (token_hash) do update
    set house_id = excluded.house_id, profile_id = excluded.profile_id, expires_at = excluded.expires_at;
$$;

create or replace function public.hub_session_find(p_token_hash text)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object('houseId', s.house_id, 'profileId', s.profile_id)
  from public.hub_sessions s
  where s.token_hash = p_token_hash and s.expires_at > now();
$$;

create or replace function public.hub_session_drop(p_token_hash text)
returns void
language sql
set search_path = ''
as $$
  delete from public.hub_sessions where token_hash = p_token_hash;
$$;

create or replace function public.hub_profiles(p_house text)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'avatar', p.avatar) order by p.created_at, p.id), '[]'::jsonb)
  from public.hub_profiles p
  where p.house_id = p_house;
$$;

create or replace function public.hub_profile_save(p_house text, p_id text, p_name text, p_avatar integer)
returns void
language sql
set search_path = ''
as $$
  insert into public.hub_profiles as p (id, house_id, name, avatar) values (p_id, p_house, p_name, p_avatar)
  on conflict (id) do update set name = excluded.name, avatar = excluded.avatar where p.house_id = excluded.house_id;
$$;

-- Takes somebody out for good: their sign-ins, their wins, and their name in what was played before.
create or replace function public.hub_profile_remove(p_house text, p_id text)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_name text;
begin
  select p.name into v_name from public.hub_profiles p where p.id = p_id and p.house_id = p_house;
  if not found then
    return;
  end if;
  update public.hub_results r set headline = 'A game with somebody who has left'
  where r.house_id = p_house and position(v_name in r.headline) > 0
    and exists (
      select 1 from public.hub_places pl
      where pl.house_id = r.house_id and pl.night = r.night and pl.no = r.no and pl.profile_id = p_id
    );
  update public.hub_places set name = 'Somebody' where house_id = p_house and profile_id = p_id;
  delete from public.hub_profiles where id = p_id and house_id = p_house;
end;
$$;

-- Writes down one finished game, once.
create or replace function public.hub_result_save(
  p_house text, p_night text, p_no integer, p_game text, p_at timestamptz, p_headline text, p_places jsonb)
returns void
language plpgsql
set search_path = ''
as $$
begin
  insert into public.hub_results (house_id, night, no, game_id, played_at, headline)
  values (p_house, p_night, p_no, p_game, p_at, p_headline)
  on conflict do nothing;
  if not found then
    return;
  end if;
  insert into public.hub_places (house_id, night, no, seat, profile_id, name, place, score, crowns)
  select p_house, p_night, p_no, x.seat::integer,
    (select p.id from public.hub_profiles p where p.id = x.item ->> 'profileId' and p.house_id = p_house),
    x.item ->> 'name', (x.item ->> 'place')::integer, (x.item ->> 'score')::double precision, (x.item ->> 'crowns')::integer
  from jsonb_array_elements(p_places) with ordinality as x (item, seat);
end;
$$;

-- Somebody who played as a guest is now one of the house: tonight's games are theirs too.
create or replace function public.hub_result_claim(p_house text, p_night text, p_name text, p_profile text)
returns void
language sql
set search_path = ''
as $$
  update public.hub_places set profile_id = p_profile
  where house_id = p_house and night = p_night and name = p_name and profile_id is null
    and exists (select 1 from public.hub_profiles p where p.id = p_profile and p.house_id = p_house);
$$;

create or replace function public.hub_records(p_house text)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'totals', coalesce((
      select jsonb_agg(jsonb_build_object(
        'profileId', t.profile_id, 'gameId', t.game_id, 'played', t.played, 'wins', t.wins, 'crowns', t.crowns, 'best', t.best, 'low', t.low))
      from (
        select pl.profile_id, r.game_id, count(*) as played, count(*) filter (where pl.place = 1) as wins,
          sum(pl.crowns) as crowns, max(pl.score) as best, min(pl.score) as low
        from public.hub_places pl
        join public.hub_results r on r.house_id = pl.house_id and r.night = pl.night and r.no = pl.no
        where pl.house_id = p_house and pl.profile_id is not null
        group by pl.profile_id, r.game_id
      ) t
    ), '[]'::jsonb),
    'recent', coalesce((
      select jsonb_agg(jsonb_build_object(
        'gameId', q.game_id, 'at', (extract(epoch from q.played_at) * 1000)::bigint, 'headline', q.headline, 'winners', q.winners) order by q.played_at desc)
      from (
        select r.game_id, r.played_at, r.headline,
          coalesce((select jsonb_agg(pl.name order by pl.seat) from public.hub_places pl
            where pl.house_id = r.house_id and pl.night = r.night and pl.no = r.no and pl.place = 1), '[]'::jsonb) as winners
        from public.hub_results r
        where r.house_id = p_house
        order by r.played_at desc
        limit 20
      ) q
    ), '[]'::jsonb)
  );
$$;

-- The daily cleanup also clears out sign-ins that have run out.
create or replace function public.ti_cleanup()
returns integer
language plpgsql
set search_path = ''
as $$
declare
  v_rooms integer;
begin
  delete from public.ti_rate_limits where expires_at < now();
  delete from public.hub_sessions where expires_at < now();
  delete from public.ti_rooms where expires_at <= now();
  get diagnostics v_rooms = row_count;
  return v_rooms;
end;
$$;

revoke all on function public.hub_house_create(text, text, text, text) from public, anon, authenticated;
revoke all on function public.ti_rate_spent(text, integer) from public, anon, authenticated;
revoke all on function public.hub_house_secret(text, text, text) from public, anon, authenticated;
revoke all on function public.hub_house_drop(text) from public, anon, authenticated;
revoke all on function public.hub_house_find(text, text) from public, anon, authenticated;
revoke all on function public.hub_session_save(text, text, text, integer) from public, anon, authenticated;
revoke all on function public.hub_session_find(text) from public, anon, authenticated;
revoke all on function public.hub_session_drop(text) from public, anon, authenticated;
revoke all on function public.hub_profiles(text) from public, anon, authenticated;
revoke all on function public.hub_profile_save(text, text, text, integer) from public, anon, authenticated;
revoke all on function public.hub_profile_remove(text, text) from public, anon, authenticated;
revoke all on function public.hub_result_save(text, text, integer, text, timestamptz, text, jsonb) from public, anon, authenticated;
revoke all on function public.hub_result_claim(text, text, text, text) from public, anon, authenticated;
revoke all on function public.hub_records(text) from public, anon, authenticated;

grant execute on function public.hub_house_create(text, text, text, text) to service_role;
grant execute on function public.ti_rate_spent(text, integer) to service_role;
grant execute on function public.hub_house_secret(text, text, text) to service_role;
grant execute on function public.hub_house_drop(text) to service_role;
grant execute on function public.hub_house_find(text, text) to service_role;
grant execute on function public.hub_session_save(text, text, text, integer) to service_role;
grant execute on function public.hub_session_find(text) to service_role;
grant execute on function public.hub_session_drop(text) to service_role;
grant execute on function public.hub_profiles(text) to service_role;
grant execute on function public.hub_profile_save(text, text, text, integer) to service_role;
grant execute on function public.hub_profile_remove(text, text) to service_role;
grant execute on function public.hub_result_save(text, text, integer, text, timestamptz, text, jsonb) to service_role;
grant execute on function public.hub_result_claim(text, text, text, text) to service_role;
grant execute on function public.hub_records(text) to service_role;
