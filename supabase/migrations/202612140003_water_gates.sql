alter table public.water_points
drop constraint if exists water_points_kind_check;

alter table public.water_points
alter column opens_at drop not null,
alter column closes_at drop not null;

alter table public.water_points
add constraint water_points_kind_check
check (kind in ('place', 'gate'));

alter table public.water_points
add constraint water_points_kind_hours_check
check (
  (kind = 'place' and opens_at is not null and closes_at is not null)
  or (kind = 'gate' and opens_at is null and closes_at is null)
);

create table public.water_availability_asks (
  id uuid primary key default gen_random_uuid(),
  water_point_id uuid not null references public.water_points(id) on delete cascade,
  asker_id uuid not null references public.users(id) on delete cascade,
  asked_at timestamptz not null default now(),
  response text check (
    response is null
    or response in ('yes_now', 'ten_minutes', 'help_yourself', 'not_now')
  ),
  answered_at timestamptz,
  confirmed_until timestamptz,
  check (
    (response is null and answered_at is null and confirmed_until is null)
    or (
      response in ('yes_now', 'ten_minutes', 'help_yourself')
      and answered_at is not null
      and confirmed_until is not null
    )
    or (
      response = 'not_now'
      and answered_at is not null
      and confirmed_until is null
    )
  )
);

create unique index water_availability_asks_one_pending_idx
on public.water_availability_asks (water_point_id, asker_id)
where response is null;

create index water_availability_asks_point_asked_idx
on public.water_availability_asks (water_point_id, asked_at desc);

alter table public.water_availability_asks enable row level security;

create policy "Askers and gate owners read water asks"
on public.water_availability_asks for select
to authenticated
using (
  asker_id = (select auth.uid())
  or exists (
    select 1
    from public.water_points
    where water_points.id = water_availability_asks.water_point_id
      and water_points.owner_id = (select auth.uid())
  )
);

create policy "Signed-in users ask as themselves"
on public.water_availability_asks for insert
to authenticated
with check (
  asker_id = (select auth.uid())
  and exists (
    select 1
    from public.water_points
    where water_points.id = water_availability_asks.water_point_id
      and water_points.kind = 'gate'
  )
);

create policy "Gate owners answer water asks"
on public.water_availability_asks for update
to authenticated
using (
  exists (
    select 1
    from public.water_points
    where water_points.id = water_availability_asks.water_point_id
      and water_points.owner_id = (select auth.uid())
  )
)
with check (
  exists (
    select 1
    from public.water_points
    where water_points.id = water_availability_asks.water_point_id
      and water_points.owner_id = (select auth.uid())
  )
);

revoke all on table public.water_availability_asks from public, anon, authenticated;
grant select on table public.water_availability_asks to authenticated;

create or replace function public.ask_water_availability(water_point_id uuid)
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

  if not exists (
    select 1
    from public.water_points
    where water_points.id = ask_water_availability.water_point_id
      and water_points.kind = 'gate'
  ) then
    raise exception 'Gate not found';
  end if;

  delete from public.water_availability_asks
  where water_availability_asks.water_point_id = ask_water_availability.water_point_id
    and water_availability_asks.asker_id = caller_id
    and water_availability_asks.response is null
    and water_availability_asks.asked_at <= now() - interval '4 hours';

  insert into public.water_availability_asks (water_point_id, asker_id)
  values (ask_water_availability.water_point_id, caller_id)
  on conflict (water_point_id, asker_id) where response is null
  do update set asker_id = excluded.asker_id
  returning id into result_id;

  return result_id;
end;
$$;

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
  existing_response text;
  request_time timestamptz;
begin
  if caller_id is null then
    raise exception 'Authentication required';
  end if;

  if answer not in ('yes_now', 'ten_minutes', 'help_yourself', 'not_now') then
    raise exception 'Invalid answer';
  end if;

  select water_points.owner_id, asks.response, asks.asked_at
  into gate_owner_id, existing_response, request_time
  from public.water_availability_asks as asks
  join public.water_points on water_points.id = asks.water_point_id
  where asks.id = answer_water_availability.ask_id;

  if gate_owner_id is null then
    raise exception 'Ask not found';
  end if;

  if gate_owner_id <> caller_id then
    raise exception 'Only the gate owner can answer';
  end if;

  if existing_response is not null then
    raise exception 'Ask already answered';
  end if;

  if request_time <= now() - interval '4 hours' then
    raise exception 'Ask expired';
  end if;

  update public.water_availability_asks
  set
    response = answer_water_availability.answer,
    answered_at = now(),
    confirmed_until = case
      when answer_water_availability.answer in (
        'yes_now',
        'ten_minutes',
        'help_yourself'
      ) then now() + interval '4 hours'
      else null
    end
  where id = answer_water_availability.ask_id;
end;
$$;

create or replace function public.get_pending_water_availability_asks()
returns table (
  id uuid,
  water_point_id uuid,
  gate_name text,
  asker_id uuid,
  asker_first_name text,
  asked_at timestamptz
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
    asks.asked_at
  from public.water_availability_asks as asks
  join public.water_points on water_points.id = asks.water_point_id
  join public.users as users on users.id = asks.asker_id
  where water_points.owner_id = auth.uid()
    and water_points.kind = 'gate'
    and asks.response is null
    and asks.asked_at > now() - interval '4 hours'
  order by asks.asked_at;
$$;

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
      and asks.asked_at > now() - interval '4 hours'
    order by asks.asked_at desc
    limit 1
  ) as viewer on true
  where water_points.id = get_water_gate_state.water_point_id
    and water_points.kind = 'gate';
$$;

revoke all on function public.ask_water_availability(uuid) from public, anon;
revoke all on function public.answer_water_availability(uuid, text) from public, anon;
revoke all on function public.get_pending_water_availability_asks() from public, anon;
revoke all on function public.get_water_gate_state(uuid) from public, anon;

grant execute on function public.ask_water_availability(uuid) to authenticated;
grant execute on function public.answer_water_availability(uuid, text) to authenticated;
grant execute on function public.get_pending_water_availability_asks() to authenticated;
grant execute on function public.get_water_gate_state(uuid) to authenticated;

alter publication supabase_realtime add table public.water_availability_asks;

-- Development fixture: Maya owns a gate near the downtown preset.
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
  '30000000-0000-0000-0000-000000000004'::uuid,
  u.id,
  'Maya''s front gate',
  'gate',
  37.3402,
  -121.8838,
  array['bottled']::text[],
  null,
  null,
  array[
    'Bottles are left beside the gate.',
    'Please keep the path clear.',
    'Take only what you need.'
  ]::text[]
from auth.users as au
join public.users as u on au.id = u.id
where au.email = 'test2@thankfool.test'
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
