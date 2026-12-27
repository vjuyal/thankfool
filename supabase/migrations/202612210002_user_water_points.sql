alter table public.water_points
add column if not exists location extensions.geography(Point, 4326);

update public.water_points
set location = extensions.st_setsrid(
  extensions.st_makepoint(lng, lat),
  4326
)::extensions.geography
where location is null;

alter table public.water_points
alter column location set not null;

alter table public.water_points
drop constraint if exists water_points_kind_hours_check;

alter table public.water_points
add constraint water_points_kind_hours_check
check (
  (
    kind = 'place'
    and (
      (opens_at is not null and closes_at is not null)
      or (opens_at is null and closes_at is null)
    )
  )
  or (kind = 'gate' and opens_at is null and closes_at is null)
);

alter table public.water_points
drop constraint if exists water_points_owner_notes_check;

alter table public.water_points
add constraint water_points_owner_notes_check
check (
  cardinality(owner_notes) between 0 and 4
  and array_position(owner_notes, '') is null
);

create or replace function public.sync_water_point_location()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.location := extensions.st_setsrid(
    extensions.st_makepoint(new.lng, new.lat),
    4326
  )::extensions.geography;
  return new;
end;
$$;

drop trigger if exists sync_water_point_location on public.water_points;
create trigger sync_water_point_location
before insert or update of lat, lng on public.water_points
for each row execute function public.sync_water_point_location();

create or replace function public.create_water_point(
  point_name text,
  point_kind text,
  latitude float8,
  longitude float8,
  selected_water_types text[],
  point_opens_at time default null,
  point_closes_at time default null,
  point_owner_notes text[] default array[]::text[]
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := auth.uid();
  result_id uuid;
begin
  if caller_id is null then
    raise exception 'Authentication required';
  end if;

  insert into public.water_points (
    owner_id,
    name,
    kind,
    lat,
    lng,
    location,
    water_types,
    opens_at,
    closes_at,
    owner_notes
  )
  values (
    caller_id,
    btrim(point_name),
    point_kind,
    latitude,
    longitude,
    extensions.st_setsrid(
      extensions.st_makepoint(longitude, latitude),
      4326
    )::extensions.geography,
    selected_water_types,
    point_opens_at,
    point_closes_at,
    coalesce(point_owner_notes, array[]::text[])
  )
  returning id into result_id;

  return result_id;
end;
$$;

revoke all on function public.create_water_point(
  text,
  text,
  float8,
  float8,
  text[],
  time,
  time,
  text[]
) from public, anon;
grant execute on function public.create_water_point(
  text,
  text,
  float8,
  float8,
  text[],
  time,
  time,
  text[]
) to authenticated;

notify pgrst, 'reload schema';
