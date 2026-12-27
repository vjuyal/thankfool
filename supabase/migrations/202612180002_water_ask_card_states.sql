alter table public.water_availability_asks
add column if not exists quiet_hours boolean not null default false;

drop function if exists public.ask_water_availability(uuid, integer);

create function public.ask_water_availability(
  water_point_id uuid,
  distance_m integer default null,
  quiet_hours boolean default false
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  caller_id uuid := auth.uid();
  gate_owner_id uuid;
  open_ask_id uuid;
  open_water_point_id uuid;
  result_id uuid;
begin
  if caller_id is null then
    raise exception 'Authentication required';
  end if;

  select water_points.owner_id into gate_owner_id
  from public.water_points
  where water_points.id = ask_water_availability.water_point_id
    and water_points.kind = 'gate';

  if gate_owner_id is null then
    raise exception 'Gate not found';
  end if;
  if gate_owner_id = caller_id then
    raise exception 'Owners cannot ask their own gate';
  end if;
  if public.is_blocked_with(gate_owner_id) then
    raise exception 'This water point is unavailable';
  end if;

  -- The ask RPC is the only client write path. Serialize per asker so two taps
  -- on different gates cannot create two live asks concurrently.
  perform pg_advisory_xact_lock(hashtextextended(caller_id::text, 0));

  delete from public.water_availability_asks
  where water_availability_asks.asker_id = caller_id
    and water_availability_asks.response is null
    and water_availability_asks.asked_at <= now() - interval '20 minutes';

  select asks.id, asks.water_point_id
  into open_ask_id, open_water_point_id
  from public.water_availability_asks as asks
  where asks.asker_id = caller_id
    and asks.response is null
    and asks.asked_at > now() - interval '20 minutes'
  order by asks.asked_at desc
  limit 1;

  if open_ask_id is not null then
    if open_water_point_id = ask_water_availability.water_point_id then
      update public.water_availability_asks
      set distance_m = coalesce(
        case
          when ask_water_availability.distance_m is null then null
          else greatest(0, least(3000, ask_water_availability.distance_m))
        end,
        water_availability_asks.distance_m
      )
      where id = open_ask_id;
      return open_ask_id;
    end if;
    raise exception 'One water ask is already open';
  end if;

  insert into public.water_availability_asks (
    water_point_id,
    asker_id,
    distance_m,
    quiet_hours
  )
  values (
    ask_water_availability.water_point_id,
    caller_id,
    case
      when ask_water_availability.distance_m is null then null
      else greatest(0, least(3000, ask_water_availability.distance_m))
    end,
    ask_water_availability.quiet_hours
  )
  returning id into result_id;

  return result_id;
end;
$$;

revoke all on function public.ask_water_availability(uuid, integer, boolean)
from public, anon;
grant execute on function public.ask_water_availability(uuid, integer, boolean)
to authenticated;

drop function if exists public.get_viewer_open_water_ask();

create function public.get_viewer_open_water_ask()
returns table (
  id uuid,
  water_point_id uuid,
  asked_at timestamptz,
  quiet_hours boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select asks.id, asks.water_point_id, asks.asked_at, asks.quiet_hours
  from public.water_availability_asks as asks
  where asks.asker_id = auth.uid()
    and asks.response is null
    and asks.asked_at > now() - interval '20 minutes'
  order by asks.asked_at desc
  limit 1;
$$;

revoke all on function public.get_viewer_open_water_ask() from public, anon;
grant execute on function public.get_viewer_open_water_ask() to authenticated;

drop function if exists public.get_pending_water_availability_asks();

create function public.get_pending_water_availability_asks()
returns table (
  id uuid,
  water_point_id uuid,
  gate_name text,
  asker_id uuid,
  asker_first_name text,
  asked_at timestamptz,
  distance_m integer,
  quiet_hours boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    asks.id,
    asks.water_point_id,
    water_points.name,
    asks.asker_id,
    users.first_name,
    asks.asked_at,
    asks.distance_m,
    asks.quiet_hours
  from public.water_availability_asks as asks
  join public.water_points on water_points.id = asks.water_point_id
  join public.users as users on users.id = asks.asker_id
  where water_points.owner_id = auth.uid()
    and water_points.kind = 'gate'
    and asks.response is null
    and asks.asked_at > now() - interval '20 minutes'
    and not public.is_blocked_with(asks.asker_id)
  order by asks.asked_at desc;
$$;

revoke all on function public.get_pending_water_availability_asks() from public, anon;
grant execute on function public.get_pending_water_availability_asks() to authenticated;

drop function if exists public.get_water_gate_state(uuid);

create function public.get_water_gate_state(water_point_id uuid)
returns table (
  is_owner boolean,
  active_response text,
  active_confirmed_until timestamptz,
  viewer_ask_id uuid,
  viewer_response text,
  viewer_asked_at timestamptz,
  viewer_answered_at timestamptz,
  viewer_confirmed_until timestamptz,
  viewer_quiet_hours boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    water_points.owner_id = auth.uid(),
    active.response,
    active.confirmed_until,
    viewer.id,
    viewer.response,
    viewer.asked_at,
    viewer.answered_at,
    viewer.confirmed_until,
    viewer.quiet_hours
  from public.water_points
  left join lateral (
    select asks.response, asks.confirmed_until
    from public.water_availability_asks as asks
    where asks.water_point_id = water_points.id
      and asks.response in ('yes_now', 'ten_minutes', 'help_yourself')
      and asks.confirmed_until > now()
      and not public.is_blocked_with(asks.asker_id)
    order by asks.answered_at desc
    limit 1
  ) as active on true
  left join lateral (
    select
      asks.id,
      asks.response,
      asks.asked_at,
      asks.answered_at,
      asks.confirmed_until,
      asks.quiet_hours
    from public.water_availability_asks as asks
    where asks.water_point_id = water_points.id
      and asks.asker_id = auth.uid()
    order by asks.asked_at desc
    limit 1
  ) as viewer on true
  where water_points.id = get_water_gate_state.water_point_id
    and water_points.kind = 'gate'
    and (
      water_points.owner_id = auth.uid()
      or not public.is_blocked_with(water_points.owner_id)
    );
$$;

revoke all on function public.get_water_gate_state(uuid) from public, anon;
grant execute on function public.get_water_gate_state(uuid) to authenticated;

notify pgrst, 'reload schema';
