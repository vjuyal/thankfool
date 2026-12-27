alter table public.water_availability_asks
add column if not exists distance_m integer
check (distance_m is null or distance_m between 0 and 3000);

drop function if exists public.ask_water_availability(uuid);

create function public.ask_water_availability(
  water_point_id uuid,
  distance_m integer default null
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

  delete from public.water_availability_asks
  where water_availability_asks.water_point_id = ask_water_availability.water_point_id
    and water_availability_asks.asker_id = caller_id
    and water_availability_asks.response is null
    and water_availability_asks.asked_at <= now() - interval '20 minutes';

  insert into public.water_availability_asks as existing (
    water_point_id,
    asker_id,
    distance_m
  )
  values (
    ask_water_availability.water_point_id,
    caller_id,
    case
      when ask_water_availability.distance_m is null then null
      else greatest(0, least(3000, ask_water_availability.distance_m))
    end
  )
  on conflict (water_point_id, asker_id) where response is null
  do update set distance_m = coalesce(excluded.distance_m, existing.distance_m)
  returning id into result_id;

  return result_id;
end;
$$;

revoke all on function public.ask_water_availability(uuid, integer) from public, anon;
grant execute on function public.ask_water_availability(uuid, integer) to authenticated;

create or replace function public.answer_water_availability(
  ask_id uuid,
  answer text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := auth.uid();
  gate_owner_id uuid;
  target_asker_id uuid;
  existing_response text;
  request_time timestamptz;
begin
  if caller_id is null then
    raise exception 'Authentication required';
  end if;
  if answer not in ('yes_now', 'ten_minutes', 'help_yourself', 'not_now') then
    raise exception 'Invalid answer';
  end if;

  select water_points.owner_id, asks.asker_id, asks.response, asks.asked_at
  into gate_owner_id, target_asker_id, existing_response, request_time
  from public.water_availability_asks as asks
  join public.water_points on water_points.id = asks.water_point_id
  where asks.id = answer_water_availability.ask_id;

  if gate_owner_id is null then
    raise exception 'Ask not found';
  end if;
  if gate_owner_id <> caller_id then
    raise exception 'Only the gate owner can answer';
  end if;
  if public.is_blocked_with(target_asker_id) then
    raise exception 'This ask is unavailable';
  end if;
  if existing_response is not null then
    raise exception 'Ask already answered';
  end if;
  if request_time <= now() - interval '20 minutes' then
    raise exception 'Ask expired';
  end if;

  update public.water_availability_asks
  set
    response = answer_water_availability.answer,
    answered_at = now(),
    confirmed_until = case
      when answer_water_availability.answer in (
        'yes_now', 'ten_minutes', 'help_yourself'
      ) then now() + interval '4 hours'
      else null
    end
  where id = answer_water_availability.ask_id;
end;
$$;

drop function if exists public.get_pending_water_availability_asks();

create function public.get_pending_water_availability_asks()
returns table (
  id uuid,
  water_point_id uuid,
  gate_name text,
  asker_id uuid,
  asker_first_name text,
  asked_at timestamptz,
  distance_m integer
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
    asks.distance_m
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

create or replace function public.get_water_gate_state(water_point_id uuid)
returns table (
  is_owner boolean,
  active_response text,
  active_confirmed_until timestamptz,
  viewer_ask_id uuid,
  viewer_response text,
  viewer_asked_at timestamptz,
  viewer_answered_at timestamptz,
  viewer_confirmed_until timestamptz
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
    viewer.confirmed_until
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
      asks.confirmed_until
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
