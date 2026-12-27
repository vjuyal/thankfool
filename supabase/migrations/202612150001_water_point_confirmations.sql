create table public.water_point_confirmations (
  id uuid primary key default gen_random_uuid(),
  water_point_id uuid not null references public.water_points(id) on delete cascade,
  confirmer_id uuid not null references public.users(id) on delete cascade,
  confirmed_at timestamptz not null default now(),
  confirmed_on date not null default ((now() at time zone 'utc')::date),
  constraint water_point_confirmations_one_per_day
    unique (water_point_id, confirmer_id, confirmed_on)
);

create index water_point_confirmations_point_time_idx
on public.water_point_confirmations (water_point_id, confirmed_at desc);

create index water_point_confirmations_confirmer_idx
on public.water_point_confirmations (confirmer_id, confirmed_at desc);

alter table public.water_point_confirmations enable row level security;

-- Confirmation identities stay private. Authenticated clients use the two
-- security-definer functions below rather than reading or writing this table.
revoke all on table public.water_point_confirmations
from public, anon, authenticated;

create or replace function public.confirm_water_point(
  water_point_id uuid,
  lat float8,
  lng float8
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := auth.uid();
  point_kind text;
  point_owner_id uuid;
  point_lat float8;
  point_lng float8;
  result_id uuid;
begin
  if caller_id is null then
    raise exception 'Authentication required';
  end if;

  select
    water_points.kind,
    water_points.owner_id,
    water_points.lat,
    water_points.lng
  into
    point_kind,
    point_owner_id,
    point_lat,
    point_lng
  from public.water_points
  where water_points.id = confirm_water_point.water_point_id;

  if not found then
    raise exception 'Water point not found';
  end if;

  if point_owner_id = caller_id then
    raise exception 'Owners cannot confirm their own water point';
  end if;

  if extensions.st_distance(
    extensions.st_setsrid(
      extensions.st_makepoint(point_lng, point_lat),
      4326
    )::extensions.geography,
    extensions.st_setsrid(
      extensions.st_makepoint(lng, lat),
      4326
    )::extensions.geography
  ) > 200 then
    raise exception 'You must be within 200 m to confirm this water point';
  end if;

  if point_kind = 'gate' and not exists (
    select 1
    from public.water_availability_asks as asks
    where asks.water_point_id = confirm_water_point.water_point_id
      and asks.asker_id = caller_id
      and asks.response in ('yes_now', 'ten_minutes', 'help_yourself')
      and asks.confirmed_until > now()
  ) then
    raise exception 'An active owner approval is required for this gate';
  end if;

  insert into public.water_point_confirmations (
    water_point_id,
    confirmer_id
  )
  values (
    confirm_water_point.water_point_id,
    caller_id
  )
  on conflict on constraint water_point_confirmations_one_per_day
  do update set confirmed_at = excluded.confirmed_at
  returning id into result_id;

  return result_id;
end;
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
    where extensions.st_dwithin(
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
    end as distance_m,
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

revoke all on function public.confirm_water_point(uuid, float8, float8)
from public, anon;
revoke all on function public.nearby_water_points_with_confirmations(float8, float8, float8)
from public, anon;

grant execute on function public.confirm_water_point(uuid, float8, float8)
to authenticated;
grant execute on function public.nearby_water_points_with_confirmations(float8, float8, float8)
to authenticated;

-- Intentionally no fixture confirmations: verification and counts must only
-- appear after real signed-in users confirm a point.
