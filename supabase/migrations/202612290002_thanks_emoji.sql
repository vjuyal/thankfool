-- A thank-you can be one tap or a sentence. Either shape is the same record,
-- so it still closes the loop; only the sentence can ever be published.

alter table public.thanks alter column body drop not null;

alter table public.thanks add column emoji text;

alter table public.thanks drop constraint if exists thanks_body_length;
alter table public.thanks
add constraint thanks_body_length
check (body is null or char_length(btrim(body)) between 1 and 200);

alter table public.thanks
add constraint thanks_has_something
check (body is not null or emoji is not null);

alter table public.thanks
add constraint thanks_emoji_shape
check (emoji is null or char_length(emoji) between 1 and 8);

-- The three argument version from the previous migration would otherwise sit
-- beside this one as an overload.
drop function if exists public.give_thanks(uuid, text, boolean);

create or replace function public.give_thanks(
  chat_id uuid,
  body text default null,
  allow_name boolean default false,
  emoji text default null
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
  clean_body text := nullif(btrim(coalesce(give_thanks.body, '')), '');
  clean_emoji text := nullif(btrim(coalesce(give_thanks.emoji, '')), '');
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

  if clean_body is null and clean_emoji is null then
    raise exception 'Pick an emoji or write a line';
  end if;

  if clean_body is not null and char_length(clean_body) > 200 then
    raise exception 'Keep it under 200 characters';
  end if;

  if clean_body ~* 'https?://|www\.' then
    raise exception 'Links are not allowed';
  end if;

  if clean_emoji is not null and char_length(clean_emoji) > 8 then
    raise exception 'That emoji is too long';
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
    emoji,
    allow_name
  )
  values (
    target_pickup_id,
    target_post_id,
    give_thanks.chat_id,
    expected_giver,
    caller_id,
    clean_body,
    clean_emoji,
    coalesce(give_thanks.allow_name, false)
  )
  returning id into thanks_id;

  insert into public.messages (chat_id, sender_id, body, kind)
  values (give_thanks.chat_id, caller_id, 'Sent a thank you.', 'system');

  return thanks_id;
end;
$$;

-- Only a written thank-you can be shown to anyone else.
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
    -- The person who wrote it can always take it back off.
    if caller_id <> target.taker_id or set_thanks_published.published then
      raise exception 'Only the person who gave this can share it';
    end if;
  end if;

  if set_thanks_published.published and target.body is null then
    raise exception 'Only a written thank you can be shared';
  end if;

  update public.thanks
  set published_at = case when set_thanks_published.published then now() else null end
  where thanks.id = target.id;

  return target.id;
end;
$$;

drop function if exists public.get_published_thanks(uuid);

create function public.get_published_thanks(target_user_id uuid)
returns table (
  id uuid,
  body text,
  emoji text,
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
    thanks.emoji,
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
  limit 2;
$$;

revoke all on function public.get_published_thanks(uuid) from public, anon;
grant execute on function public.get_published_thanks(uuid) to authenticated;

drop function if exists public.get_chat_thanks(uuid);

create function public.get_chat_thanks(chat_id uuid)
returns table (
  id uuid,
  body text,
  emoji text,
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
    thanks.emoji,
    thanks.allow_name,
    thanks.published_at,
    thanks.created_at,
    auth.uid() = thanks.giver_id
  from public.thanks
  where thanks.chat_id = get_chat_thanks.chat_id
    and auth.uid() in (thanks.giver_id, thanks.taker_id);
$$;

revoke all on function public.give_thanks(uuid, text, boolean, text) from public, anon;
revoke all on function public.set_thanks_published(uuid, boolean) from public, anon;
revoke all on function public.get_chat_thanks(uuid) from public, anon;
grant execute on function public.give_thanks(uuid, text, boolean, text) to authenticated;
grant execute on function public.set_thanks_published(uuid, boolean) to authenticated;
grant execute on function public.get_chat_thanks(uuid) to authenticated;

notify pgrst, 'reload schema';
