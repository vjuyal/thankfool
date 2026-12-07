-- Development-only seed. These auth rows exist only to satisfy the users FK.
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

insert into public.posts (id, user_id, kind, category, note, status, expires_at)
values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'give', 'food', 'Aakash has biryani to share', 'open', now() + interval '1 day'),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002', 'give', 'water', 'Maya has cold water bottles', 'open', now() + interval '8 hours'),
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000003', 'need', 'clothes', 'Sam needs a warm jacket', 'open', now() + interval '2 days'),
  ('20000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000004', 'give', 'events', 'Priya is hosting a free open mic', 'open', now() + interval '12 hours'),
  ('20000000-0000-0000-0000-000000000005', '10000000-0000-0000-0000-000000000005', 'need', 'company', 'Leo would like company for a short walk', 'open', now() + interval '1 day'),
  ('20000000-0000-0000-0000-000000000006', '10000000-0000-0000-0000-000000000006', 'give', 'food', 'Nora has fresh bread', 'open', now() + interval '6 hours'),
  ('20000000-0000-0000-0000-000000000007', '10000000-0000-0000-0000-000000000007', 'need', 'water', 'Ravi needs water for a community table', 'open', now() + interval '1 day'),
  ('20000000-0000-0000-0000-000000000008', '10000000-0000-0000-0000-000000000008', 'give', 'clothes', 'Inez has clean winter scarves', 'open', now() + interval '3 days')
on conflict (id) do nothing;
