-- The chat list showed only the counterpart and the post, so a thread had no
-- sense of time or of what was last said. Add the last message to the details
-- the list already fetches, rather than a query per chat.

drop function if exists public.get_chat_details(uuid);

create function public.get_chat_details(chat_id uuid)
returns table (
  id uuid,
  post_id uuid,
  giver_id uuid,
  claimer_id uuid,
  post_title text,
  other_first_name text,
  created_at timestamptz,
  last_message_body text,
  last_message_at timestamptz,
  last_message_mine boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    chats.id,
    chats.post_id,
    chats.giver_id,
    chats.claimer_id,
    posts.note as post_title,
    case
      when auth.uid() = chats.giver_id then claimer.first_name
      else giver.first_name
    end as other_first_name,
    chats.created_at,
    latest.body as last_message_body,
    latest.created_at as last_message_at,
    latest.sender_id = auth.uid() as last_message_mine
  from public.chats
  join public.posts on posts.id = chats.post_id
  join public.users as giver on giver.id = chats.giver_id
  join public.users as claimer on claimer.id = chats.claimer_id
  left join lateral (
    select messages.body, messages.created_at, messages.sender_id
    from public.messages
    where messages.chat_id = chats.id
    order by messages.created_at desc
    limit 1
  ) as latest on true
  where chats.id = get_chat_details.chat_id
    and auth.uid() in (chats.giver_id, chats.claimer_id);
$$;

revoke all on function public.get_chat_details(uuid) from public, anon;
grant execute on function public.get_chat_details(uuid) to authenticated;
notify pgrst, 'reload schema';
