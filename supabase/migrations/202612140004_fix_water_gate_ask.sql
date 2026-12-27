create or replace function public.ask_water_availability(water_point_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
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

revoke all on function public.ask_water_availability(uuid) from public, anon;
grant execute on function public.ask_water_availability(uuid) to authenticated;
