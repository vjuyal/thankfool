alter table public.posts
add column if not exists location extensions.geography(Point, 4326);

create index if not exists posts_location_idx
on public.posts
using gist (location);

-- A table-wide SELECT grant would also expose location, so replace it with
-- explicit grants for the client-safe columns only.
revoke select on table public.posts from authenticated;
revoke select (location) on table public.posts from public, anon, authenticated;
grant select (
  id,
  user_id,
  kind,
  category,
  note,
  photo_url,
  status,
  expires_at,
  created_at
) on table public.posts to authenticated;

create or replace function public.nearby_posts(
  lat float8,
  lng float8,
  radius_km float8 default 3
)
returns table (
  id uuid,
  user_id uuid,
  kind text,
  category text,
  note text,
  photo_url text,
  status text,
  expires_at timestamptz,
  created_at timestamptz,
  first_name text,
  give_count integer,
  distance_m integer
)
language sql
stable
strict
security definer
set search_path = ''
as $$
  with origin as (
    select extensions.st_setsrid(
      extensions.st_makepoint(lng, lat),
      4326
    )::extensions.geography as point
  ),
  matches as (
    select
      p.id,
      p.user_id,
      p.kind,
      p.category,
      p.note,
      p.photo_url,
      p.status,
      p.expires_at,
      p.created_at,
      u.first_name,
      extensions.st_distance(p.location, origin.point) as raw_distance_m
    from public.posts as p
    join public.users as u on u.id = p.user_id
    cross join origin
    where p.status = 'open'
      and p.expires_at > now()
      and p.location is not null
      and extensions.st_dwithin(
        p.location,
        origin.point,
        greatest(radius_km, 0) * 1000
      )
  )
  select
    matches.id,
    matches.user_id,
    matches.kind,
    matches.category,
    matches.note,
    matches.photo_url,
    matches.status,
    matches.expires_at,
    matches.created_at,
    matches.first_name,
    (
      select count(*)::integer
      from public.posts as gives
      where gives.user_id = matches.user_id
        and gives.kind = 'give'
    ) as give_count,
    case
      when matches.raw_distance_m < 1000
        then (floor(matches.raw_distance_m / 50) * 50)::integer
      else (floor(matches.raw_distance_m / 100) * 100)::integer
    end as distance_m
  from matches
  order by matches.raw_distance_m, matches.created_at desc;
$$;

revoke all on function public.nearby_posts(float8, float8, float8) from public;
revoke all on function public.nearby_posts(float8, float8, float8) from anon;
grant execute on function public.nearby_posts(float8, float8, float8) to authenticated;
