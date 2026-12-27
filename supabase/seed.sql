-- Development-only seed centered on downtown San Jose (37.3382, -121.8863).
-- Four posts are within 3 km and four are outside it.

insert into auth.users (
  id, instance_id, aud, role, phone, encrypted_password,
  phone_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at
)
values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', '+15550000001', '', now(), '{"provider":"phone","providers":["phone"]}', '{"age_confirmed":true}', now(), now()),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', '+15550000002', '', now(), '{"provider":"phone","providers":["phone"]}', '{"age_confirmed":true}', now(), now()),
  ('10000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', '+15550000003', '', now(), '{"provider":"phone","providers":["phone"]}', '{"age_confirmed":true}', now(), now()),
  ('10000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', '+15550000004', '', now(), '{"provider":"phone","providers":["phone"]}', '{"age_confirmed":true}', now(), now()),
  ('10000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', '+15550000005', '', now(), '{"provider":"phone","providers":["phone"]}', '{"age_confirmed":true}', now(), now()),
  ('10000000-0000-0000-0000-000000000006', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', '+15550000006', '', now(), '{"provider":"phone","providers":["phone"]}', '{"age_confirmed":true}', now(), now()),
  ('10000000-0000-0000-0000-000000000007', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', '+15550000007', '', now(), '{"provider":"phone","providers":["phone"]}', '{"age_confirmed":true}', now(), now()),
  ('10000000-0000-0000-0000-000000000008', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', '+15550000008', '', now(), '{"provider":"phone","providers":["phone"]}', '{"age_confirmed":true}', now(), now())
on conflict (id) do nothing;

update public.users set first_name = names.first_name
from (values
  ('10000000-0000-0000-0000-000000000001'::uuid, 'Aakash'),
  ('10000000-0000-0000-0000-000000000002'::uuid, 'Maya'),
  ('10000000-0000-0000-0000-000000000003'::uuid, 'Sam'),
  ('10000000-0000-0000-0000-000000000004'::uuid, 'Priya'),
  ('10000000-0000-0000-0000-000000000005'::uuid, 'Leo'),
  ('10000000-0000-0000-0000-000000000006'::uuid, 'Nora'),
  ('10000000-0000-0000-0000-000000000007'::uuid, 'Ravi'),
  ('10000000-0000-0000-0000-000000000008'::uuid, 'Inez')
) as names(id, first_name)
where public.users.id = names.id;

insert into public.posts (
  id,
  user_id,
  kind,
  category,
  note,
  photo_url,
  status,
  expires_at,
  location
)
values
  -- Inside 3 km of downtown San Jose.
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'give', 'food', 'Veg biryani, 4 plates', null, 'open', now() + interval '1 day', extensions.st_setsrid(extensions.st_makepoint(-121.8850, 37.3420), 4326)::extensions.geography),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002', 'give', 'water', 'Cold water bottles', null, 'open', now() + interval '8 hours', extensions.st_setsrid(extensions.st_makepoint(-121.8910, 37.3318), 4326)::extensions.geography),
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000003', 'need', 'clothes', 'Warm winter jacket', null, 'open', now() + interval '2 days', extensions.st_setsrid(extensions.st_makepoint(-121.8790, 37.3496), 4326)::extensions.geography),
  ('20000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000004', 'give', 'events', 'Open mic tonight', null, 'open', now() + interval '12 hours', extensions.st_setsrid(extensions.st_makepoint(-121.8990, 37.3228), 4326)::extensions.geography),
  -- Outside 3 km of downtown San Jose.
  ('20000000-0000-0000-0000-000000000005', '10000000-0000-0000-0000-000000000005', 'need', 'company', 'Company for a short walk', null, 'open', now() + interval '1 day', extensions.st_setsrid(extensions.st_makepoint(-121.8960, 37.3695), 4326)::extensions.geography),
  ('20000000-0000-0000-0000-000000000006', '10000000-0000-0000-0000-000000000006', 'give', 'food', 'Fresh bread', null, 'open', now() + interval '6 hours', extensions.st_setsrid(extensions.st_makepoint(-121.8750, 37.3065), 4326)::extensions.geography),
  ('20000000-0000-0000-0000-000000000007', '10000000-0000-0000-0000-000000000007', 'need', 'water', 'Water for a community table', null, 'open', now() + interval '1 day', extensions.st_setsrid(extensions.st_makepoint(-121.8420, 37.3385), 4326)::extensions.geography),
  ('20000000-0000-0000-0000-000000000008', '10000000-0000-0000-0000-000000000008', 'give', 'clothes', 'Clean winter scarves', null, 'open', now() + interval '3 days', extensions.st_setsrid(extensions.st_makepoint(-121.9200, 37.3110), 4326)::extensions.geography)
on conflict (id) do update set
  user_id = excluded.user_id,
  kind = excluded.kind,
  category = excluded.category,
  note = excluded.note,
  photo_url = excluded.photo_url,
  status = excluded.status,
  expires_at = excluded.expires_at,
  location = excluded.location;

-- Development-only venue water layer. One owner manages all three place rows;
-- the rows describe venues and are not user posts.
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
  fixture.id,
  auth_user.id,
  fixture.name,
  'place',
  fixture.lat,
  fixture.lng,
  fixture.water_types,
  fixture.opens_at,
  fixture.closes_at,
  fixture.owner_notes
from auth.users as auth_user
cross join (
  values
    (
      '30000000-0000-0000-0000-000000000001'::uuid,
      'Market Street Pantry'::text,
      37.3378::float8,
      -121.8854::float8,
      array['bottled', 'filtered']::text[],
      '08:00'::time,
      '18:00'::time,
      array[
        'Use the side entrance on Market Street.',
        'Filtered refill tap is beside the front desk.',
        'Bottled water is on the lower shelf.',
        'Please take only what you need.'
      ]::text[]
    ),
    (
      '30000000-0000-0000-0000-000000000002'::uuid,
      'Guadalupe Welcome Desk'::text,
      37.3348::float8,
      -121.8922::float8,
      array['tap']::text[],
      '09:00'::time,
      '17:00'::time,
      array[
        'The tap is inside the lobby.',
        'Bring your own bottle.',
        'Ask the welcome desk if the lobby door is closed.'
      ]::text[]
    ),
    (
      '30000000-0000-0000-0000-000000000003'::uuid,
      'Northside Community Library'::text,
      37.3444::float8,
      -121.8896::float8,
      array['filtered']::text[],
      '10:00'::time,
      '20:00'::time,
      array[
        'Refill station is past the main desk.',
        'Any reusable bottle is welcome.',
        'Keep the walkway clear.',
        'Station follows library opening hours.'
      ]::text[]
    )
) as fixture(
  id,
  name,
  lat,
  lng,
  water_types,
  opens_at,
  closes_at,
  owner_notes
)
where auth_user.email = 'test1@thankfool.test'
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
values (
  '30000000-0000-0000-0000-000000000004',
  '10000000-0000-0000-0000-000000000002',
  'Maya''s front gate',
  'gate',
  37.3402,
  -121.8838,
  array['bottled']::text[],
  null,
  null,
  array[
    'Bottles are left beside the gate.',
    'Please keep the path clear.',
    'Take only what you need.'
  ]::text[]
)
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

-- These rows become available after the three dev auth users are created.
insert into public.users (id, phone, first_name, verified, age_confirmed)
select
  auth_user.id,
  auth_user.phone,
  case auth_user.email
    when 'test1@thankfool.test' then 'Aakash'
    when 'test2@thankfool.test' then 'Maya'
    when 'test3@thankfool.test' then 'Ravi'
  end,
  false,
  true
from auth.users as auth_user
where auth_user.email in (
  'test1@thankfool.test',
  'test2@thankfool.test',
  'test3@thankfool.test'
)
on conflict (id) do update set
  first_name = excluded.first_name,
  age_confirmed = true;

insert into public.posts (
  id,
  user_id,
  kind,
  category,
  note,
  photo_url,
  status,
  expires_at,
  location
)
select
  '20000000-0000-0000-0000-000000000009'::uuid,
  auth_user.id,
  'give',
  'food',
  'Fresh fruit to share',
  null,
  'open',
  now() + interval '7 days',
  extensions.st_setsrid(
    extensions.st_makepoint(-121.8845, 37.3390),
    4326
  )::extensions.geography
from auth.users as auth_user
where auth_user.email = 'test2@thankfool.test'
on conflict (id) do update set
  user_id = excluded.user_id,
  kind = excluded.kind,
  category = excluded.category,
  note = excluded.note,
  photo_url = excluded.photo_url,
  status = excluded.status,
  expires_at = excluded.expires_at,
  location = excluded.location;
