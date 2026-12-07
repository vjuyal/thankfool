create extension if not exists postgis with schema extensions;

create table public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  phone text,
  first_name text check (first_name is null or char_length(first_name) between 1 and 50),
  photo_url text,
  verified boolean not null default false,
  age_confirmed boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  kind text not null check (kind in ('give', 'need')),
  category text not null check (category in ('food', 'water', 'clothes', 'events', 'company')),
  note text not null check (char_length(note) between 1 and 500),
  photo_url text,
  status text not null default 'open' check (status in ('open', 'picked_up', 'expired')),
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index posts_status_expires_at_idx on public.posts (status, expires_at);
create index posts_user_id_idx on public.posts (user_id);

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.users (id, phone, age_confirmed)
  values (
    new.id,
    new.phone,
    coalesce((new.raw_user_meta_data ->> 'age_confirmed')::boolean, false)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_auth_user();

alter table public.users enable row level security;
alter table public.posts enable row level security;

create policy "Users read their own row"
on public.users for select
to authenticated
using ((select auth.uid()) = id);

create policy "Users update their own row"
on public.users for update
to authenticated
using ((select auth.uid()) = id)
with check ((select auth.uid()) = id);

create policy "Signed-in users read posts"
on public.posts for select
to authenticated
using (true);

create policy "Tick holders insert their own posts"
on public.posts for insert
to authenticated
with check (
  (select auth.uid()) = user_id
  and exists (
    select 1 from public.users
    where users.id = (select auth.uid()) and users.verified = true
  )
);

revoke all on table public.users from anon;
revoke all on table public.posts from anon;
grant select on table public.users to authenticated;
grant update (first_name, photo_url, age_confirmed) on table public.users to authenticated;
grant select, insert on table public.posts to authenticated;
