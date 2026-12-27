-- This is a private contact number, independent of both auth.users.phone
-- and the legacy public.users.phone. It is never an authentication factor.
alter table public.users
  add column recovery_phone text
    check (recovery_phone ~ '^\+(1|91)[0-9]{7,13}$' and length(recovery_phone) <= 16),
  add column recovery_phone_verified boolean not null default false;

-- The profile SELECT policy only permits the caller's own row. Give clients
-- no direct writes to the verification flag or the contact number.
revoke insert (recovery_phone, recovery_phone_verified),
       update (recovery_phone, recovery_phone_verified)
  on public.users from public, anon, authenticated;

create function public.save_recovery_phone(number_input text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in required.' using errcode = '42501';
  end if;
  if number_input is null or number_input !~ '^\+(1|91)[0-9]{7,13}$'
      or length(number_input) > 16 then
    raise exception 'Enter a valid phone number.' using errcode = '22023';
  end if;
  update public.users
  set recovery_phone = number_input, recovery_phone_verified = false
  where id = auth.uid() and age_confirmed and terms_accepted_at is not null;
  if not found then
    raise exception 'Accept the terms before adding your number.' using errcode = '42501';
  end if;
end;
$$;

revoke all on function public.save_recovery_phone(text) from public, anon;
grant execute on function public.save_recovery_phone(text) to authenticated;
notify pgrst, 'reload schema';
