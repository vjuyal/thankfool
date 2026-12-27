-- Depends on 202612210004_admin_review.sql. No verification changes.
begin;

-- Keep the pickup lifecycle independent of moderation. Undo never reopens
-- a picked-up post or changes its original expiry or reservation.
alter table public.posts
  add column removed_at timestamptz,
  add column removal_reason text,
  add constraint posts_removal_consistent check (
    (removed_at is null) = (removal_reason is null)
  );

alter table public.users add column restricted_at timestamptz;

alter table public.reports
  add column resolution text,
  add column undone_at timestamptz;

-- The previous resolve RPC only closed a report. It took no enforcement action.
update public.reports set resolution = 'dismissed' where resolved_at is not null;

alter table public.reports add constraint reports_decision_consistent check (
  (resolution is null and resolved_at is null and undone_at is null)
  or (resolution is not null and resolved_at is not null and (
    (resolution = 'dismissed' and undone_at is null)
    or (resolution = 'actioned' and (undone_at is null or undone_at >= resolved_at))
  ))
);

create index reports_subject_time_idx on public.reports (reported_user_id, created_at desc);
create index posts_removed_by_user_idx on public.posts (user_id) where removed_at is not null;

-- Reporters can read their own submission fields only. Outcomes stay admin-only.
revoke select on public.reports from public, anon, authenticated;
revoke select (resolved_at, resolution, undone_at) on public.reports from public, anon, authenticated;
grant select (id, reporter_id, target_type, target_id, reported_user_id, reason, created_at)
  on public.reports to authenticated;
revoke insert (restricted_at) on public.users from public, anon, authenticated;
revoke insert, update on public.posts from public, anon, authenticated;
revoke insert (removed_at, removal_reason), update (removed_at, removal_reason)
  on public.posts from public, anon, authenticated;
grant insert (user_id, kind, category, note, photo_url, photo_urls, status, expires_at, location)
  on public.posts to authenticated;
grant update (kind, category, note, photo_url, photo_urls, status, expires_at, location) on public.posts to authenticated;
grant select (removed_at, removal_reason) on public.posts to authenticated;
grant select (restricted_at) on public.users to authenticated;

create function public.guard_user_moderation() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.restricted_at is distinct from old.restricted_at
     and not public.is_current_user_admin() then
    raise exception 'Restricted status cannot be changed here.' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function public.guard_user_moderation() from public, anon, authenticated;
create trigger guard_user_moderation before update on public.users
for each row execute function public.guard_user_moderation();

-- Owners retain their posts. Other readers must also satisfy the existing block policy.
create policy "Removed posts are visible only to their owner"
on public.posts as restrictive for select to anon, authenticated
using (removed_at is null or user_id = (select auth.uid()));

-- Keep public.submit_report, its reason values, and admin_report_context intact.
-- The old shortcut cannot close a report without a decision.
drop function public.admin_resolve_report(uuid);
drop function public.admin_reports();

create function public.admin_reports()
returns table (
  id uuid, created_at timestamptz, resolved_at timestamptz, reason text,
  reporter_id uuid, reporter_name text, reported_user_id uuid, reported_name text,
  target_type text, target_id uuid, target_title text, target_exists boolean,
  report_state text, undone_at timestamptz, post_state text, user_state text,
  target_photo_url text, category text, member_since timestamptz, verified boolean,
  post_count bigint, removed_count bigint, reports_30d bigint, can_undo boolean,
  pending_count bigint
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_current_user_admin() then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;
  return query
  select r.id, r.created_at, r.resolved_at, r.reason, r.reporter_id, reporter.first_name,
         r.reported_user_id, subject.first_name, r.target_type, r.target_id,
         case r.target_type when 'post' then p.note when 'water_point' then w.name
                            else subject.first_name end,
         case r.target_type when 'post' then p.id is not null
                            when 'water_point' then w.id is not null
                            else subject.id is not null end,
         coalesce(r.resolution, 'pending'), r.undone_at,
         case when p.id is null then null when p.removed_at is null then 'active' else 'removed' end,
         case when subject.id is null then null when subject.restricted_at is null then 'active' else 'restricted' end,
         case when r.target_type = 'post' then coalesce(p.photo_url, p.photo_urls[1])
              else subject.photo_url end,
         p.category, subject.created_at, subject.verified,
         (select count(*) from public.posts as owned where owned.user_id = subject.id),
         (select count(*) from public.posts as prior
          where prior.user_id = subject.id and prior.removed_at is not null
            and prior.id is distinct from p.id),
         (select count(*) from public.reports as history
          where history.reported_user_id = subject.id
            and history.created_at >= now() - interval '30 days'),
         coalesce(r.resolution = 'actioned' and r.undone_at is null and
           case when r.target_type = 'post' then p.removed_at = r.resolved_at
                else subject.restricted_at = r.resolved_at end, false),
         count(*) filter (where r.resolved_at is null) over ()
  from public.reports as r
  left join public.users as reporter on reporter.id = r.reporter_id
  left join public.users as subject on subject.id = r.reported_user_id
  left join public.posts as p on r.target_type = 'post' and p.id = r.target_id
  left join public.water_points as w on r.target_type = 'water_point' and w.id = r.target_id
  order by (r.resolved_at is null) desc, coalesce(r.resolved_at, r.created_at) desc, r.id;
end;
$$;

create function public.admin_decide_report(report_id uuid, decision text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  item public.reports%rowtype;
  decision_time timestamptz;
begin
  if not public.is_current_user_admin() then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;
  select * into item from public.reports where id = report_id for update;
  if not found or item.resolved_at is not null then
    raise exception 'Report unavailable or already closed.';
  end if;
  if decision is null or decision not in ('remove_post', 'restrict_person', 'dismiss') then
    raise exception 'Choose a valid report decision.';
  end if;
  decision_time := clock_timestamp();
  if decision = 'remove_post' then
    if item.target_type <> 'post' then
      raise exception 'Only a post report can remove a post.';
    end if;
    update public.posts
    set removed_at = decision_time, removal_reason = coalesce(item.reason, 'other')
    where id = item.target_id and user_id = item.reported_user_id and removed_at is null;
    if not found then
      raise exception 'Post unavailable or already removed.';
    end if;
  elsif decision = 'restrict_person' then
    if item.target_type not in ('user', 'water_point') then
      raise exception 'A person or water point report is required.';
    end if;
    update public.users
    set restricted_at = decision_time
    where id = item.reported_user_id and restricted_at is null;
    if not found then
      raise exception 'Person unavailable or already restricted.';
    end if;
  end if;
  update public.reports
  set resolution = case when decision = 'dismiss' then 'dismissed' else 'actioned' end,
      resolved_at = decision_time
  where id = report_id;
end;
$$;

create function public.admin_undo_report(report_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  item public.reports%rowtype;
begin
  if not public.is_current_user_admin() then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;
  select * into item from public.reports where id = report_id for update;
  if not found or item.resolution is distinct from 'actioned' or item.undone_at is not null then
    raise exception 'This action cannot be undone.';
  end if;
  -- The timestamp must still match the exact decision that applied the sanction.
  if item.target_type = 'post' then
    update public.posts set removed_at = null, removal_reason = null
    where id = item.target_id and removed_at = item.resolved_at;
  else
    update public.users set restricted_at = null
    where id = item.reported_user_id and restricted_at = item.resolved_at;
  end if;
  if not found then
    raise exception 'The target was deleted or this action has been superseded.';
  end if;
  update public.reports set undone_at = clock_timestamp() where id = report_id;
end;
$$;

revoke all on function public.admin_reports(), public.admin_decide_report(uuid, text),
  public.admin_undo_report(uuid) from public, anon, authenticated;
grant execute on function public.admin_reports(), public.admin_decide_report(uuid, text),
  public.admin_undo_report(uuid) to authenticated;

-- Enforce restrictions even when a write comes through a SECURITY DEFINER RPC.
-- The caller's JWT is still available in these triggers. Keep history readable.
create function public.guard_moderated_writes()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  related_post uuid;
begin
  if actor is not null and exists (
    select 1 from public.users as u where u.id = actor and u.restricted_at is not null
  ) then
    raise exception 'Your account is restricted. You can''t post or message right now.'
      using errcode = '42501';
  end if;

  if tg_table_name = 'posts' then
    if tg_op = 'UPDATE' and actor is not null then
      if old.removed_at is not null and new.removed_at is not null
          and new.status is distinct from old.status then
        raise exception 'Removed posts are read-only.' using errcode = '42501';
      end if;
    end if;
  elsif tg_table_name = 'messages' then
    select c.post_id into related_post from public.chats as c where c.id = new.chat_id;
  elsif tg_table_name in ('chats', 'pickups') then
    related_post := new.post_id;
  end if;
  if related_post is not null and exists (
    select 1 from public.posts as p where p.id = related_post and p.removed_at is not null
  ) then
    raise exception 'Removed posts are read-only.' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function public.guard_moderated_writes() from public, anon, authenticated;

create trigger guard_post_writes before insert or update of status on public.posts
for each row execute function public.guard_moderated_writes();
create trigger guard_water_posting before insert or update on public.water_points
for each row execute function public.guard_moderated_writes();
create trigger guard_water_messages before insert or update of response on public.water_availability_asks
for each row execute function public.guard_moderated_writes();
create trigger guard_chat_creation before insert on public.chats
for each row execute function public.guard_moderated_writes();
create trigger guard_message_sending before insert on public.messages
for each row execute function public.guard_moderated_writes();
create trigger guard_pickup_changes before insert or update on public.pickups
for each row execute function public.guard_moderated_writes();

-- These functions bypass RLS. Apply the same removal rules to guest and
-- signed-in discovery, direct detail, profile totals and new chat requests.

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
      where gives.user_id = matches.user_id and gives.kind = 'give' and gives.removed_at is null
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
      select count(*)::integer from public.posts as gives
      where gives.user_id = posts.user_id and gives.kind = 'give' and gives.removed_at is null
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
    end
  from public.posts
  join public.users on users.id = posts.user_id
  where posts.id = get_nearby_post.post_id
    and posts.location is not null
    and (posts.removed_at is null or posts.user_id = auth.uid())
    and (posts.user_id = auth.uid() or users.restricted_at is null)
    and case
      when auth.uid() is null then true
      when posts.user_id = auth.uid() then true
      else not public.is_blocked_with(posts.user_id)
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
        and posts.kind = 'give' and posts.removed_at is null
    ),
    users.created_at
  from public.users
  where users.id = get_user_profile.target_user_id
    and (
      users.id = auth.uid()
      or not public.is_blocked_with(users.id)
    );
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
  join public.users on users.id = posts.user_id
  where posts.id = get_or_create_chat.post_id and posts.removed_at is null
    and users.restricted_at is null;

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
      extensions.st_makepoint(lng, lat), 4326
    )::extensions.geography as point
  ),
  matches as (
    select
      water_points.*,
      users.first_name as owner_first_name,
      extensions.st_distance(
        extensions.st_setsrid(
          extensions.st_makepoint(water_points.lng, water_points.lat), 4326
        )::extensions.geography,
        origin.point
      ) as raw_distance_m
    from public.water_points
    join public.users on users.id = water_points.owner_id
    cross join origin
    where users.restricted_at is null
      and (auth.uid() is null or water_points.owner_id <> auth.uid())
      and case
        when auth.uid() is null then true
        else not public.is_blocked_with(water_points.owner_id)
      end
      and extensions.st_dwithin(
        extensions.st_setsrid(
          extensions.st_makepoint(water_points.lng, water_points.lat), 4326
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

notify pgrst, 'reload schema';
commit;
