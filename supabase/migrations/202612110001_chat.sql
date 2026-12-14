create table public.chats (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id),
  giver_id uuid not null references public.users(id),
  claimer_id uuid not null references public.users(id),
  created_at timestamptz not null default now(),
  unique (post_id, claimer_id)
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  chat_id uuid not null references public.chats(id) on delete cascade,
  sender_id uuid not null references public.users(id),
  body text not null,
  kind text not null default 'text' check (kind in ('text', 'system')),
  created_at timestamptz not null default now()
);

create index messages_chat_id_created_at_idx
on public.messages (chat_id, created_at);

alter table public.chats enable row level security;
alter table public.messages enable row level security;

create policy "Chat members read chats"
on public.chats for select
to authenticated
using ((select auth.uid()) in (giver_id, claimer_id));

create policy "Users create chats they belong to"
on public.chats for insert
to authenticated
with check ((select auth.uid()) in (giver_id, claimer_id));

create policy "Chat members read messages"
on public.messages for select
to authenticated
using (
  exists (
    select 1
    from public.chats
    where chats.id = messages.chat_id
      and (select auth.uid()) in (chats.giver_id, chats.claimer_id)
  )
);

create policy "Chat members send their own messages"
on public.messages for insert
to authenticated
with check (
  sender_id = (select auth.uid())
  and exists (
    select 1
    from public.chats
    where chats.id = messages.chat_id
      and (select auth.uid()) in (chats.giver_id, chats.claimer_id)
  )
);

revoke all on table public.chats from anon;
revoke all on table public.messages from anon;
grant select, insert on table public.chats to authenticated;
grant select, insert on table public.messages to authenticated;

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

  select posts.user_id
  into post_giver_id
  from public.posts
  where posts.id = get_or_create_chat.post_id;

  if post_giver_id is null then
    raise exception 'Post not found';
  end if;

  if post_giver_id = caller_id then
    raise exception 'The giver cannot claim their own post';
  end if;

  insert into public.chats (post_id, giver_id, claimer_id)
  values (get_or_create_chat.post_id, post_giver_id, caller_id)
  on conflict on constraint chats_post_id_claimer_id_key do nothing
  returning chats.id into result_id;

  if result_id is null then
    select chats.id
    into result_id
    from public.chats
    where chats.post_id = get_or_create_chat.post_id
      and chats.claimer_id = caller_id;
  end if;

  return result_id;
end;
$$;

create or replace function public.get_chat_details(chat_id uuid)
returns table (
  id uuid,
  post_id uuid,
  giver_id uuid,
  claimer_id uuid,
  post_title text,
  other_first_name text,
  created_at timestamptz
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
    chats.created_at
  from public.chats
  join public.posts on posts.id = chats.post_id
  join public.users as giver on giver.id = chats.giver_id
  join public.users as claimer on claimer.id = chats.claimer_id
  where chats.id = get_chat_details.chat_id
    and auth.uid() in (chats.giver_id, chats.claimer_id);
$$;

revoke all on function public.get_or_create_chat(uuid) from public, anon;
revoke all on function public.get_chat_details(uuid) from public, anon;
grant execute on function public.get_or_create_chat(uuid) to authenticated;
grant execute on function public.get_chat_details(uuid) to authenticated;

alter publication supabase_realtime add table public.messages;
