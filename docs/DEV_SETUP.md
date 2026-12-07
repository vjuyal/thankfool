# Developer setup

## 1. Install and configure the app

1. Install Node.js LTS and Expo Go on the iPhone.
2. Run `npm install` in the repository root.
3. Copy `.env.example` to `.env`.
4. In the Supabase dashboard, open **Project Settings → API Keys**. Copy the project URL and the publishable key into `.env`. Never use the service-role/secret key in the app.
5. Apply `supabase/migrations/202612070001_slice_1.sql` in the SQL editor (or with the Supabase CLI). `supabase/seed.sql` is optional local/demo data; Nearby uses the in-app sample adapter in this slice.

## 2. Configure fixed phone test codes (no real SMS)

1. In Supabase, open **Authentication → Sign In / Providers → Phone**.
2. Enable phone sign-in and phone sign-ups.
3. Under **Test Phone Numbers and OTPs**, enter comma-separated `number=code` pairs. The number has its country code but no `+` or spaces. Example: `14155552671=123456`.
4. Set **Test OTPs Valid Until** to a future development-only expiry and save.
5. In the app enter the same number as `4155552671`; the app normalizes it to `+14155552671`. Enter `123456` on the code screen.

[Supabase Auth skips sending SMS for configured test numbers](https://supabase.com/docs/guides/auth/testing-auth-flows). Current hosted Supabase documentation says the Phone provider may still require an SMS provider to be configured even for test numbers. If your dashboard enforces that requirement, a hosted phone test cannot be enabled without provider credentials; do not invent or commit credentials. Use a Supabase project that already has a provider configured, or run local Supabase with `[auth.sms.test_otp]` until an SMS provider account exists. No SMS provider key belongs in this repository.

Remove all fixed test numbers before production. Anyone who knows a configured number and code can sign in as that user.

## 3. Run on iPhone

1. Run `npx expo start`.
2. Keep the Mac and iPhone on the same network, then scan the QR code with the iPhone Camera and open it in Expo Go.
3. If LAN discovery is blocked, run `npx expo start --tunnel`.

The Supabase session is persisted in iOS Keychain through `expo-secure-store`, so closing and reopening the app keeps the user signed in. A development-only sign-out button is on **Me**.

## Checks

```sh
npm run lint
npm run typecheck
```
