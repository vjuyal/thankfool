-- The giver can finish a handoff from the post itself, not only from the
-- thread. This returns the chat of a reservation on their own post, plus who
-- it is reserved for, so the detail screen can confirm the pickup by name.

create or replace function public.get_my_reserved_chat(post_id uuid)
returns table (chat_id uuid, claimer_first_name text)
language sql
stable
security definer
set search_path = ''
as $$
  select pickups.chat_id, claimer.first_name
  from public.pickups
  join public.posts on posts.id = pickups.post_id
  join public.users as claimer on claimer.id = pickups.claimer_id
  where pickups.post_id = get_my_reserved_chat.post_id
    and posts.user_id = auth.uid()
    and pickups.status = 'reserved';
$$;

revoke all on function public.get_my_reserved_chat(uuid) from public, anon;
grant execute on function public.get_my_reserved_chat(uuid) to authenticated;

notify pgrst, 'reload schema';
