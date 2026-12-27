alter table public.users
  add column is_admin boolean not null default false,
  add column verification_submitted_at timestamptz,
  add column verification_review_approved boolean;

revoke insert, update on table public.users from public, anon, authenticated;
revoke insert (is_admin), update (is_admin, verified, verification_status, selfie_path, verification_submitted_at, verification_review_approved)
  on public.users from public, anon, authenticated;
grant update (first_name, photo_url, age_confirmed) on public.users to authenticated;

alter table public.reports
  add column resolved_at timestamptz;

-- Older submissions have no submission timestamp. Recover it from the upload
-- when available and leave it unknown when there is no corresponding object.
update public.users as u
set verification_submitted_at = object.updated_at
from storage.objects as object
where u.verification_status = 'pending'
  and object.bucket_id = 'verification-selfies'
  and object.name = u.selfie_path;

create or replace function public.submit_verification_selfie(object_path text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller_id uuid := auth.uid();
begin
  if caller_id is null or object_path is null
    or split_part(object_path, '/', 1) <> caller_id::text
    or split_part(object_path, '/', 2) = ''
    or char_length(object_path) - char_length(replace(object_path, '/', '')) <> 1
  then
    raise exception 'The selfie path does not belong to this user.' using errcode = '42501';
  end if;

  perform 1 from public.users
  where id = caller_id and age_confirmed and terms_accepted_at is not null
  for update;
  if not found then
    raise exception 'Age and Terms consent are required first.' using errcode = '23514';
  end if;

  if not exists (
    select 1 from storage.objects
    where bucket_id = 'verification-selfies' and name = object_path
  ) then
    raise exception 'The uploaded selfie was not found.';
  end if;

  update public.users
  set selfie_path = object_path,
      verification_status = 'pending',
      verification_submitted_at = now()
  where id = caller_id and not verified and verification_status = 'not_submitted';
  if not found then
    raise exception 'This account is already pending or verified.';
  end if;
end;
$$;

-- An old client may call this after using the Storage API. Keep the same
-- ownership check and only clear the path after the object has been removed.
create or replace function public.clear_verified_selfie()
returns void
language sql
security definer
set search_path = ''
as $$
  update public.users as u
  set selfie_path = null
  where u.id = auth.uid() and u.verified and u.selfie_path is not null
    and not exists (
      select 1 from storage.objects
      where bucket_id = 'verification-selfies' and name = u.selfie_path
    );
$$;

create function public.is_current_user_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.users where id = auth.uid() and is_admin);
$$;

create policy "Admins read verification selfies"
on storage.objects for select
to authenticated
using (
  bucket_id = 'verification-selfies'
  and exists (
    select 1 from public.users u
    where u.id = auth.uid() and u.is_admin
  )
);

create function public.admin_can_delete_verification_selfie(object_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_current_user_admin() and exists (
    select 1 from public.users as u
    where u.selfie_path = object_path
      and u.selfie_path like u.id::text || '/%'
      and u.verification_status = 'pending'
      and u.verification_review_approved is not null
  );
$$;

create policy "Admins delete reviewed verification selfies"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'verification-selfies'
  and public.admin_can_delete_verification_selfie(name)
);

create function public.admin_pending_verifications()
returns table (
  id uuid, first_name text, phone text, submitted_at timestamptz,
  has_selfie boolean, review_approved boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_current_user_admin() then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;
  return query
  select u.id, u.first_name, coalesce(nullif(a.phone::text, ''), u.phone),
         u.verification_submitted_at, coalesce(u.selfie_path like u.id::text || '/%', false),
         u.verification_review_approved
  from public.users as u
  join auth.users as a on a.id = u.id
  where u.verification_status = 'pending'
  order by u.verification_submitted_at desc nulls last, u.id;
end;
$$;

create function public.admin_pending_selfie(target_user_id uuid, expected_submission timestamptz)
returns table (selfie_path text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_current_user_admin() then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;
  return query select u.selfie_path from public.users as u
  where u.id = target_user_id and u.verification_status = 'pending'
    and u.verification_submitted_at is not distinct from expected_submission
    and (u.selfie_path is null or u.selfie_path like u.id::text || '/%');
end;
$$;

create function public.admin_begin_verification(
  target_user_id uuid, expected_submission timestamptz, approved boolean
)
returns table (selfie_path text)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_current_user_admin() then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;
  if approved is null then
    raise exception 'A decision is required.';
  end if;
  -- Persist the decision across Storage failures and prevent a concurrent
  -- reviewer from finishing the same submission with a different decision.
  return query
  update public.users as u
  set verification_review_approved = approved
  where u.id = target_user_id and u.verification_status = 'pending'
    and u.verification_submitted_at is not distinct from expected_submission
    and (u.verification_review_approved is null or u.verification_review_approved = approved)
    and (
      u.selfie_path like u.id::text || '/%'
      or (u.selfie_path is null and not approved)
    )
  returning u.selfie_path;
end;
$$;

create function public.admin_finish_verification(
  target_user_id uuid, expected_submission timestamptz, expected_path text, approved boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_current_user_admin() then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;
  if approved is null or (approved and expected_path is null) then
    raise exception 'Approval requires a selfie submission.';
  end if;

  perform 1 from public.users as u
  where u.id = target_user_id and u.verification_status = 'pending'
    and u.verification_submitted_at is not distinct from expected_submission
    and u.verification_review_approved = approved
    and u.selfie_path is not distinct from expected_path
    and (u.selfie_path is null or u.selfie_path like u.id::text || '/%')
  for update;
  if not found then
    raise exception 'This submission has changed. Refresh the queue.';
  end if;
  if exists (
    select 1 from storage.objects
    where bucket_id = 'verification-selfies' and name = expected_path
  ) then
    raise exception 'Remove the selfie through Storage before completing the review.';
  end if;

  -- On approval, the existing trigger changes the status to verified.
  update public.users as u
  set verified = approved,
      verification_status = case when approved then u.verification_status else 'not_submitted' end,
      selfie_path = null,
      verification_submitted_at = null,
      verification_review_approved = null
  where u.id = target_user_id;
end;
$$;

create function public.admin_reports()
returns table (
  id uuid, created_at timestamptz, resolved_at timestamptz, reason text,
  reporter_id uuid, reporter_name text, reported_user_id uuid, reported_name text,
  target_type text, target_id uuid, target_title text, target_exists boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_current_user_admin() then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;
  return query
  select r.id, r.created_at, r.resolved_at, r.reason, r.reporter_id, reporter.first_name,
         r.reported_user_id, reported.first_name, r.target_type, r.target_id,
         coalesce(p.note, w.name, profile.first_name),
         (p.id is not null or w.id is not null or profile.id is not null)
  from public.reports as r
  left join public.users as reporter on reporter.id = r.reporter_id
  left join public.users as reported on reported.id = r.reported_user_id
  left join public.posts as p on r.target_type = 'post' and p.id = r.target_id
  left join public.water_points as w on r.target_type = 'water_point' and w.id = r.target_id
  left join public.users as profile on r.target_type = 'user' and profile.id = r.target_id
  order by r.created_at desc, r.id;
end;
$$;

create function public.admin_report_context(report_id uuid)
returns table (title text, detail text, photo_url text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_current_user_admin() then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;
  return query
  select p.note, concat_ws(' · ', p.kind, p.category, p.status), p.photo_url
  from public.reports as r
  join public.posts as p on r.target_type = 'post' and p.id = r.target_id
  where r.id = report_id
  union all
  select coalesce(u.first_name, 'Neighbour'),
         case when u.verified then 'Verified neighbour' else 'Neighbour' end, u.photo_url
  from public.reports as r
  join public.users as u on r.target_type = 'user' and u.id = r.target_id
  where r.id = report_id
  union all
  select w.name, array_to_string(w.owner_notes, E'\n'), null::text
  from public.reports as r
  join public.water_points as w on r.target_type = 'water_point' and w.id = r.target_id
  where r.id = report_id;
end;
$$;

create function public.admin_resolve_report(report_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_current_user_admin() then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;
  update public.reports as r
  set resolved_at = coalesce(r.resolved_at, now())
  where r.id = report_id;
  if not found then
    raise exception 'Report not found.';
  end if;
end;
$$;

revoke all on function public.is_current_user_admin(),
  public.admin_can_delete_verification_selfie(text),
  public.admin_pending_verifications(), public.admin_pending_selfie(uuid, timestamptz),
  public.admin_begin_verification(uuid, timestamptz, boolean),
  public.admin_finish_verification(uuid, timestamptz, text, boolean), public.admin_reports(),
  public.admin_report_context(uuid), public.admin_resolve_report(uuid)
from public, anon, authenticated;

grant execute on function public.is_current_user_admin(),
  public.admin_can_delete_verification_selfie(text),
  public.admin_pending_verifications(), public.admin_pending_selfie(uuid, timestamptz),
  public.admin_begin_verification(uuid, timestamptz, boolean),
  public.admin_finish_verification(uuid, timestamptz, text, boolean), public.admin_reports(),
  public.admin_report_context(uuid), public.admin_resolve_report(uuid)
to authenticated;

notify pgrst, 'reload schema';
