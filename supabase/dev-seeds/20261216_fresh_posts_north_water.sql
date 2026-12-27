-- Development-only fixture. Apply manually; this file is intentionally outside
-- supabase/migrations and the configured production seed path.

begin;

do $$
begin
  if (
    select count(*)
    from auth.users as auth_user
    join public.users as public_user on public_user.id = auth_user.id
    where auth_user.email in (
      'test1@thankfool.test',
      'test2@thankfool.test',
      'test3@thankfool.test'
    )
  ) <> 3 then
    raise exception 'All three Thankfool test accounts must exist before running this seed';
  end if;
end;
$$;

-- A rerun restores these fixtures to a clean open state even if they were
-- reserved during a previous development test.
delete from public.pickups
where post_id in (
  '21000000-0000-0000-0000-000000000001'::uuid,
  '21000000-0000-0000-0000-000000000002'::uuid,
  '21000000-0000-0000-0000-000000000003'::uuid,
  '21000000-0000-0000-0000-000000000004'::uuid,
  '21000000-0000-0000-0000-000000000005'::uuid,
  '21000000-0000-0000-0000-000000000006'::uuid,
  '21000000-0000-0000-0000-000000000007'::uuid,
  '21000000-0000-0000-0000-000000000008'::uuid
);

with fixtures (
  id,
  owner_email,
  kind,
  category,
  note,
  lat,
  lng
) as (
  values
    (
      '21000000-0000-0000-0000-000000000001'::uuid,
      'test1@thankfool.test'::text,
      'give'::text,
      'food'::text,
      'Garden tomatoes — A paper bag of ripe tomatoes picked this morning.'::text,
      37.3390::float8,
      -121.8845::float8
    ),
    (
      '21000000-0000-0000-0000-000000000002'::uuid,
      'test1@thankfool.test'::text,
      'need'::text,
      'company'::text,
      'Coffee and conversation — Looking for a neighbour to join me downtown this weekend.'::text,
      37.3424::float8,
      -121.8912::float8
    ),
    (
      '21000000-0000-0000-0000-000000000003'::uuid,
      'test2@thankfool.test'::text,
      'give'::text,
      'clothes'::text,
      'Women''s rain jacket — Clean navy jacket in medium, ready for a new home.'::text,
      37.3338::float8,
      -121.8817::float8
    ),
    (
      '21000000-0000-0000-0000-000000000004'::uuid,
      'test2@thankfool.test'::text,
      'give'::text,
      'events'::text,
      'Two museum passes — Free entry passes for this Saturday afternoon.'::text,
      37.3470::float8,
      -121.8869::float8
    ),
    (
      '21000000-0000-0000-0000-000000000005'::uuid,
      'test2@thankfool.test'::text,
      'need'::text,
      'food'::text,
      'Rice for the community table — One unopened bag would help with Friday dinner.'::text,
      37.3295::float8,
      -121.8940::float8
    ),
    (
      '21000000-0000-0000-0000-000000000006'::uuid,
      'test3@thankfool.test'::text,
      'give'::text,
      'food'::text,
      'Homemade lemon muffins — Six fresh muffins baked today, packed and ready.'::text,
      37.3360::float8,
      -121.9005::float8
    ),
    (
      '21000000-0000-0000-0000-000000000007'::uuid,
      'test3@thankfool.test'::text,
      'need'::text,
      'clothes'::text,
      'Child''s warm hoodie — Seeking a clean hoodie in size 8 for cool evenings.'::text,
      37.3518::float8,
      -121.8785::float8
    ),
    (
      '21000000-0000-0000-0000-000000000008'::uuid,
      'test3@thankfool.test'::text,
      'give'::text,
      'company'::text,
      'Morning walking buddy — Happy to join someone for a relaxed thirty-minute walk.'::text,
      37.3248::float8,
      -121.8830::float8
    )
)
insert into public.posts (
  id,
  user_id,
  kind,
  category,
  note,
  photo_url,
  photo_urls,
  status,
  reserved_by,
  expires_at,
  created_at,
  location
)
select
  fixtures.id,
  public_user.id,
  fixtures.kind,
  fixtures.category,
  fixtures.note,
  null,
  '{}'::text[],
  'open',
  null,
  now() + interval '7 days',
  now(),
  extensions.st_setsrid(
    extensions.st_makepoint(fixtures.lng, fixtures.lat),
    4326
  )::extensions.geography
from fixtures
join auth.users as auth_user on auth_user.email = fixtures.owner_email
join public.users as public_user on public_user.id = auth_user.id
on conflict (id) do update set
  user_id = excluded.user_id,
  kind = excluded.kind,
  category = excluded.category,
  note = excluded.note,
  photo_url = excluded.photo_url,
  photo_urls = excluded.photo_urls,
  status = 'open',
  reserved_by = null,
  expires_at = now() + interval '7 days',
  created_at = now(),
  location = excluded.location;

with fixtures (
  id,
  owner_email,
  name,
  kind,
  lat,
  lng,
  water_types,
  opens_at,
  closes_at,
  owner_notes
) as (
  values
    (
      '31000000-0000-0000-0000-000000000001'::uuid,
      'test1@thankfool.test'::text,
      'North First Library Fountain'::text,
      'place'::text,
      37.3818::float8,
      -121.8890::float8,
      array['filtered', 'tap']::text[],
      '09:00'::time,
      '18:00'::time,
      array[
        'The refill station is beside the reading room.',
        'Bring any reusable bottle.',
        'The station follows library opening hours.'
      ]::text[]
    ),
    (
      '31000000-0000-0000-0000-000000000002'::uuid,
      'test3@thankfool.test'::text,
      'River Oaks Welcome Desk'::text,
      'place'::text,
      37.3860::float8,
      -121.8842::float8,
      array['bottled', 'filtered']::text[],
      '08:00'::time,
      '19:00'::time,
      array[
        'Filtered water is available at the lobby counter.',
        'Bottled water is on the lower shelf.',
        'Ask the welcome desk if the side door is locked.',
        'Please take only what you need.'
      ]::text[]
    ),
    (
      '31000000-0000-0000-0000-000000000003'::uuid,
      'test2@thankfool.test'::text,
      'Maya''s Northside Porch'::text,
      'gate'::text,
      37.3842::float8,
      -121.8805::float8,
      array['bottled']::text[],
      null::time,
      null::time,
      array[
        'Bottles are placed beside the porch bench.',
        'Please use the front path.',
        'Ask first before coming over.'
      ]::text[]
    ),
    (
      '31000000-0000-0000-0000-000000000004'::uuid,
      'test3@thankfool.test'::text,
      'Ravi''s Garden Tap'::text,
      'gate'::text,
      37.3798::float8,
      -121.8912::float8,
      array['tap']::text[],
      null::time,
      null::time,
      array[
        'The outdoor tap is inside the garden gate.',
        'Bring your own bottle.',
        'Ask first so I can unlock the side gate.',
        'Please close the gate when you leave.'
      ]::text[]
    )
)
insert into public.water_points (
  id,
  owner_id,
  name,
  kind,
  lat,
  lng,
  water_types,
  opens_at,
  closes_at,
  owner_notes
)
select
  fixtures.id,
  public_user.id,
  fixtures.name,
  fixtures.kind,
  fixtures.lat,
  fixtures.lng,
  fixtures.water_types,
  fixtures.opens_at,
  fixtures.closes_at,
  fixtures.owner_notes
from fixtures
join auth.users as auth_user on auth_user.email = fixtures.owner_email
join public.users as public_user on public_user.id = auth_user.id
on conflict (id) do update set
  owner_id = excluded.owner_id,
  name = excluded.name,
  kind = excluded.kind,
  lat = excluded.lat,
  lng = excluded.lng,
  water_types = excluded.water_types,
  opens_at = excluded.opens_at,
  closes_at = excluded.closes_at,
  owner_notes = excluded.owner_notes;

commit;
