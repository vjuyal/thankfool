alter table public.users
  add column if not exists verification_status text not null default 'not_submitted'
    check (verification_status in ('not_submitted', 'pending', 'verified')),
  add column if not exists selfie_path text,
  add column if not exists terms_accepted_at timestamptz;

update public.users
set verification_status = 'verified'
where verified = true;

create or replace function public.sync_verification_status()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.verified then
    new.verification_status := 'verified';
  end if;
  return new;
end;
$$;

drop trigger if exists sync_user_verification_status on public.users;
create trigger sync_user_verification_status
before insert or update of verified on public.users
for each row execute function public.sync_verification_status();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'verification-selfies',
  'verification-selfies',
  false,
  10485760,
  array['image/jpeg', 'image/png', 'image/heic', 'image/heif']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy "Users upload their own verification selfie"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'verification-selfies'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy "Users replace their own verification selfie"
on storage.objects for update
to authenticated
using (
  bucket_id = 'verification-selfies'
  and (storage.foldername(name))[1] = (select auth.uid())::text
)
with check (
  bucket_id = 'verification-selfies'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy "Users delete their own verification selfie"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'verification-selfies'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create or replace function public.accept_onboarding_terms()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required.' using errcode = '42501';
  end if;

  update public.users
  set age_confirmed = true,
      terms_accepted_at = coalesce(terms_accepted_at, now())
  where id = auth.uid();
end;
$$;

create or replace function public.submit_verification_selfie(object_path text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required.' using errcode = '42501';
  end if;
  if object_path is null or object_path not like auth.uid()::text || '/%' then
    raise exception 'The selfie path does not belong to this user.' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.users
    where id = auth.uid()
      and age_confirmed = true
      and terms_accepted_at is not null
  ) then
    raise exception 'Age and Terms consent are required first.' using errcode = '23514';
  end if;

  update public.users
  set selfie_path = object_path,
      verification_status = 'pending',
      verified = false
  where id = auth.uid();
end;
$$;

create or replace function public.clear_verified_selfie()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from storage.objects
  using public.users
  where storage.objects.bucket_id = 'verification-selfies'
    and storage.objects.name = users.selfie_path
    and users.id = auth.uid()
    and users.verified = true
    and users.selfie_path is not null;

  update public.users
  set selfie_path = null
  where id = auth.uid()
    and verified = true
    and selfie_path is not null;
end;
$$;

revoke all on function public.accept_onboarding_terms() from public, anon;
revoke all on function public.submit_verification_selfie(text) from public, anon;
revoke all on function public.clear_verified_selfie() from public, anon;
grant execute on function public.accept_onboarding_terms() to authenticated;
grant execute on function public.submit_verification_selfie(text) to authenticated;
grant execute on function public.clear_verified_selfie() to authenticated;

-- RLS limits updates to the caller's own row, while these privileges limit which
-- columns an ordinary authenticated caller may change. Explicitly remove any
-- table-level UPDATE inherited from the project's default privileges first.
revoke update on table public.users from public, anon, authenticated;
grant update (first_name, photo_url, age_confirmed)
  on public.users to authenticated;

grant select (verified, verification_status, selfie_path, age_confirmed, terms_accepted_at)
  on public.users to authenticated;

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
      where gives.user_id = matches.user_id and gives.kind = 'give'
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
      where gives.user_id = posts.user_id and gives.kind = 'give'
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
    and case
      when auth.uid() is null then true
      when posts.user_id = auth.uid() then true
      else not public.is_blocked_with(posts.user_id)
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
    where (auth.uid() is null or water_points.owner_id <> auth.uid())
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

revoke all on function public.nearby_posts(float8, float8, float8) from public;
revoke all on function public.get_nearby_post(uuid, float8, float8) from public;
revoke all on function public.nearby_water_points_with_confirmations(float8, float8, float8) from public;
grant execute on function public.nearby_posts(float8, float8, float8) to anon, authenticated;
grant execute on function public.get_nearby_post(uuid, float8, float8) to anon, authenticated;
grant execute on function public.nearby_water_points_with_confirmations(float8, float8, float8) to anon, authenticated;

notify pgrst, 'reload schema';
