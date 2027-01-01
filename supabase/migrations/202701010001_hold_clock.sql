-- A give that has been reserved gets a clock. Six hours from the moment it is
-- made, pushed to 8am if that would land between 10pm and 8am. The giver may
-- push it once more, with the same clamp. A post with an available-until time
-- holds only until that time. When the clock runs out the post goes back on the
-- board and the person who held it gets one line in their chat. A need whose
-- offer was accepted keeps the behaviour it has today: no deadline, no Extend.
--
-- Nothing about the clock is shown or configured in the app. There is no
-- countdown, no queue and no release screen.
--
-- Release runs inside the reads that expose hold state, so no cron job and no
-- scheduler is involved. The trade-off: the release happens on the next read of
-- the board, a post, or a chat by anyone. Until somebody reads, the row stays
-- reserved in the database. Nobody sees a wrong state, because the reads
-- release before they select.

alter table public.pickups
  add column reserved_until timestamptz,
  add column extended_at timestamptz;

alter table public.posts
  add column available_until timestamptz;

alter table public.pickups drop constraint if exists pickups_status_check;
alter table public.pickups
  add constraint pickups_status_check
  check (status in ('reserved', 'picked_up', 'released'));

-- One live pickup per post, but released rows stay behind for the chat that
-- carried them. A post that came back can be held again by someone else.
alter table public.pickups drop constraint if exists pickups_post_id_key;
create unique index pickups_one_live_per_post
on public.pickups (post_id)
where status in ('reserved', 'picked_up');

-- Writes go through the functions below only. Without this, a signed-in giver
-- could push reserved_until by hand and the one-extension rule means nothing.
revoke insert, update on table public.pickups from authenticated;

-- One comparison, in one place. The clamp is a floor on the end time, not a
-- pause state: nothing is stored and nothing resumes.
create or replace function public.hold_end_at(start_at timestamptz)
returns timestamptz
language sql
immutable
set search_path = ''
as $$
  with raw as (
    select start_at + interval '6 hours' as ends_at
  ),
  local_end as (
    select
      raw.ends_at,
      (raw.ends_at at time zone 'America/Los_Angeles') as local_ts
    from raw
  )
  select case
    when local_end.local_ts::time >= time '22:00'
      then ((local_end.local_ts::date + 1) + time '08:00')
        at time zone 'America/Los_Angeles'
    when local_end.local_ts::time < time '08:00'
      then (local_end.local_ts::date + time '08:00')
        at time zone 'America/Los_Angeles'
    else local_end.ends_at
  end
  from local_end;
$$;

create or replace function public.reserve_post(chat_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := auth.uid();
  target_post_id uuid;
  target_giver_id uuid;
  target_claimer_id uuid;
  target_status text;
  target_kind text;
  target_expires_at timestamptz;
  target_available_until timestamptz;
  target_removed_at timestamptz;
  claimer_name text;
  deadline timestamptz;
  pickup_id uuid;
begin
  if caller_id is null then
    raise exception 'Authentication required';
  end if;

  select
    chats.post_id,
    chats.giver_id,
    chats.claimer_id,
    posts.status,
    posts.kind,
    posts.expires_at,
    posts.available_until,
    posts.removed_at,
    users.first_name
  into
    target_post_id,
    target_giver_id,
    target_claimer_id,
    target_status,
    target_kind,
    target_expires_at,
    target_available_until,
    target_removed_at,
    claimer_name
  from public.chats
  join public.posts on posts.id = chats.post_id
  join public.users on users.id = chats.claimer_id
  where chats.id = reserve_post.chat_id
  for update of posts;

  if target_post_id is null then
    raise exception 'Chat not found';
  end if;

  if caller_id <> target_giver_id then
    raise exception 'Only the giver can reserve this post';
  end if;

  if target_status <> 'open' then
    raise exception 'This post is not open';
  end if;

  if target_removed_at is not null then
    raise exception 'This post is not available';
  end if;

  -- The clock belongs to a give: a thing waiting to be collected. A need whose
  -- offer was accepted keeps the behaviour it has today, with no deadline.
  if target_kind = 'give' then
    deadline := least(
      public.hold_end_at(now()),
      coalesce(target_available_until, 'infinity'::timestamptz)
    );

    if deadline <= now() then
      raise exception 'This post has passed its time';
    end if;
  else
    deadline := null;
  end if;

  update public.posts
  set status = 'reserved', reserved_by = target_claimer_id
  where id = target_post_id;

  insert into public.pickups (
    post_id,
    chat_id,
    giver_id,
    claimer_id,
    status,
    reserved_at,
    reserved_until
  )
  values (
    target_post_id,
    reserve_post.chat_id,
    target_giver_id,
    target_claimer_id,
    'reserved',
    now(),
    deadline
  )
  returning id into pickup_id;

  insert into public.messages (chat_id, sender_id, body, kind)
  values (
    reserve_post.chat_id,
    caller_id,
    coalesce(claimer_name, 'Your neighbor') || ' is getting this.',
    'system'
  );

  return pickup_id;
end;
$$;

-- What the deadline would become. The Extend sheet reads this so the app never
-- recomputes the clamp in TypeScript.
create or replace function public.hold_preview(chat_id uuid)
returns timestamptz
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  caller_id uuid := auth.uid();
  preview timestamptz;
begin
  if caller_id is null then
    raise exception 'Authentication required';
  end if;

  select least(
    public.hold_end_at(pickups.reserved_until),
    coalesce(posts.available_until, 'infinity'::timestamptz)
  )
  into preview
  from public.pickups
  join public.chats on chats.id = pickups.chat_id
  join public.posts on posts.id = pickups.post_id
  where pickups.chat_id = hold_preview.chat_id
    and caller_id in (chats.giver_id, chats.claimer_id)
    and pickups.status = 'reserved'
    and pickups.extended_at is null
    and pickups.reserved_until is not null
  order by pickups.reserved_at desc
  limit 1;

  return preview;
end;
$$;

-- Exactly one extension, same clamp, same available-until ceiling.
create or replace function public.extend_hold(chat_id uuid)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := auth.uid();
  target_id uuid;
  target_giver_id uuid;
  target_pickup_status text;
  target_post_status text;
  target_reserved_until timestamptz;
  target_extended_at timestamptz;
  target_available_until timestamptz;
  target_expires_at timestamptz;
  next_deadline timestamptz;
begin
  if caller_id is null then
    raise exception 'Authentication required';
  end if;

  select
    pickups.id,
    pickups.giver_id,
    pickups.status,
    pickups.reserved_until,
    pickups.extended_at,
    posts.status,
    posts.available_until,
    posts.expires_at
  into
    target_id,
    target_giver_id,
    target_pickup_status,
    target_reserved_until,
    target_extended_at,
    target_post_status,
    target_available_until,
    target_expires_at
  from public.pickups
  join public.posts on posts.id = pickups.post_id
  where pickups.chat_id = extend_hold.chat_id
  order by pickups.reserved_at desc
  limit 1
  for update of pickups;

  if target_id is null then
    raise exception 'Pickup not found';
  end if;

  if caller_id <> target_giver_id then
    raise exception 'Only the giver can extend this hold';
  end if;

  if target_pickup_status <> 'reserved' or target_post_status <> 'reserved' then
    raise exception 'This hold is not running';
  end if;

  if target_extended_at is not null then
    raise exception 'This hold was already extended';
  end if;

  if target_reserved_until is null or target_reserved_until <= now() then
    raise exception 'This hold has ended';
  end if;

  next_deadline := least(
    public.hold_end_at(target_reserved_until),
    coalesce(target_available_until, 'infinity'::timestamptz)
  );

  update public.pickups
  set reserved_until = next_deadline, extended_at = now()
  where pickups.id = target_id;

  insert into public.messages (chat_id, sender_id, body, kind)
  values (extend_hold.chat_id, caller_id, 'Hold extended.', 'system');

  return next_deadline;
end;
$$;

-- Puts finished holds back. One line to the person who held it, nothing to
-- anybody else, no broadcast to everyone who asked.
create or replace function public.release_expired_holds()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  released integer := 0;
  item record;
  back_on_board boolean;
  line text;
begin
  for item in
    select
      pickups.id as pickup_id,
      pickups.post_id,
      pickups.chat_id,
      pickups.giver_id,
      posts.available_until,
      posts.expires_at,
      posts.removed_at
    from public.pickups
    join public.posts on posts.id = pickups.post_id
    where pickups.status = 'reserved'
      and pickups.reserved_until is not null
      and pickups.reserved_until <= now()
      and posts.status = 'reserved'
    for update of pickups skip locked
  loop
    back_on_board := item.available_until is null
      and item.removed_at is null
      and item.expires_at > now();

    update public.pickups
    set status = 'released'
    where id = item.pickup_id;

    update public.posts
    set status = case when back_on_board then 'open' else 'expired' end,
        reserved_by = null
    where id = item.post_id;

    line := case
      when back_on_board then 'Your hold ended. It''s back on the board.'
      else 'Your hold ended. It''s past its time now.'
    end;

    insert into public.messages (chat_id, sender_id, body, kind)
    values (item.chat_id, item.giver_id, line, 'system');

    released := released + 1;
  end loop;

  return released;
end;
$$;

-- The board releases before it selects, so a post whose hold ran out is listed
-- again without a cron job. A post past its available-until time comes off.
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
language plpgsql
volatile
strict
security definer
set search_path = ''
as $$
begin
  perform public.release_expired_holds();

  return query
  with origin as (
    select extensions.st_setsrid(
      extensions.st_makepoint(lng, lat), 4326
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
      and users.restricted_at is null
      and posts.removed_at is null
      and posts.expires_at > now()
      and (posts.available_until is null or posts.available_until > now())
      and posts.location is not null
      and (auth.uid() is null or posts.user_id <> auth.uid())
      and case
        when auth.uid() is null then true
        else not public.is_blocked_with(posts.user_id)
      end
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
        and gives.removed_at is null
    ),
    case
      when matches.raw_distance_m < 1000
        then (floor(matches.raw_distance_m / 50) * 50)::integer
      else (floor(matches.raw_distance_m / 100) * 100)::integer
    end
  from matches
  order by matches.raw_distance_m, matches.created_at desc;
end;
$$;

-- One post read, with the hold line the app shows. Same shape as before plus
-- the hold facts. Drop first because the returned columns changed.
drop function if exists public.get_nearby_post(uuid, float8, float8);

create function public.get_nearby_post(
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
  distance_m integer,
  available_until timestamptz,
  reserved_until timestamptz,
  reserved_first_name text
)
language plpgsql
volatile
strict
security definer
set search_path = ''
as $$
begin
  perform public.release_expired_holds();

  return query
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
      select count(*)::integer from public.posts as gives
      where gives.user_id = posts.user_id
        and gives.kind = 'give'
        and gives.removed_at is null
    ),
    case
      when extensions.st_distance(
        posts.location,
        extensions.st_setsrid(extensions.st_makepoint(lng, lat), 4326)::extensions.geography
      ) < 1000
        then (floor(extensions.st_distance(
          posts.location,
          extensions.st_setsrid(extensions.st_makepoint(lng, lat), 4326)::extensions.geography
        ) / 50) * 50)::integer
      else (floor(extensions.st_distance(
        posts.location,
        extensions.st_setsrid(extensions.st_makepoint(lng, lat), 4326)::extensions.geography
      ) / 100) * 100)::integer
    end,
    posts.available_until,
    active_hold.reserved_until,
    holder.first_name
  from public.posts
  join public.users on users.id = posts.user_id
  left join lateral (
    select pickups.reserved_until
    from public.pickups
    where pickups.post_id = posts.id
      and pickups.status = 'reserved'
    order by pickups.reserved_at desc
    limit 1
  ) as active_hold on true
  left join public.users as holder on holder.id = posts.reserved_by
  where posts.id = get_nearby_post.post_id
    and posts.location is not null
    and (posts.removed_at is null or posts.user_id = auth.uid())
    and (posts.user_id = auth.uid() or users.restricted_at is null)
    and case
      when auth.uid() is null then true
      when posts.user_id = auth.uid() then true
      else not public.is_blocked_with(posts.user_id)
    end;
end;
$$;

-- The chat bar needs the deadline and whether this giver may still extend.
drop function if exists public.get_chat_pickup_state(uuid);

create function public.get_chat_pickup_state(chat_id uuid)
returns table (
  post_status text,
  pickup_status text,
  claimer_first_name text,
  viewer_role text,
  reserved_until timestamptz,
  can_extend boolean
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform public.release_expired_holds();

  return query
  select
    posts.status,
    latest.status,
    claimer.first_name,
    case
      when auth.uid() = chats.giver_id then 'giver'
      else 'claimer'
    end,
    latest.reserved_until,
    (
      auth.uid() = chats.giver_id
      and latest.status = 'reserved'
      and latest.extended_at is null
      and latest.reserved_until > now()
    )
  from public.chats
  join public.posts on posts.id = chats.post_id
  join public.users as claimer on claimer.id = chats.claimer_id
  left join lateral (
    select pickups.status, pickups.reserved_until, pickups.extended_at
    from public.pickups
    where pickups.chat_id = chats.id
    order by pickups.reserved_at desc
    limit 1
  ) as latest on true
  where chats.id = get_chat_pickup_state.chat_id
    and auth.uid() in (chats.giver_id, chats.claimer_id);
end;
$$;

-- The renewal prompt on an owner's own post needs one write, and only while the
-- post is still live.
create or replace function public.renew_own_post(post_id uuid)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := auth.uid();
  next_expiry timestamptz;
begin
  if caller is null then
    raise exception 'Authentication required';
  end if;

  update public.posts
  set expires_at = now() + interval '24 hours'
  where posts.id = renew_own_post.post_id
    and posts.user_id = caller
    and posts.status = 'open'
    and posts.removed_at is null
    and posts.expires_at > now()
  returning expires_at into next_expiry;

  if next_expiry is null then
    raise exception 'This post cannot be renewed';
  end if;

  return next_expiry;
end;
$$;

revoke all on function public.hold_end_at(timestamptz) from public, anon;
revoke all on function public.reserve_post(uuid) from public, anon;
revoke all on function public.hold_preview(uuid) from public, anon;
revoke all on function public.extend_hold(uuid) from public, anon;
revoke all on function public.release_expired_holds() from public, anon;
revoke all on function public.renew_own_post(uuid) from public, anon;
revoke all on function public.nearby_posts(float8, float8, float8) from public;
revoke all on function public.get_nearby_post(uuid, float8, float8) from public;
revoke all on function public.get_chat_pickup_state(uuid) from public, anon;

grant execute on function public.hold_end_at(timestamptz) to authenticated;
grant execute on function public.reserve_post(uuid) to authenticated;
grant execute on function public.hold_preview(uuid) to authenticated;
grant execute on function public.extend_hold(uuid) to authenticated;
grant execute on function public.release_expired_holds() to authenticated;
grant execute on function public.renew_own_post(uuid) to authenticated;
grant execute on function public.nearby_posts(float8, float8, float8) to anon, authenticated;
grant execute on function public.get_nearby_post(uuid, float8, float8) to anon, authenticated;
grant execute on function public.get_chat_pickup_state(uuid) to authenticated;

notify pgrst, 'reload schema';
