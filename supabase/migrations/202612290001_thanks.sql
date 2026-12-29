-- Thank-yous: a short private note from the person who received something to
-- the person who gave it. Private by default; the giver decides whether it is
-- ever shown on their profile. Sentences are shown, never a count.

create table public.thanks (
  id uuid primary key default gen_random_uuid(),
  pickup_id uuid not null unique references public.pickups(id) on delete cascade,
  post_id uuid not null references public.posts(id) on delete cascade,
  chat_id uuid not null references public.chats(id) on delete cascade,
  giver_id uuid not null references public.users(id) on delete cascade,
  taker_id uuid not null references public.users(id) on delete cascade,
  body text not null,
  allow_name boolean not null default false,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  constraint thanks_body_length check (char_length(btrim(body)) between 1 and 200),
  constraint thanks_body_no_links check (body !~* 'https?://|www\.')
);

create index thanks_giver_published_idx
on public.thanks (giver_id, published_at desc)
where published_at is not null;

create index thanks_chat_idx on public.thanks (chat_id);

alter table public.thanks enable row level security;

create policy "Thanks members read thanks"
on public.thanks for select
to authenticated
using ((select auth.uid()) in (giver_id, taker_id));

-- Writes happen only through the functions below.
revoke all on table public.thanks from anon, authenticated;
grant select on table public.thanks to authenticated;

-- The person who received thanks the person who gave. Which side that is
-- depends on the post: on a give the claimer received, on a need the post
-- owner received.
create or replace function public.give_thanks(
  chat_id uuid,
  body text,
  allow_name boolean default false
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := auth.uid();
  target_pickup_id uuid;
  target_post_id uuid;
  target_giver_id uuid;
  target_claimer_id uuid;
  target_status text;
  post_kind text;
  expected_thanker uuid;
  expected_giver uuid;
  clean_body text := btrim(coalesce(give_thanks.body, ''));
  thanks_id uuid;
begin
  if caller_id is null then
    raise exception 'Authentication required';
  end if;

  select
    pickups.id,
    pickups.post_id,
    pickups.giver_id,
    pickups.claimer_id,
    pickups.status,
    posts.kind
  into
    target_pickup_id,
    target_post_id,
    target_giver_id,
    target_claimer_id,
    target_status,
    post_kind
  from public.pickups
  join public.posts on posts.id = pickups.post_id
  where pickups.chat_id = give_thanks.chat_id
  for update of pickups;

  if target_pickup_id is null then
    raise exception 'Pickup not found';
  end if;

  if post_kind = 'need' then
    expected_thanker := target_giver_id;
    expected_giver := target_claimer_id;
  else
    expected_thanker := target_claimer_id;
    expected_giver := target_giver_id;
  end if;

  if caller_id <> expected_thanker then
    raise exception 'Only the person who received this can thank';
  end if;

  if target_status <> 'picked_up' then
    raise exception 'This pickup is not finished yet';
  end if;

  if clean_body = '' then
    raise exception 'Write a line first';
  end if;

  if char_length(clean_body) > 200 then
    raise exception 'Keep it under 200 characters';
  end if;

  if clean_body ~* 'https?://|www\.' then
    raise exception 'Links are not allowed';
  end if;

  if exists (
    select 1 from public.thanks where thanks.pickup_id = target_pickup_id
  ) then
    raise exception 'You already thanked them';
  end if;

  insert into public.thanks (
    pickup_id,
    post_id,
    chat_id,
    giver_id,
    taker_id,
    body,
    allow_name
  )
  values (
    target_pickup_id,
    target_post_id,
    give_thanks.chat_id,
    expected_giver,
    caller_id,
    clean_body,
    coalesce(give_thanks.allow_name, false)
  )
  returning id into thanks_id;

  insert into public.messages (chat_id, sender_id, body, kind)
  values (give_thanks.chat_id, caller_id, 'Sent a thank you.', 'system');

  return thanks_id;
end;
$$;

create or replace function public.get_chat_thanks(chat_id uuid)
returns table (
  id uuid,
  body text,
  allow_name boolean,
  published_at timestamptz,
  created_at timestamptz,
  viewer_is_giver boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    thanks.id,
    thanks.body,
    thanks.allow_name,
    thanks.published_at,
    thanks.created_at,
    auth.uid() = thanks.giver_id
  from public.thanks
  where thanks.chat_id = get_chat_thanks.chat_id
    and auth.uid() in (thanks.giver_id, thanks.taker_id);
$$;

-- Only the giver can put a thank-you on their own profile, and taking it back
-- off has to stay possible.
create or replace function public.set_thanks_published(
  thanks_id uuid,
  published boolean
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := auth.uid();
  target public.thanks;
begin
  if caller_id is null then
    raise exception 'Authentication required';
  end if;

  select * into target
  from public.thanks
  where thanks.id = set_thanks_published.thanks_id
  for update;

  if target.id is null then
    raise exception 'Thank you not found';
  end if;

  if caller_id <> target.giver_id then
    raise exception 'Only the person who gave this can share it';
  end if;

  update public.thanks
  set published_at = case when set_thanks_published.published then now() else null end
  where thanks.id = target.id;

  return target.id;
end;
$$;

-- What a profile shows: the newest few sentences, no total anywhere.
create or replace function public.get_published_thanks(target_user_id uuid)
returns table (
  id uuid,
  body text,
  author_label text,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    thanks.id,
    thanks.body,
    case
      when thanks.allow_name then coalesce(nullif(btrim(taker.first_name), ''), 'A neighbour')
      else 'A neighbour'
    end,
    thanks.created_at
  from public.thanks
  join public.users as taker on taker.id = thanks.taker_id
  where thanks.giver_id = get_published_thanks.target_user_id
    and thanks.published_at is not null
    and (
      get_published_thanks.target_user_id = auth.uid()
      or not public.is_blocked_with(thanks.taker_id)
    )
  order by thanks.published_at desc
  limit 3;
$$;

revoke all on function public.give_thanks(uuid, text, boolean) from public, anon;
revoke all on function public.get_chat_thanks(uuid) from public, anon;
revoke all on function public.set_thanks_published(uuid, boolean) from public, anon;
revoke all on function public.get_published_thanks(uuid) from public, anon;
grant execute on function public.give_thanks(uuid, text, boolean) to authenticated;
grant execute on function public.get_chat_thanks(uuid) to authenticated;
grant execute on function public.set_thanks_published(uuid, boolean) to authenticated;
grant execute on function public.get_published_thanks(uuid) to authenticated;

notify pgrst, 'reload schema';
