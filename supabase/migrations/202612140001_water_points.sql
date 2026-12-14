create table public.water_points (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.users(id),
  name text not null check (char_length(name) between 1 and 100),
  kind text not null default 'place' check (kind = 'place'),
  lat float8 not null check (lat between -90 and 90),
  lng float8 not null check (lng between -180 and 180),
  water_types text[] not null check (
    cardinality(water_types) between 1 and 3
    and water_types <@ array['bottled', 'filtered', 'tap']::text[]
  ),
  opens_at time not null,
  closes_at time not null,
  owner_notes text[] not null check (
    cardinality(owner_notes) between 1 and 4
    and array_position(owner_notes, '') is null
  ),
  created_at timestamptz not null default now()
);

alter table public.water_points enable row level security;

create policy "Signed-in users read water points"
on public.water_points for select
to authenticated
using (true);

create policy "Owners create water points"
on public.water_points for insert
to authenticated
with check (owner_id = (select auth.uid()));

create policy "Owners update water points"
on public.water_points for update
to authenticated
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));

create policy "Owners delete water points"
on public.water_points for delete
to authenticated
using (owner_id = (select auth.uid()));

revoke all on table public.water_points from anon;
grant select, insert, update, delete on table public.water_points to authenticated;

create or replace function public.nearby_water_points(
  lat float8,
  lng float8,
  radius_km float8 default 3
)
returns table (
  id uuid,
  name text,
  kind text,
  lat float8,
  lng float8,
  water_types text[],
  opens_at time,
  closes_at time,
  owner_notes text[],
  created_at timestamptz,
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
      water_points.*,
      extensions.st_distance(
        extensions.st_setsrid(
          extensions.st_makepoint(water_points.lng, water_points.lat),
          4326
        )::extensions.geography,
        origin.point
      ) as raw_distance_m
    from public.water_points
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
    end
  from matches
  order by matches.raw_distance_m, matches.created_at;
$$;

revoke all on function public.nearby_water_points(float8, float8, float8)
from public, anon;
grant execute on function public.nearby_water_points(float8, float8, float8)
to authenticated;

-- Development fixtures are created only when the named test owner exists.
insert into public.water_points (
  id,
  owner_id,
  name,
  kind,
  lat,
  lng,
  water_types,
  opens_at,
  closes_at,
  owner_notes
)
select
  fixture.id,
  auth_user.id,
  fixture.name,
  'place',
  fixture.lat,
  fixture.lng,
  fixture.water_types,
  fixture.opens_at,
  fixture.closes_at,
  fixture.owner_notes
from auth.users as auth_user
cross join (
  values
    (
      '30000000-0000-0000-0000-000000000001'::uuid,
      'Market Street Pantry'::text,
      37.3378::float8,
      -121.8854::float8,
      array['bottled', 'filtered']::text[],
      '08:00'::time,
      '18:00'::time,
      array[
        'Use the side entrance on Market Street.',
        'Filtered refill tap is beside the front desk.',
        'Bottled water is on the lower shelf.',
        'Please take only what you need.'
      ]::text[]
    ),
    (
      '30000000-0000-0000-0000-000000000002'::uuid,
      'Guadalupe Welcome Desk'::text,
      37.3348::float8,
      -121.8922::float8,
      array['tap']::text[],
      '09:00'::time,
      '17:00'::time,
      array[
        'The tap is inside the lobby.',
        'Bring your own bottle.',
        'Ask the welcome desk if the lobby door is closed.'
      ]::text[]
    ),
    (
      '30000000-0000-0000-0000-000000000003'::uuid,
      'Northside Community Library'::text,
      37.3444::float8,
      -121.8896::float8,
      array['filtered']::text[],
      '10:00'::time,
      '20:00'::time,
      array[
        'Refill station is past the main desk.',
        'Any reusable bottle is welcome.',
        'Keep the walkway clear.',
        'Station follows library opening hours.'
      ]::text[]
    )
) as fixture(
  id,
  name,
  lat,
  lng,
  water_types,
  opens_at,
  closes_at,
  owner_notes
)
where auth_user.email = 'test1@thankfool.test'
on conflict (id) do update set
  owner_id = excluded.owner_id,
  name = excluded.name,
  kind = excluded.kind,
  lat = excluded.lat,
  lng = excluded.lng,
  water_types = excluded.water_types,
  opens_at = excluded.opens_at,
  closes_at = excluded.closes_at,
  owner_notes = excluded.owner_notes;
