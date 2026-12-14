alter table public.posts
add column reserved_by uuid references public.users(id);

alter table public.posts
drop constraint if exists posts_status_check;

alter table public.posts
add constraint posts_status_check
check (status in ('open', 'reserved', 'picked_up', 'expired'));

create table public.pickups (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id),
  chat_id uuid not null references public.chats(id),
  giver_id uuid not null references public.users(id),
  claimer_id uuid not null references public.users(id),
  status text not null check (status in ('reserved', 'picked_up')),
  reserved_at timestamptz not null default now(),
  picked_up_at timestamptz,
  unique (post_id)
);

alter table public.pickups enable row level security;

create policy "Pickup members read pickups"
on public.pickups for select
to authenticated
using ((select auth.uid()) in (giver_id, claimer_id));

create policy "Givers create pickups for their posts"
on public.pickups for insert
to authenticated
with check (
  giver_id = (select auth.uid())
  and exists (
    select 1
    from public.posts
    where posts.id = pickups.post_id
      and posts.user_id = (select auth.uid())
  )
);

create policy "Givers update pickups"
on public.pickups for update
to authenticated
using (giver_id = (select auth.uid()))
with check (giver_id = (select auth.uid()));

revoke all on table public.pickups from anon;
grant select, insert, update on table public.pickups to authenticated;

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
  claimer_name text;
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
    users.first_name
  into
    target_post_id,
    target_giver_id,
    target_claimer_id,
    target_status,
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

  update public.posts
  set status = 'reserved', reserved_by = target_claimer_id
  where id = target_post_id;

  insert into public.pickups (
    post_id,
    chat_id,
    giver_id,
    claimer_id,
    status,
    reserved_at
  )
  values (
    target_post_id,
    reserve_post.chat_id,
    target_giver_id,
    target_claimer_id,
    'reserved',
    now()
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

create or replace function public.confirm_pickup(chat_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := auth.uid();
  target_post_id uuid;
  target_giver_id uuid;
  target_status text;
  pickup_id uuid;
begin
  if caller_id is null then
    raise exception 'Authentication required';
  end if;

  select chats.post_id, chats.giver_id, posts.status
  into target_post_id, target_giver_id, target_status
  from public.chats
  join public.posts on posts.id = chats.post_id
  where chats.id = confirm_pickup.chat_id
  for update of posts;

  if target_post_id is null then
    raise exception 'Chat not found';
  end if;

  if caller_id <> target_giver_id then
    raise exception 'Only the giver can confirm pickup';
  end if;

  if target_status <> 'reserved' then
    raise exception 'This post is not reserved';
  end if;

  update public.posts
  set status = 'picked_up'
  where id = target_post_id;

  update public.pickups
  set status = 'picked_up', picked_up_at = now()
  where post_id = target_post_id
  returning id into pickup_id;

  if pickup_id is null then
    raise exception 'Pickup not found';
  end if;

  insert into public.messages (chat_id, sender_id, body, kind)
  values (
    confirm_pickup.chat_id,
    caller_id,
    'Marked as picked up.',
    'system'
  );

  return pickup_id;
end;
$$;

create or replace function public.get_chat_pickup_state(chat_id uuid)
returns table (
  post_status text,
  pickup_status text,
  claimer_first_name text,
  viewer_role text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    posts.status,
    pickups.status,
    claimer.first_name,
    case
      when auth.uid() = chats.giver_id then 'giver'
      else 'claimer'
    end
  from public.chats
  join public.posts on posts.id = chats.post_id
  join public.users as claimer on claimer.id = chats.claimer_id
  left join public.pickups on pickups.chat_id = chats.id
  where chats.id = get_chat_pickup_state.chat_id
    and auth.uid() in (chats.giver_id, chats.claimer_id);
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
        extensions.st_setsrid(extensions.st_makepoint(lng, lat), 4326)::extensions.geography
      ) < 1000
        then (
          floor(
            extensions.st_distance(
              posts.location,
              extensions.st_setsrid(extensions.st_makepoint(lng, lat), 4326)::extensions.geography
            ) / 50
          ) * 50
        )::integer
      else (
        floor(
          extensions.st_distance(
            posts.location,
            extensions.st_setsrid(extensions.st_makepoint(lng, lat), 4326)::extensions.geography
          ) / 100
        ) * 100
      )::integer
    end
  from public.posts
  join public.users on users.id = posts.user_id
  where posts.id = get_nearby_post.post_id
    and posts.location is not null;
$$;

revoke all on function public.reserve_post(uuid) from public, anon;
revoke all on function public.confirm_pickup(uuid) from public, anon;
revoke all on function public.get_chat_pickup_state(uuid) from public, anon;
revoke all on function public.get_nearby_post(uuid, float8, float8) from public, anon;
grant execute on function public.reserve_post(uuid) to authenticated;
grant execute on function public.confirm_pickup(uuid) to authenticated;
grant execute on function public.get_chat_pickup_state(uuid) to authenticated;
grant execute on function public.get_nearby_post(uuid, float8, float8) to authenticated;
