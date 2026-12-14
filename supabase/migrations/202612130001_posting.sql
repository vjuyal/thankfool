alter table public.posts
add column photo_urls text[] not null default '{}';

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'post-photos',
  'post-photos',
  true,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "Signed-in users read post photos"
on storage.objects for select
to authenticated
using (bucket_id = 'post-photos');

create policy "Posters upload their own post photos"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'post-photos'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy "Posters update their own post photos"
on storage.objects for update
to authenticated
using (
  bucket_id = 'post-photos'
  and owner_id = (select auth.uid())::text
)
with check (
  bucket_id = 'post-photos'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy "Posters delete their own post photos"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'post-photos'
  and owner_id = (select auth.uid())::text
);

-- These exact accounts are local development fixtures. Marking them verified
-- exercises the existing production insert policy without bypassing it.
update public.users
set verified = true
from auth.users
where auth.users.id = public.users.id
  and auth.users.email in (
    'test1@thankfool.test',
    'test2@thankfool.test',
    'test3@thankfool.test'
  );
