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
      posts.id,
      posts.user_id,
      posts.kind,
      posts.category,
      posts.note,
      posts.photo_url,
      posts.status,
      posts.expires_at,
      posts.created_at,
      users.first_name,
      extensions.st_distance(posts.location, origin.point) as raw_distance_m
    from public.posts
    join public.users on users.id = posts.user_id
    cross join origin
    where posts.status = 'open'
      and posts.expires_at > now()
      and posts.location is not null
      and posts.user_id <> auth.uid()
      and not public.is_blocked_with(posts.user_id)
      and extensions.st_dwithin(
        posts.location,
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
    ),
    case
      when matches.raw_distance_m < 1000
        then (floor(matches.raw_distance_m / 50) * 50)::integer
      else (floor(matches.raw_distance_m / 100) * 100)::integer
    end
  from matches
  order by matches.raw_distance_m, matches.created_at desc;
$$;

create or replace function public.nearby_water_points_with_confirmations(
  lat float8,
  lng float8,
  radius_km float8 default 3
)
returns table (
  id uuid,
  owner_id uuid,
  owner_first_name text,
  name text,
  kind text,
  lat float8,
  lng float8,
  water_types text[],
  opens_at time,
  closes_at time,
  owner_notes text[],
  created_at timestamptz,
  distance_m integer,
  last_confirmed_at timestamptz,
  confirmation_count_month integer,
  distinct_confirmers_90d integer,
  verified boolean,
  viewer_confirmed boolean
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
      water_points.*,
      users.first_name as owner_first_name,
      extensions.st_distance(
        extensions.st_setsrid(
          extensions.st_makepoint(water_points.lng, water_points.lat),
          4326
        )::extensions.geography,
        origin.point
      ) as raw_distance_m
    from public.water_points
    join public.users on users.id = water_points.owner_id
    cross join origin
    where water_points.owner_id <> auth.uid()
      and not public.is_blocked_with(water_points.owner_id)
      and extensions.st_dwithin(
        extensions.st_setsrid(
          extensions.st_makepoint(water_points.lng, water_points.lat),
          4326
        )::extensions.geography,
        origin.point,
        greatest(radius_km, 0) * 1000
      )
  )
  select
    matches.id,
    matches.owner_id,
    matches.owner_first_name,
    matches.name,
    matches.kind,
    matches.lat,
    matches.lng,
    matches.water_types,
    matches.opens_at,
    matches.closes_at,
    matches.owner_notes,
    matches.created_at,
    case
      when matches.raw_distance_m < 1000
        then (floor(matches.raw_distance_m / 50) * 50)::integer
      else (floor(matches.raw_distance_m / 100) * 100)::integer
    end,
    confirmation_stats.last_confirmed_at,
    coalesce(confirmation_stats.confirmation_count_month, 0)::integer,
    coalesce(confirmation_stats.distinct_confirmers_90d, 0)::integer,
    coalesce(confirmation_stats.distinct_confirmers_90d, 0) >= 2,
    coalesce(confirmation_stats.viewer_confirmed, false)
  from matches
  left join lateral (
    select
      max(confirmations.confirmed_at) as last_confirmed_at,
      count(*) filter (
        where confirmations.confirmed_at >= date_trunc('month', now())
      ) as confirmation_count_month,
      count(distinct confirmations.confirmer_id) filter (
        where confirmations.confirmed_at >= now() - interval '90 days'
      ) as distinct_confirmers_90d,
      bool_or(confirmations.confirmer_id = auth.uid()) as viewer_confirmed
    from public.water_point_confirmations as confirmations
    where confirmations.water_point_id = matches.id
  ) as confirmation_stats on true
  order by matches.raw_distance_m, matches.created_at;
$$;

revoke all on function public.nearby_posts(float8, float8, float8)
from public, anon;
grant execute on function public.nearby_posts(float8, float8, float8)
to authenticated;

revoke all on function public.nearby_water_points_with_confirmations(
  float8,
  float8,
  float8
) from public, anon;
grant execute on function public.nearby_water_points_with_confirmations(
  float8,
  float8,
  float8
) to authenticated;

notify pgrst, 'reload schema';
