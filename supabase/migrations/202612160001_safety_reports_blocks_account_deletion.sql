create table public.user_blocks (
  blocker_id uuid not null references public.users(id) on delete cascade,
  blocked_id uuid not null references public.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  constraint user_blocks_not_self check (blocker_id <> blocked_id)
);

create index user_blocks_blocked_id_idx
on public.user_blocks (blocked_id, blocker_id);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.users(id) on delete cascade,
  target_type text not null check (target_type in ('post', 'water_point', 'user')),
  target_id uuid not null,
  reported_user_id uuid references public.users(id) on delete set null,
  reason text not null check (char_length(reason) between 1 and 100),
  created_at timestamptz not null default now()
);

create index reports_reporter_created_at_idx
on public.reports (reporter_id, created_at desc);

create index reports_target_idx
on public.reports (target_type, target_id, created_at desc);

alter table public.user_blocks enable row level security;
alter table public.reports enable row level security;

create policy "Users read blocks they created"
on public.user_blocks for select
to authenticated
using (blocker_id = (select auth.uid()));

create policy "Users create their own blocks"
on public.user_blocks for insert
to authenticated
with check (blocker_id = (select auth.uid()));

create policy "Users remove their own blocks"
on public.user_blocks for delete
to authenticated
using (blocker_id = (select auth.uid()));

create policy "Users read reports they submitted"
on public.reports for select
to authenticated
using (reporter_id = (select auth.uid()));

revoke all on table public.user_blocks from public, anon, authenticated;
revoke all on table public.reports from public, anon, authenticated;
grant select, insert, delete on table public.user_blocks to authenticated;
grant select on table public.reports to authenticated;

create or replace function public.is_blocked_with(other_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null
    and other_user_id is not null
    and exists (
      select 1
      from public.user_blocks
      where (
        user_blocks.blocker_id = auth.uid()
        and user_blocks.blocked_id = is_blocked_with.other_user_id
      ) or (
        user_blocks.blocker_id = is_blocked_with.other_user_id
        and user_blocks.blocked_id = auth.uid()
      )
    );
$$;

create or replace function public.block_user(target_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := auth.uid();
begin
  if caller_id is null then
    raise exception 'Authentication required';
  end if;
  if target_user_id is null or target_user_id = caller_id then
    raise exception 'A different user is required';
  end if;
  if not exists (select 1 from public.users where id = target_user_id) then
    raise exception 'User not found';
  end if;

  insert into public.user_blocks (blocker_id, blocked_id)
  values (caller_id, target_user_id)
  on conflict (blocker_id, blocked_id) do nothing;
end;
$$;

create or replace function public.unblock_user(target_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  delete from public.user_blocks
  where blocker_id = auth.uid()
    and blocked_id = unblock_user.target_user_id;
end;
$$;

create or replace function public.get_blocked_people()
returns table (
  id uuid,
  first_name text,
  photo_url text,
  blocked_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select users.id, users.first_name, users.photo_url, user_blocks.created_at
  from public.user_blocks
  join public.users on users.id = user_blocks.blocked_id
  where user_blocks.blocker_id = auth.uid()
  order by user_blocks.created_at desc;
$$;

create or replace function public.submit_report(
  target_type text,
  target_id uuid,
  reason text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := auth.uid();
  target_owner_id uuid;
  result_id uuid;
begin
  if caller_id is null then
    raise exception 'Authentication required';
  end if;
  if target_type not in ('post', 'water_point', 'user') then
    raise exception 'Invalid report target';
  end if;
  if reason is null or char_length(btrim(reason)) not between 1 and 100 then
    raise exception 'A report reason is required';
  end if;

  if target_type = 'post' then
    select posts.user_id into target_owner_id
    from public.posts
    where posts.id = submit_report.target_id;
  elsif target_type = 'water_point' then
    select water_points.owner_id into target_owner_id
    from public.water_points
    where water_points.id = submit_report.target_id;
  else
    select users.id into target_owner_id
    from public.users
    where users.id = submit_report.target_id;
  end if;

  if target_owner_id is null then
    raise exception 'Report target not found';
  end if;
  if target_owner_id = caller_id then
    raise exception 'You cannot report yourself';
  end if;

  insert into public.reports (
    reporter_id,
    target_type,
    target_id,
    reported_user_id,
    reason
  ) values (
    caller_id,
    submit_report.target_type,
    submit_report.target_id,
    target_owner_id,
    btrim(submit_report.reason)
  )
  returning id into result_id;

  return result_id;
end;
$$;

create or replace function public.get_user_profile(target_user_id uuid)
returns table (
  id uuid,
  first_name text,
  photo_url text,
  verified boolean,
  give_count integer,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    users.id,
    users.first_name,
    users.photo_url,
    users.verified,
    (
      select count(*)::integer
      from public.posts
      where posts.user_id = users.id
        and posts.kind = 'give'
    ),
    users.created_at
  from public.users
  where users.id = get_user_profile.target_user_id
    and (
      users.id = auth.uid()
      or not public.is_blocked_with(users.id)
    );
$$;

drop policy if exists "Signed-in users read posts" on public.posts;
create policy "Signed-in users read unblocked posts"
on public.posts for select
to authenticated
using (
  user_id = (select auth.uid())
  or not public.is_blocked_with(user_id)
);

drop policy if exists "Signed-in users read water points" on public.water_points;
create policy "Signed-in users read unblocked water points"
on public.water_points for select
to authenticated
using (
  owner_id = (select auth.uid())
  or not public.is_blocked_with(owner_id)
);

drop policy if exists "Askers and gate owners read water asks"
on public.water_availability_asks;
create policy "Unblocked ask members read water asks"
on public.water_availability_asks for select
to authenticated
using (
  (
    asker_id = (select auth.uid())
    or exists (
      select 1
      from public.water_points
      where water_points.id = water_availability_asks.water_point_id
        and water_points.owner_id = (select auth.uid())
    )
  )
  and not public.is_blocked_with(asker_id)
  and not exists (
    select 1
    from public.water_points
    where water_points.id = water_availability_asks.water_point_id
      and public.is_blocked_with(water_points.owner_id)
  )
);

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'profile-photos',
  'profile-photos',
  true,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "Signed-in users read profile photos"
on storage.objects for select
to authenticated
using (bucket_id = 'profile-photos');

create policy "Users upload their own profile photos"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'profile-photos'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy "Users update their own profile photos"
on storage.objects for update
to authenticated
using (
  bucket_id = 'profile-photos'
  and owner_id = (select auth.uid())::text
)
with check (
  bucket_id = 'profile-photos'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy "Users delete their own profile photos"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'profile-photos'
  and owner_id = (select auth.uid())::text
);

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
      and (
        posts.user_id = auth.uid()
        or not public.is_blocked_with(posts.user_id)
      )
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

create or replace function public.get_nearby_post(
  post_id uuid,
  lat float8,
  lng float8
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
    (
      select count(*)::integer
      from public.posts as gives
      where gives.user_id = posts.user_id
        and gives.kind = 'give'
    ),
    case
      when extensions.st_distance(
        posts.location,
        extensions.st_setsrid(
          extensions.st_makepoint(lng, lat), 4326
        )::extensions.geography
      ) < 1000
        then (
          floor(
            extensions.st_distance(
              posts.location,
              extensions.st_setsrid(
                extensions.st_makepoint(lng, lat), 4326
              )::extensions.geography
            ) / 50
          ) * 50
        )::integer
      else (
        floor(
          extensions.st_distance(
            posts.location,
            extensions.st_setsrid(
              extensions.st_makepoint(lng, lat), 4326
            )::extensions.geography
          ) / 100
        ) * 100
      )::integer
    end
  from public.posts
  join public.users on users.id = posts.user_id
  where posts.id = get_nearby_post.post_id
    and posts.location is not null
    and (
      posts.user_id = auth.uid()
      or not public.is_blocked_with(posts.user_id)
    );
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
    where (
      water_points.owner_id = auth.uid()
      or not public.is_blocked_with(water_points.owner_id)
    )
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

drop policy if exists "Signed-in users ask as themselves"
on public.water_availability_asks;
create policy "Unblocked users ask as themselves"
on public.water_availability_asks for insert
to authenticated
with check (
  asker_id = (select auth.uid())
  and exists (
    select 1
    from public.water_points
    where water_points.id = water_availability_asks.water_point_id
      and water_points.kind = 'gate'
      and not public.is_blocked_with(water_points.owner_id)
  )
);

drop policy if exists "Gate owners answer water asks"
on public.water_availability_asks;
create policy "Gate owners answer unblocked water asks"
on public.water_availability_asks for update
to authenticated
using (
  not public.is_blocked_with(asker_id)
  and exists (
    select 1
    from public.water_points
    where water_points.id = water_availability_asks.water_point_id
      and water_points.owner_id = (select auth.uid())
  )
)
with check (
  not public.is_blocked_with(asker_id)
  and exists (
    select 1
    from public.water_points
    where water_points.id = water_availability_asks.water_point_id
      and water_points.owner_id = (select auth.uid())
  )
);

create or replace function public.ask_water_availability(water_point_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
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
  if public.is_blocked_with(gate_owner_id) then
    raise exception 'This water point is unavailable';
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
  if request_time <= now() - interval '4 hours' then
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
    and not public.is_blocked_with(asks.asker_id)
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
      and asks.asked_at > now() - interval '4 hours'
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
  into point_kind, point_owner_id, point_lat, point_lng
  from public.water_points
  where water_points.id = confirm_water_point.water_point_id;

  if not found then
    raise exception 'Water point not found';
  end if;
  if point_owner_id = caller_id then
    raise exception 'Owners cannot confirm their own water point';
  end if;
  if public.is_blocked_with(point_owner_id) then
    raise exception 'This water point is unavailable';
  end if;
  if extensions.st_distance(
    extensions.st_setsrid(
      extensions.st_makepoint(point_lng, point_lat), 4326
    )::extensions.geography,
    extensions.st_setsrid(
      extensions.st_makepoint(lng, lat), 4326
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

  insert into public.water_point_confirmations (water_point_id, confirmer_id)
  values (confirm_water_point.water_point_id, caller_id)
  on conflict on constraint water_point_confirmations_one_per_day
  do update set confirmed_at = excluded.confirmed_at
  returning id into result_id;

  return result_id;
end;
$$;

create or replace function public.get_or_create_chat(post_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := auth.uid();
  post_giver_id uuid;
  result_id uuid;
begin
  if caller_id is null then
    raise exception 'Authentication required';
  end if;

  select posts.user_id into post_giver_id
  from public.posts
  where posts.id = get_or_create_chat.post_id;

  if post_giver_id is null then
    raise exception 'Post not found';
  end if;
  if post_giver_id = caller_id then
    raise exception 'The giver cannot claim their own post';
  end if;
  if public.is_blocked_with(post_giver_id) then
    raise exception 'This post is unavailable';
  end if;

  insert into public.chats (post_id, giver_id, claimer_id)
  values (get_or_create_chat.post_id, post_giver_id, caller_id)
  on conflict on constraint chats_post_id_claimer_id_key do nothing
  returning chats.id into result_id;

  if result_id is null then
    select chats.id into result_id
    from public.chats
    where chats.post_id = get_or_create_chat.post_id
      and chats.claimer_id = caller_id;
  end if;

  return result_id;
end;
$$;

create or replace function public.prepare_account_deletion(target_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Service role required';
  end if;
  if target_user_id is null then
    raise exception 'User id is required';
  end if;
  if not exists (select 1 from public.users where id = target_user_id) then
    raise exception 'User not found';
  end if;

  -- Reopen another giver's post if this user was the claimer.
  update public.posts
  set status = 'open', reserved_by = null
  where reserved_by = prepare_account_deletion.target_user_id
    and user_id <> prepare_account_deletion.target_user_id
    and status = 'reserved';

  delete from public.pickups
  where giver_id = prepare_account_deletion.target_user_id
    or claimer_id = prepare_account_deletion.target_user_id
    or post_id in (
      select id from public.posts
      where user_id = prepare_account_deletion.target_user_id
    );

  -- Defensive cleanup for any message inserted outside the membership policies.
  delete from public.messages
  where sender_id = prepare_account_deletion.target_user_id;

  delete from public.chats
  where giver_id = prepare_account_deletion.target_user_id
    or claimer_id = prepare_account_deletion.target_user_id
    or post_id in (
      select id from public.posts
      where user_id = prepare_account_deletion.target_user_id
    );

  delete from public.posts
  where user_id = prepare_account_deletion.target_user_id;

  delete from public.water_point_confirmations
  where confirmer_id = prepare_account_deletion.target_user_id
    or water_point_id in (
      select id from public.water_points
      where owner_id = prepare_account_deletion.target_user_id
    );

  delete from public.water_availability_asks
  where asker_id = prepare_account_deletion.target_user_id
    or water_point_id in (
      select id from public.water_points
      where owner_id = prepare_account_deletion.target_user_id
    );

  delete from public.water_points
  where owner_id = prepare_account_deletion.target_user_id;

  delete from public.reports
  where reporter_id = prepare_account_deletion.target_user_id;

  delete from public.user_blocks
  where blocker_id = prepare_account_deletion.target_user_id
    or blocked_id = prepare_account_deletion.target_user_id;
end;
$$;

revoke all on function public.is_blocked_with(uuid) from public, anon;
revoke all on function public.block_user(uuid) from public, anon;
revoke all on function public.unblock_user(uuid) from public, anon;
revoke all on function public.get_blocked_people() from public, anon;
revoke all on function public.submit_report(text, uuid, text) from public, anon;
revoke all on function public.get_user_profile(uuid) from public, anon;
revoke all on function public.prepare_account_deletion(uuid)
from public, anon, authenticated;

grant execute on function public.is_blocked_with(uuid) to authenticated;
grant execute on function public.block_user(uuid) to authenticated;
grant execute on function public.unblock_user(uuid) to authenticated;
grant execute on function public.get_blocked_people() to authenticated;
grant execute on function public.submit_report(text, uuid, text) to authenticated;
grant execute on function public.get_user_profile(uuid) to authenticated;
grant execute on function public.prepare_account_deletion(uuid) to service_role;

-- The app uses the confirmation-aware function. Remove the legacy RPC as a
-- possible visibility bypass while keeping the function for migration history.
revoke execute on function public.nearby_water_points(float8, float8, float8)
from authenticated;
