-- Trust Issues: remember what has been played, so shows don't repeat questions.
--
-- Run this after 0001_init.sql, once, in the Supabase SQL editor (or with
-- `supabase db push`). It only adds things, and it is safe to run again.
--
-- One row per question, deck or box (its id in content/packs), plus one per
-- game ("game:doors"). It holds no names, no answers and nothing about who
-- played. The same rules as in 0001 apply: no policies, and only the server's
-- secret key may call the functions.

create table if not exists public.ti_seen (
  id       text primary key,
  last_at  timestamptz not null default now(),
  times    integer not null default 1
);

alter table public.ti_seen enable row level security;
revoke all on table public.ti_seen from anon, authenticated;

-- Everything that has ever been played, with when it last was (epoch ms).
create or replace function public.ti_seen_list()
returns jsonb
language sql
stable
set search_path = ''
as $$
  select coalesce(jsonb_object_agg(s.id, (extract(epoch from s.last_at) * 1000)::bigint), '{}'::jsonb)
  from public.ti_seen s;
$$;

-- Note that these are being played now.
create or replace function public.ti_seen_mark(p_ids text[])
returns void
language sql
set search_path = ''
as $$
  insert into public.ti_seen as s (id)
  select distinct left(x, 80) from unnest(p_ids[1:40]) as x where x <> ''
  on conflict (id) do update set last_at = now(), times = s.times + 1;
$$;

revoke all on function public.ti_seen_list() from public, anon, authenticated;
revoke all on function public.ti_seen_mark(text[]) from public, anon, authenticated;
grant execute on function public.ti_seen_list() to service_role;
grant execute on function public.ti_seen_mark(text[]) to service_role;
