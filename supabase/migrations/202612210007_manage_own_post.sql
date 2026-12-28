-- Posts have no client UPDATE policy. Keep updates narrow so ownership
-- cannot be used to change moderation, pickup, expiry dates or location.
begin;

create function public.manage_own_post(post_id uuid, new_note text)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  caller uuid := auth.uid();
begin
  if caller is null or not exists (
    select 1 from public.users
    where id = caller and restricted_at is null
  ) then
    raise exception 'Posting unavailable.' using errcode = '42501';
  end if;

  if new_note is not null and char_length(btrim(new_note)) not between 1 and 500 then
    raise exception 'Enter a valid post note.' using errcode = '22023';
  end if;

  -- A null note withdraws an open listing. Preserve the thread and its history.
  update public.posts
  set note = coalesce(btrim(new_note), note),
      status = case when new_note is null then 'expired' else status end
  where id = post_id and user_id = caller
    and status = 'open' and expires_at > now() and removed_at is null;

  if not found then
    raise exception 'Post unavailable or no longer open.' using errcode = '42501';
  end if;
end;
$$;

revoke all on function public.manage_own_post(uuid, text) from public, anon;
grant execute on function public.manage_own_post(uuid, text) to authenticated;
notify pgrst, 'reload schema';
commit;
